import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createSettingsClient, SETTINGS_ENDPOINT, SettingsApiError } from '../src/client/api.ts'
import { formatMessage, LOCALE_NS, readCurrentLocale, resolveLocaleId, translateTestReason } from '../src/client/i18n.ts'
import {
  applyModelSelection,
  createDraftFromView,
  encodeModelKey,
  isDraftDirty,
  MAX_TRUSTED_DIRS,
  selectActiveSessionId,
  validateNewTrustedDir,
} from '../src/client/state.ts'
import { SETTINGS_STYLES } from '../src/client/styles.ts'
import type { SettingsView } from '../src/client/types.ts'

const __dirname = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = join(__dirname, '..')
const nodeRequire = createRequire(import.meta.url)

function sampleView(overrides: Partial<SettingsView> = {}): SettingsView {
  return {
    revision: 4,
    config: {
      scenario: 'balanced',
      model: { provider: 'openai', model: 'gpt-mini', effort: '' },
      trustedDirs: [{ path: '/workspace/shared', mode: 'read' }],
      preferences: '涉及删除或移动文件时先问我',
    },
    projectRoot: '/workspace/app',
    projectPreferences: null,
    grantCount: 2,
    globalRules: [],
    projectRules: [],
    currentPreset: 'tiered-approval',
    defaultPreset: 'workspace-write',
    ...overrides,
  }
}

test('settings API client enforces document-relative same-origin transport and exact payloads', async () => {
  const calls: Array<{ url: string; init: RequestInit | undefined; body: unknown }> = []
  const fakeFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : null
    calls.push({ url, init, body })
    if (body?.op === 'models') {
      return Response.json({ models: [{ provider: 'p1', model: 'm1', efforts: ['low', 'high'] }] })
    }
    if (body?.op === 'test') {
      return Response.json({ ok: true, reason: 'The reviewer returned a valid structured response.' })
    }
    if (body?.op === 'audit') {
      return Response.json({
        records: [{ tool: 'bash', code: 'scoped_read', decision: 'allow', source: 'guard', at: 1700000000000 }],
      })
    }
    return Response.json(sampleView())
  }) as typeof fetch

  const client = createSettingsClient(fakeFetch)
  const view = sampleView()

  await client.load('sess-1')
  await client.save({
    sessionId: 'sess-1',
    revision: 4,
    projectRoot: '/workspace/app',
    config: view.config,
    projectPreferences: null,
  })
  await client.clearGrants({ sessionId: 'sess-1', revision: 4, projectRoot: '/workspace/app' })
  await client.models()
  await client.test({ provider: 'p1', model: 'm1', effort: '' })
  await client.audit('sess-1')

  assert.equal(calls.length, 6)
  for (const call of calls) {
    assert.equal(call.url, SETTINGS_ENDPOINT)
    assert.equal(call.url, 'api/dsh-permission/settings')
    assert.equal(call.init?.method, 'POST')
    assert.equal(call.init?.credentials, 'same-origin')
    assert.equal(call.init?.redirect, 'error')
    const headers = call.init?.headers as Record<string, string>
    assert.equal(headers['content-type'], 'application/json')
    assert.equal(headers['x-dsh-permission'], '1')
  }

  assert.deepEqual(calls[0]!.body, { op: 'load', sessionId: 'sess-1' })
  assert.deepEqual(calls[1]!.body, {
    op: 'save',
    sessionId: 'sess-1',
    revision: 4,
    projectRoot: '/workspace/app',
    config: view.config,
    projectPreferences: null,
  })
  assert.deepEqual(calls[2]!.body, {
    op: 'clearGrants',
    sessionId: 'sess-1',
    revision: 4,
    projectRoot: '/workspace/app',
  })
  assert.deepEqual(calls[3]!.body, { op: 'models' })
  assert.deepEqual(calls[4]!.body, { op: 'test', model: { provider: 'p1', model: 'm1', effort: '' } })
  assert.deepEqual(calls[5]!.body, { op: 'audit', sessionId: 'sess-1' })
})

