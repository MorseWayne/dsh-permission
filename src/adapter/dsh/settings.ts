import type { ConnectionFetchRoute } from '@deepseek-ai/dsh-client-connection'
import { realpath } from 'node:fs/promises'
import { ConfigStore } from './store.ts'
import { classify } from '../../core/guard.ts'
import { parseRules, type RulePreview } from '../../shared/rules.ts'
import { exact, invalid, object, parseModel, SettingsError, type Model } from '../../shared/config.ts'

export const SETTINGS_PATH = '/api/dsh-permission/settings'
export interface DecisionRow {
  sessionId: string
  tool: string
  code: string
  decision: string
  source: string
}
/** Store decision metadata only; never keep paths, prompts, arguments or model text. */
export class RecentDecisions {
  private rows: Array<DecisionRow & { at: number }> = []
  add(r: DecisionRow) {
    this.rows.push({
      sessionId: r.sessionId,
      tool: r.tool.slice(0, 96),
      code: r.code.slice(0, 96),
      decision: r.decision,
      source: r.source,
      at: Date.now(),
    })
    if (this.rows.length > 256) this.rows.shift()
  }
  of(sessionId: string) {
    return this.rows
      .filter((r) => r.sessionId === sessionId)
      .slice(-32)
      .reverse()
      .map(({ sessionId: _, ...r }) => r)
  }
}
interface SettingsDeps {
  store: ConfigStore
  session(id: string): { root: string; preset: string } | null
  defaultPreset(): string
  models(signal: AbortSignal): Promise<Array<{ provider: string; model: string; efforts: string[] }>>
  test(model: Model, signal: AbortSignal): Promise<{ ok: boolean; reason: string }>
  audit: RecentDecisions
  previewEnvironment?(): Promise<{ protectedDirs: string[]; protectedWriteDirs: string[] }>
}
const saveFields = ['op', 'sessionId', 'revision', 'projectRoot', 'config', 'projectPreferences']
function checkedRules(v: Record<string, unknown>) {
  try {
    return { globalRules: parseRules(v.globalRules), projectRules: parseRules(v.projectRules) }
  } catch {
    throw new SettingsError('文件规则格式无效。请检查匹配路径、处理方式，以及是否有重复的规则。')
  }
}
// A preview describes a concrete sample file, not a selector/glob and never an instruction.
function samplePath(v: unknown): v is string {
  return (
    typeof v === 'string' &&
    v.length > 0 &&
    v.length <= 1024 &&
    v.trim() === v &&
    !/[\p{Cc}\p{Cf}\\:*?\[\]{}]/u.test(v) &&
    v.split('/').every((s) => s !== '' && s !== '.' && s !== '..')
  )
}
const MAX_BODY = 96 * 1024
const headers = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }
async function parseBody(req: Request) {
  if (
    req.headers.get('x-dsh-permission') !== '1' ||
    req.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json' ||
    req.headers.get('sec-fetch-site') === 'cross-site'
  )
    throw new SettingsError('此操作仅可通过本机 DSH 界面发起。', 403)
  const reader = req.body?.getReader()
  if (!reader) return invalid()
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      total += value.length
      if (total > MAX_BODY) {
        await reader.cancel()
        throw new SettingsError('设置请求过大。', 413)
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  try {
    return JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks, total)),
    ) as unknown
  } catch {
    return invalid()
  }
}

/** Mount exclusively through ctx.connection.fetch.register: this transport authenticates
 * the request and rejects non-owner peers before invoking any exact route. Never expose
 * this handler directly through webServer, MCP or an agent tool. */
