import { constants as fs, lstatSync, closeSync, openSync, fstatSync } from 'node:fs'
import { lstat, mkdir, open, realpath, rename, stat, unlink } from 'node:fs/promises'
import { createHash, randomUUID } from 'node:crypto'
import { homedir } from 'node:os'
import { isAbsolute, join, normalize, parse } from 'node:path'
import { parseRules, type FileRule, type RuleSets } from '../../shared/rules.ts'
import {
  defaultPolicy,
  exact,
  invalid,
  object,
  parsePolicy,
  preference,
  SettingsError,
  type Policy,
} from '../../shared/config.ts'

interface Project {
  root: string
  preferences: string | null
  grants: string[]
  rules: FileRule[]
}
interface State {
  version: 2
  revision: number
  config: Policy
  projects: Project[]
  globalRules: FileRule[]
}
const blank = (): State => ({
  version: 2,
  revision: 0,
  config: defaultPolicy(),
  projects: [],
  globalRules: [],
})
const MAX_BYTES = 2 * 1024 * 1024
const digest = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s)
const missing = (e: unknown, code = 'ENOENT') => (e as NodeJS.ErrnoException)?.code === code
function readState(v: unknown): State {
  if (!object(v)) return invalid()
  const legacy = v.version === 1
  if (
    !exact(
      v,
      legacy
        ? ['version', 'revision', 'config', 'projects']
        : ['version', 'revision', 'config', 'projects', 'globalRules'],
    ) ||
    (!legacy && v.version !== 2) ||
    !Number.isSafeInteger(v.revision) ||
    Number(v.revision) < 0 ||
    !Array.isArray(v.projects) ||
    v.projects.length > 256
  )
    return invalid()
  const projects = v.projects.map((p) => {
    if (
      !object(p) ||
      !exact(p, legacy ? ['root', 'preferences', 'grants'] : ['root', 'preferences', 'grants', 'rules']) ||
      typeof p.root !== 'string' ||
      !isAbsolute(p.root) ||
      normalize(p.root) !== p.root ||
      p.root.length > 4096 ||
      !Array.isArray(p.grants) ||
      p.grants.length > 128 ||
      !p.grants.every(digest)
    )
      return invalid()
    return {
      root: p.root,
      preferences: p.preferences === null ? null : preference(p.preferences),
      grants: p.grants as string[],
      rules: legacy ? [] : parseRules(p.rules),
    }
  })
  if (new Set(projects.map((p) => p.root)).size !== projects.length) return invalid()
  const config = parsePolicy(v.config)
  for (const d of config.trustedDirs)
    if (!isAbsolute(d.path) || normalize(d.path) !== d.path || parse(d.path).root === d.path) return invalid()
  return {
    version: 2,
    revision: Number(v.revision),
    config,
    projects,
    globalRules: legacy ? [] : parseRules(v.globalRules),
  }
}
/** Keep legacy installations rollback-compatible until a new rule actually exists. */
function serializable(s: State) {
  if (s.globalRules.length || s.projects.some((p) => p.rules.length)) return s
  return {
    version: 1,
    revision: s.revision,
    config: s.config,
    projects: s.projects.map(({ rules: _, ...p }) => p),
  }
}
function privateNode(st: { mode: number; uid: number }, kind: 'file' | 'dir') {
  if (
    (st.mode & fs.S_IFMT) !== (kind === 'dir' ? fs.S_IFDIR : fs.S_IFREG) ||
    (typeof process.getuid === 'function' && (st.uid !== process.getuid() || (st.mode & 0o077) !== 0))
  )
    throw new SettingsError('权限配置的所有者、类型或读写权限不安全，请检查后重试。', 503)
}
async function canonicalRoot(root: string) {
  if (!isAbsolute(root)) return invalid()
  const resolved = await realpath(root)
  if (!(await stat(resolved)).isDirectory()) return invalid()
  return resolved
}
async function normalizeTrusted(config: Policy, previous: Policy['trustedDirs']) {
  const roots = new Set<string>()
  for (const d of config.trustedDirs) {
    try {
      // Already-saved paths are pinned canonical names. Re-canonicalizing an
      // unchanged row after a directory becomes a symlink would trust a new tree
      // merely because the owner saved an unrelated file rule. The native guard
      // independently rechecks these pinned names at execution time.
      if (!previous.some((p) => p.path === d.path)) d.path = await canonicalRoot(d.path)
    } catch {
      throw new SettingsError('受信任目录必须是已存在的绝对目录。')
    }
    if (d.path === parse(d.path).root || roots.has(d.path))
      throw new SettingsError('不能信任整个文件系统，也不能重复添加同一目录。')
    roots.add(d.path)
  }
}
function project(s: State, root: string): Project {
  let p = s.projects.find((p) => p.root === root)
  if (!p) {
    if (s.projects.length >= 256) throw new SettingsError('项目数量已达上限。')
    p = { root, preferences: null, grants: [], rules: [] }
    s.projects.push(p)
  }
  return p
}
export class ConfigStore {
  readonly dir: string
  #queue = Promise.resolve()
  constructor(home: string = process.env.DSH_HOME || join(homedir(), '.dsh')) {
    if (!isAbsolute(home)) throw new Error('DSH_HOME must be absolute')
    this.dir = join(home, 'dsh-permission')
  }
  private async directory(create: boolean) {
    if (create) {
      await mkdir(this.dir, { mode: 0o700 }).catch((e) => {
        if (!missing(e, 'EEXIST')) throw e
      })
    }
    privateNode(await lstat(this.dir), 'dir')
  }
  private async read(): Promise<State> {
    try {
      await this.directory(false)
      const h = await open(join(this.dir, 'config.json'), fs.O_RDONLY | fs.O_NOFOLLOW | fs.O_NONBLOCK)
      try {
        const st = await h.stat()
        privateNode(st, 'file')
        if (st.size > MAX_BYTES) return invalid()
        return readState(JSON.parse(await h.readFile('utf8')))
      } finally {
        await h.close()
      }
    } catch (e) {
      if (missing(e)) return blank()
      throw new SettingsError('无法安全读取分级审批配置，已停止使用该配置。', 503)
    }
  }
  private change(f: (s: State) => void | Promise<void>, beforeCommit?: () => Promise<void>) {
    const write = async () => {
      await this.directory(true)
      const lock = join(this.dir, 'config.lock')
      const lh = await open(lock, 'wx', 0o600).catch((e) => {
        if (missing(e, 'EEXIST')) throw new SettingsError('配置正在被其他进程写入，请稍后重试。', 409)
        throw e
      })
      const tmp = join(this.dir, `config.${randomUUID()}.tmp`)
      try {
        const state = await this.read()
        await f(state)
        state.revision++
        readState(state)
        const json = JSON.stringify(serializable(state), null, 2) + '\n'
        if (Buffer.byteLength(json) > MAX_BYTES) throw new SettingsError('配置已达容量上限。')
        const out = await open(tmp, 'wx', 0o600)
        try {
          await out.writeFile(json)
          await out.sync()
        } finally {
          await out.close()
        }
        // The owner may have switched projects while this save waited on I/O.
        if (beforeCommit) await beforeCommit()
        await rename(tmp, join(this.dir, 'config.json'))
        return state
      } finally {
        await unlink(tmp).catch((e) => {
          if (!missing(e)) throw e
        })
        await lh.close()
        await unlink(lock)
      }
    }
    const result = this.#queue.then(write)
    this.#queue = result.then(
      () => {},
      () => {},
    )
    return result
  }
  private view(s: State, root: string | null) {
    const p = s.projects.find((p) => p.root === root)
    return {
      revision: s.revision,
      config: s.config,
      projectRoot: root,
      projectPreferences: p?.preferences ?? null,
      grantCount: p?.grants.length ?? 0,
      globalRules: s.globalRules,
      projectRules: p?.rules ?? [],
    }
  }
  async load(root: string | null) {
    return this.view(await this.read(), root === null ? null : await canonicalRoot(root))
  }
  async effective(root: string) {
    const v = await this.load(root)
    return {
      ...v.config,
      preferences: v.projectPreferences ?? v.config.preferences,
      // Empty settings must preserve hashes of existing grants from v0.1.
      ...(v.globalRules.length ? { globalRules: v.globalRules } : {}),
      ...(v.projectRules.length ? { projectRules: v.projectRules } : {}),
    }
  }
  async preparePolicy(value: unknown, previous: Policy['trustedDirs']) {
    const config = parsePolicy(value)
    await normalizeTrusted(config, previous)
    return config
  }
  async save(
    root: string | null,
    revision: number,
    value: unknown,
    override: unknown,
    rules?: RuleSets,
    beforeCommit?: () => Promise<void>,
  ) {
    // Validate before creating a lock or directory. The commit rechecks the same
    // revision under lock, so these canonical pins cannot come from a stale edit.
    const snapshot = await this.read()
    this.checkRevision(snapshot, revision)
    const config = await this.preparePolicy(value, snapshot.config.trustedDirs)
    const lists = rules && {
      globalRules: parseRules(rules.globalRules),
      projectRules: parseRules(rules.projectRules),
    }
    const canonical = root === null ? null : await canonicalRoot(root)
    const pref = override === null ? null : preference(override)
    if (canonical === null && pref !== null) throw new SettingsError('当前没有可保存项目偏好的会话。')
    if (canonical === null && lists?.projectRules.length)
      throw new SettingsError('选择一个项目会话后才能保存项目规则。')
    const s = await this.change((s) => {
      this.checkRevision(s, revision)
      s.config = config
      // Old client payloads omit both lists. They must never erase persisted rules.
      if (lists) {
        s.globalRules = lists.globalRules
        if (canonical !== null && (lists.projectRules.length || s.projects.some((p) => p.root === canonical)))
          project(s, canonical).rules = lists.projectRules
      }
      if (canonical !== null && (pref !== null || s.projects.some((p) => p.root === canonical)))
        project(s, canonical).preferences = pref
    }, beforeCommit)
    return this.view(s, canonical)
  }
  private checkRevision(s: State, revision: number) {
    if (s.revision !== revision) throw new SettingsError('设置已在另一处更改，请重新载入后再保存。', 409)
  }
  async hasGrant(root: string, key: string) {
    if (!digest(key)) return false
    const real = await canonicalRoot(root)
    return (await this.read()).projects.find((p) => p.root === real)?.grants.includes(key) ?? false
  }
  async remember(root: string, key: string) {
    if (!digest(key)) return invalid()
    const real = await canonicalRoot(root)
    await this.change((s) => {
      const p = project(s, real)
      p.grants = [...p.grants.filter((k) => k !== key).slice(-127), key]
    })
  }
  async clearGrants(root: string, revision: number, beforeCommit?: () => Promise<void>) {
    const real = await canonicalRoot(root)
    const s = await this.change((s) => {
      this.checkRevision(s, revision)
      const p = s.projects.find((p) => p.root === real)
      if (p) p.grants = []
    }, beforeCommit)
    return this.view(s, real)
  }
  private marker(id: string) {
    if (typeof id !== 'string' || id.length === 0 || id.length > 1024) return invalid()
    return join(this.dir, 'children', createHash('sha256').update(id).digest('hex'))
  }
  private markerExists(file: string) {
    try {
      privateNode(lstatSync(this.dir), 'dir')
      privateNode(lstatSync(join(this.dir, 'children')), 'dir')
      const fd = openSync(file, fs.O_RDONLY | fs.O_NOFOLLOW | fs.O_NONBLOCK)
      try {
        privateNode(fstatSync(fd), 'file')
        return true
      } finally {
        closeSync(fd)
      }
    } catch (e) {
      if (missing(e)) return false
      throw e
    }
  }
  readChildScope(id: string): boolean | undefined {
    const base = this.marker(id)
    if (this.markerExists(base)) return true
    if (this.markerExists(base + '.ordinary')) return false
    return undefined
  }
  isProtectedChild(id: string) {
    return this.readChildScope(id) === true
  }
  markProtectedChild(id: string) {
    return this.markChildScope(id, true)
  }
  async markChildScope(id: string, active: boolean) {
    const file = this.marker(id) + (active ? '' : '.ordinary')
    await this.directory(true)
    const dir = join(this.dir, 'children')
    await mkdir(dir, { mode: 0o700 }).catch((e) => {
      if (!missing(e, 'EEXIST')) throw e
    })
    privateNode(await lstat(dir), 'dir')
    if (this.readChildScope(id) === true || this.markerExists(file)) return
    const h = await open(file, 'wx', 0o600).catch((e) => {
      if (missing(e, 'EEXIST') && this.markerExists(file)) return null
      throw e
    })
    if (h) {
      try {
        await h.sync()
      } finally {
        await h.close()
      }
    }
  }
}