test('settings API client preserves HTTP 409 conflict and 429 rate-limit status metadata', async () => {
  const conflictFetch = (async () =>
    Response.json({ error: '当前会话或工作目录已改变，请重新载入。' }, { status: 409 })) as typeof fetch
  const client409 = createSettingsClient(conflictFetch)

  await assert.rejects(
    () =>
      client409.save({
        sessionId: 's1',
        revision: 1,
        projectRoot: '/workspace/a',
        config: sampleView().config,
        projectPreferences: null,
      }),
    (err: unknown) =>
      err instanceof SettingsApiError &&
      err.status === 409 &&
      err.conflict === true &&
      err.message.includes('重新载入'),
  )

  const busyFetch = (async () =>
    Response.json({ error: '已有模型测试在运行。' }, { status: 429 })) as typeof fetch
  const client429 = createSettingsClient(busyFetch)
  await assert.rejects(
    () => client429.test({ provider: 'p1', model: 'm1', effort: '' }),
    (err: unknown) => err instanceof SettingsApiError && err.status === 429 && err.rateLimited === true,
  )
})

test('selectActiveSessionId returns ID only when uniquely identified in conversation view', () => {
  assert.equal(selectActiveSessionId(null), null)
  assert.equal(selectActiveSessionId({ byId: {} }), null)
  assert.equal(
    selectActiveSessionId({
      byId: {
        a: { id: 'a', retainedBy: { recentViews: 1 } },
        b: { id: 'b', retainedBy: { mainView: 0 } },
      },
    }),
    null,
  )
  assert.equal(
    selectActiveSessionId({
      byId: {
        a: { id: 'a', retainedBy: { recentViews: 1 } },
        b: { id: 'b', retainedBy: { mainView: 1 } },
      },
    }),
    'b',
  )
  // Multiple sessions retained by mainView are ambiguous -> must return null instead of guessing.
  assert.equal(
    selectActiveSessionId({
      byId: {
        a: { id: 'a', retainedBy: { mainView: 1 } },
        b: { id: 'b', retainedBy: { mainView: 1 } },
      },
    }),
    null,
  )
  // Non-conversation global panel active -> must return null.
  assert.equal(
    selectActiveSessionId(
      { byId: { a: { id: 'a', retainedBy: { mainView: 1 } } } },
      { activePanelId: 'plugins' },
    ),
    null,
  )
})

test('draft dirty tracking, trusted dir validation, and model effort reconciliation', () => {
  const view = sampleView()
  const draft = createDraftFromView(view)
  assert.equal(isDraftDirty(view, draft), false)

  // Project override null -> '' is an explicit override, never merged into global config.
  draft.projectPreferences = ''
  assert.equal(isDraftDirty(view, draft), true)
  assert.equal(draft.config.preferences, view.config.preferences)

  draft.projectPreferences = null
  assert.equal(isDraftDirty(view, draft), false)

  draft.config.scenario = 'strict'
  assert.equal(isDraftDirty(view, draft), true)

  // Trusted directory validation
  assert.deepEqual(validateNewTrustedDir('   ', []), { ok: false, error: 'empty' })
  assert.deepEqual(validateNewTrustedDir('relative/dir', []), { ok: false, error: 'relative' })
  assert.deepEqual(validateNewTrustedDir('/', []), { ok: false, error: 'root' })
  assert.deepEqual(validateNewTrustedDir('C:\\', []), { ok: false, error: 'root' })
  assert.deepEqual(validateNewTrustedDir('/tmp/bad\u0007dir', []), { ok: false, error: 'control' })
  assert.deepEqual(validateNewTrustedDir('/workspace/lib/', []), { ok: true, path: '/workspace/lib' })
  assert.deepEqual(
    validateNewTrustedDir('/workspace/lib', [{ path: '/workspace/lib', mode: 'read' }]),
    { ok: false, error: 'duplicate' },
  )
  const maxed = Array.from({ length: MAX_TRUSTED_DIRS }, (_, i) => ({
    path: `/workspace/d${i}`,
    mode: 'read' as const,
  }))
  assert.deepEqual(validateNewTrustedDir('/workspace/overflow', maxed), { ok: false, error: 'limit' })

  // Model selection resets unsupported effort to auto ('')
  const catalog = [
    { provider: 'p1', model: 'fast', efforts: ['low', 'medium'] },
    { provider: 'p2', model: 'lite', efforts: ['minimal'] },
  ]
  const kept = applyModelSelection(
    { provider: 'p1', model: 'fast', effort: 'low' },
    encodeModelKey('p1', 'fast'),
    catalog,
  )
  assert.deepEqual(kept, { provider: 'p1', model: 'fast', effort: 'low' })

  const switched = applyModelSelection(kept, encodeModelKey('p2', 'lite'), catalog)
  assert.deepEqual(switched, { provider: 'p2', model: 'lite', effort: '' })
  assert.equal(applyModelSelection(switched, '', catalog), null)
})