export function settingsRoute(deps: SettingsDeps): ConnectionFetchRoute {
  let testing = false
  return {
    path: SETTINGS_PATH,
    methods: ['POST'],
    requestBody: 'streaming',
    async fetch(req) {
      const json = (value: unknown, status = 200) => Response.json(value, { headers, status })
      try {
        if (req.method !== 'POST') return json({ error: '不支持的请求。' }, 405)
        const v = await parseBody(req)
        if (!object(v)) return invalid()
        if (v.op === 'models' && exact(v, ['op'])) return json({ models: await deps.models(req.signal) })
        if (v.op === 'test' && exact(v, ['op', 'model'])) {
          const m = parseModel(v.model)
          if (testing) throw new SettingsError('已有模型测试在运行。', 429)
          testing = true
          try {
            return json(await deps.test(m, req.signal))
          } finally {
            testing = false
          }
        }
        const id = v.sessionId
        if (id !== null && (typeof id !== 'string' || id.length > 512 || !id.length || /[\p{C}]/u.test(id)))
          return invalid()
        const session = id === null ? null : deps.session(id)
        const root = session ? await realpath(session.root) : null
        const status = { currentPreset: session?.preset ?? null, defaultPreset: deps.defaultPreset() }
        if (v.op === 'load' && exact(v, ['op', 'sessionId']))
          return json({ ...(await deps.store.load(root)), ...status })
        if (v.op === 'audit' && exact(v, ['op', 'sessionId']))
          return json({ records: id !== null && session ? deps.audit.of(id) : [] })
        if (v.projectRoot !== root || (id !== null && !session))
          throw new SettingsError('当前会话或工作目录已改变，请重新载入。', 409)
        const rev = v.revision
        if (typeof rev !== 'number' || !Number.isSafeInteger(rev) || rev < 0) return invalid()
        req.signal.throwIfAborted()
        const confirmProject = async () => {
          if (id !== null) {
            const now = deps.session(id)
            if (!now || now.root !== session?.root || (await realpath(now.root)) !== root)
              throw new SettingsError('当前会话或工作目录已改变，请重新载入。', 409)
          }
          req.signal.throwIfAborted()
        }
        if (
          v.op === 'preview' &&
          exact(v, [
            'op',
            'sessionId',
            'revision',
            'projectRoot',
            'config',
            'globalRules',
            'projectRules',
            'operation',
            'path',
          ])
        ) {
          if (!id || !root || !session) throw new SettingsError('预览需要一个已打开的项目会话。')
          if (!samplePath(v.path) || (v.operation !== 'read' && v.operation !== 'write'))
            throw new SettingsError('请输入具体文件的项目相对路径，例如 deploy/app.yml，不要输入通配符。')
          const saved = await deps.store.load(root)
          if (saved.revision !== rev) throw new SettingsError('设置已变更，请重新载入后再预览。', 409)
          if (!deps.previewEnvironment) throw new SettingsError('不能核实当前宿主的保护范围，无法预览。', 503)
          const config = {
            ...(await deps.store.preparePolicy(v.config, saved.config.trustedDirs)),
            ...checkedRules(v),
          }
          const env = await deps.previewEnvironment()
          // Invokes the same classifier as native file calls. Only inspects filesystem metadata;
          // never enters the dispatch/LLM/approval/grant/audit paths and never writes settings.
          // Storage is keyed by realpath, but the native gate also checks the original spelling.
          const predicted = await classify({
            tool: v.operation,
            args: { file_path: v.path },
            workspaceRoot: session.root,
            cwd: session.root,
            config,
            ...env,
          })
          if ((await deps.store.load(root)).revision !== rev)
            throw new SettingsError('设置已变更，请重新载入后再预览。', 409)
          await confirmProject()
          const result: RulePreview = {
            action: predicted.action,
            code: predicted.code,
            modelConfigured: config.model !== null,
            ...(predicted.matchedRule ? { matchedRule: predicted.matchedRule } : {}),
          }
          return json(result)
        }
        if (
          v.op === 'save' &&
          (exact(v, saveFields) || exact(v, [...saveFields, 'globalRules', 'projectRules']))
        ) {
          const lists = Object.hasOwn(v, 'globalRules') ? checkedRules(v) : undefined
          return json({
            ...(await deps.store.save(root, rev, v.config, v.projectPreferences, lists, confirmProject)),
            ...status,
          })
        }
        if (v.op === 'clearGrants' && exact(v, ['op', 'sessionId', 'revision', 'projectRoot']) && root)
          return json({ ...(await deps.store.clearGrants(root, rev, confirmProject)), ...status })
        return invalid()
      } catch (e) {
        return e instanceof SettingsError
          ? json({ error: e.message }, e.status)
          : json({ error: '暂时无法完成此操作，请重新载入后重试。' }, 503)
      }
    },
  }
}