test('locale resolves DSH LocaleSnapshot.active and disclosures remain accurate', () => {
  assert.equal(resolveLocaleId({ active: 'en-US' }), 'en')
  assert.equal(resolveLocaleId({ active: 'zh-CN' }), 'zh')
  assert.equal(readCurrentLocale({ getLocale: () => ({ active: 'en' }) }), 'en')
  assert.equal(readCurrentLocale({ getSnapshot: () => ({ active: 'zh' }) }), 'zh')

  assert.match(translateTestReason('zh', 'The reviewer timed out. Request human review.'), /超时/)
  assert.equal(
    translateTestReason('en', 'The reviewer timed out. Request human review.'),
    'The reviewer timed out. Request human review.',
  )

  // Privacy & sandbox disclosures match real gate/reviewer semantics.
  assert.match(formatMessage('zh', 'reviewer.privacy'), /自然语言审批偏好/)
  assert.match(formatMessage('zh', 'reviewer.privacy'), /绝不发送原始工具参数/)
  assert.match(formatMessage('zh', 'trustedDirs.desc'), /不会扩大 DSH 原生/)
  assert.match(formatMessage('zh', 'prefs.desc'), /仅在进入独立模型复核分支/)
  assert.doesNotMatch(formatMessage('zh', 'prefs.globalPlaceholder'), /构建|发布配置/)
})

test('styles rely strictly on --dsw-alias-* theme tokens with reduced-motion and mobile support', () => {
  assert.doesNotMatch(SETTINGS_STYLES, /#[0-9a-fA-F]{3,8}\b/)
  assert.doesNotMatch(SETTINGS_STYLES, /\brgba?\s*\(/i)
  assert.doesNotMatch(SETTINGS_STYLES, /\bhsla?\s*\(/i)
  assert.match(SETTINGS_STYLES, /--dsw-alias-bg-layer-1/)
  assert.match(SETTINGS_STYLES, /--dsw-alias-brand-primary/)
  assert.match(SETTINGS_STYLES, /@media \(prefers-reduced-motion: reduce\)/)
  assert.match(SETTINGS_STYLES, /@media \(max-width: 560px\)/)
})

test('compiled dist/client.js loads cleanly via __ModuleLoader__, registers slots safely, and renders TSX', async () => {
  const bundleCode = await readFile(join(REPO_ROOT, 'dist', 'client.js'), 'utf8')
  let loadedId = ''
  let exportedPlugin: Record<string, unknown> | null = null

  const sandbox = {
    window: {
      __ModuleLoader__: {
        load(entry: { id: string; factory: (req: (id: string) => unknown) => Record<string, unknown> }) {
          loadedId = entry.id
          exportedPlugin = entry.factory((spec: string) => {
            if (spec === 'react' || spec === 'react/jsx-runtime') {
              return nodeRequire(spec)
            }
            throw new Error(`Unexpected external client require: ${spec}`)
          })
        },
      },
    },
    navigator: { language: 'zh-CN' },
  }

  vm.runInNewContext(bundleCode, sandbox, { filename: 'dist/client.js' })

  assert.equal(loadedId, '@morsewayne/dsh-permission')
  assert.ok(exportedPlugin)
  assert.deepEqual(Array.from(exportedPlugin.inject as Iterable<string>), ['slots', 'locale'])
  assert.equal(typeof exportedPlugin.apply, 'function')

  // Simulate real Cordis context: direct ctx.locale access throws if touched; ctx.get('locale') is authoritative.
  let activeLocale = 'zh'
  let registeredLocaleNs = ''
  const localeListeners = new Set<() => void>()
  const localeService = {
    getLocale: () => ({ active: activeLocale }),
    getSnapshot: () => ({ active: activeLocale }),
    subscribe: (fn: () => void) => {
      localeListeners.add(fn)
      return () => localeListeners.delete(fn)
    },
    register: (ns: string) => {
      registeredLocaleNs = ns
      return () => {}
    },
  }

  const slotRegistrations: Array<{ name: string; id: string; label?: () => string; component: unknown }> = []
  const cleanups: Array<() => void> = []

  const fakeCtx = {
    slots: {
      inject: (_key: string, cb: () => () => void) => cb(),
      register: (opts: { name: string; id: string; label?: () => string }, component: unknown) => {
        const row = { name: opts.name, id: opts.id, label: opts.label, component }
        slotRegistrations.push(row)
        return () => {
          const idx = slotRegistrations.indexOf(row)
          if (idx >= 0) slotRegistrations.splice(idx, 1)
        }
      },
    },
    get(serviceName: string) {
      return serviceName === 'locale' ? localeService : undefined
    },
    get locale(): never {
      throw new Error('cannot get property "locale" without inject')
    },
    effect(cb: () => void | (() => void)) {
      const dispose = cb()
      if (typeof dispose === 'function') cleanups.push(dispose)
      return () => dispose?.()
    },
  }

  ;(exportedPlugin.apply as (ctx: unknown) => void)(fakeCtx)

  assert.equal(registeredLocaleNs, LOCALE_NS)
  assert.equal(slotRegistrations.length, 2)

  const sectionReg = slotRegistrations.find((r) => r.name === 'settings.section')
  const iconReg = slotRegistrations.find((r) => r.name === 'settings.section.icon')
  assert.ok(sectionReg)
  assert.ok(iconReg)
  assert.equal(sectionReg.id, 'dsh-permission')
  assert.equal(iconReg.id, 'dsh-permission')

  // Nav label follows active locale switches dynamically
  assert.equal(sectionReg.label?.(), '分级审批')
  activeLocale = 'en'
  assert.equal(sectionReg.label?.(), 'Tiered approvals')

  // Render icon and section via react-dom/server to verify zero runtime render crashes
  const IconComp = iconReg.component as React.ComponentType<{ size: number; active: boolean }>
  const iconHtml = renderToStaticMarkup(React.createElement(IconComp, { size: 16, active: true }))
  assert.match(iconHtml, /<svg[^>]*width="16"[^>]*height="16"/)

  const SectionComp = sectionReg.component as React.ComponentType<Record<string, unknown>>
  const sectionHtmlEn = renderToStaticMarkup(
    React.createElement(SectionComp, {
      useMobile: () => false,
      usePanelInfo: (sel: (p: { activePanelId: null }) => unknown) => sel({ activePanelId: null }),
      useSessions: (sel: (s: { byId: Record<string, never> }) => unknown) => sel({ byId: {} }),
    }),
  )
  assert.match(sectionHtmlEn, /data-testid="dsh-permission-settings"/)
  assert.match(sectionHtmlEn, /Tiered approvals/)

  activeLocale = 'zh'
  const sectionHtmlZh = renderToStaticMarkup(
    React.createElement(SectionComp, {
      useMobile: () => true,
      usePanelInfo: (sel: (p: { activePanelId: null }) => unknown) => sel({ activePanelId: null }),
      useSessions: (sel: (s: { byId: Record<string, never> }) => unknown) => sel({ byId: {} }),
    }),
  )
  assert.match(sectionHtmlZh, /dp-root dp-mobile/)
  assert.match(sectionHtmlZh, /分级审批/)

  // Verify every semantic TSX sub-component renders accessible markup cleanly from the built bundle
  const tZh = (key: Parameters<typeof formatMessage>[1], params?: Record<string, string | number>) =>
    formatMessage('zh', key, params)
  const ScenarioSelector = exportedPlugin.ScenarioSelector as React.ComponentType<Record<string, unknown>>
  const ReviewerSection = exportedPlugin.ReviewerSection as React.ComponentType<Record<string, unknown>>
  const TrustedDirsSection = exportedPlugin.TrustedDirsSection as React.ComponentType<Record<string, unknown>>
  const PreferencesSection = exportedPlugin.PreferencesSection as React.ComponentType<Record<string, unknown>>
  const GrantsSection = exportedPlugin.GrantsSection as React.ComponentType<Record<string, unknown>>
  const AuditSection = exportedPlugin.AuditSection as React.ComponentType<Record<string, unknown>>

  const scenarioHtml = renderToStaticMarkup(
    React.createElement(ScenarioSelector, {
      idPrefix: 't1',
      scenario: 'balanced',
      disabled: false,
      t: tZh,
      onSelect: () => {},
    }),
  )
  assert.match(scenarioHtml, /role="radiogroup"/)
  assert.match(scenarioHtml, /data-scenario="balanced"/)
  assert.match(scenarioHtml, /aria-checked="true"/)

  const reviewerHtml = renderToStaticMarkup(
    React.createElement(ReviewerSection, {
      idPrefix: 't1',
      model: { provider: 'openai', model: 'gpt-mini', effort: '' },
      catalog: [{ provider: 'openai', model: 'gpt-mini', efforts: ['low', 'medium'] }],
      modelsLoading: false,
      testing: false,
      testResult: { ok: true, text: tZh('reviewer.testOk') },
      disabled: false,
      t: tZh,
      onRefreshModels: () => {},
      onModelChange: () => {},
      onEffortChange: () => {},
      onTest: () => {},
    }),
  )
  assert.match(reviewerHtml, /自动（最低推理）/)
  assert.match(reviewerHtml, /data-testid="dp-test-result"/)
  assert.match(reviewerHtml, /自然语言审批偏好/)

  const trustedHtml = renderToStaticMarkup(
    React.createElement(TrustedDirsSection, {
      idPrefix: 't1',
      dirs: [{ path: '/workspace/shared', mode: 'read' }],
      newPath: '',
      newMode: 'read',
      error: null,
      disabled: false,
      t: tZh,
      onNewPathChange: () => {},
      onNewModeChange: () => {},
      onAdd: () => {},
      onModeChange: () => {},
      onRemove: () => {},
    }),
  )
  assert.match(trustedHtml, /\/workspace\/shared/)
  assert.match(trustedHtml, /不会扩大 DSH 原生/)

  const prefsHtml = renderToStaticMarkup(
    React.createElement(PreferencesSection, {
      idPrefix: 't1',
      globalPreferences: '涉及删除或移动文件时先问我',
      projectRoot: '/workspace/app',
      projectPreferences: null,
      disabled: false,
      t: tZh,
      onGlobalChange: () => {},
      onToggleProjectOverride: () => {},
      onProjectChange: () => {},
    }),
  )
  assert.match(prefsHtml, /role="switch"/)
  assert.match(prefsHtml, /aria-checked="false"/)
  assert.match(prefsHtml, /切勿填写密码/)

  const grantsHtml = renderToStaticMarkup(
    React.createElement(GrantsSection, {
      grantCount: 3,
      confirming: false,
      clearing: false,
      disabled: false,
      message: null,
      t: tZh,
      onStartConfirm: () => {},
      onCancelConfirm: () => {},
      onConfirmClear: () => {},
    }),
  )
  assert.match(grantsHtml, /当前项目已记住 3 项批准/)

  const auditHtml = renderToStaticMarkup(
    React.createElement(AuditSection, {
      locale: 'zh',
      open: true,
      loading: false,
      error: null,
      records: [{ tool: 'bash', code: 'scoped_read', decision: 'allow', source: 'guard', at: Date.now() }],
      t: tZh,
      onToggle: () => {},
      onRefresh: () => {},
    }),
  )
  assert.match(auditHtml, /仅内存保留/)
  assert.match(auditHtml, /scoped_read/)

  // Verify disposers clean up registrations cleanly
  for (const dispose of cleanups) dispose()
  assert.equal(slotRegistrations.length, 0)
})
