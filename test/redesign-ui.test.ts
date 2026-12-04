import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { registerHooks } from 'node:module'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'
import { DICTIONARIES, en, formatMessage, zh, type LocaleId, type LocaleKey } from '../src/client/i18n.ts'
import { RULE_EDITOR_STYLES } from '../src/client/rule-editor-styles.ts'
import { SETTINGS_STYLES } from '../src/client/styles.ts'

// Transpile .tsx modules in memory so tests run directly against source without building dist/.
registerHooks({
  load(url, context, nextLoad) {
    if (url.startsWith('file://') && url.endsWith('.tsx')) {
      const filePath = fileURLToPath(url)
      const source = readFileSync(filePath, 'utf8')
      const transpiled = ts.transpileModule(source, {
        fileName: filePath,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
        },
      })
      return {
        format: 'module',
        shortCircuit: true,
        source: transpiled.outputText,
      }
    }
    return nextLoad(url, context)
  },
})

const { AuditSection, formatAuditCode } = await import('../src/client/components/AuditSection.tsx')
const { GrantsSection } = await import('../src/client/components/GrantsSection.tsx')
const { PolicySummary } = await import('../src/client/components/PolicySummary.tsx')
const { PreferencesSection } = await import('../src/client/components/PreferencesSection.tsx')
const { ReviewerSection } = await import('../src/client/components/ReviewerSection.tsx')
const { ScenarioSelector } = await import('../src/client/components/ScenarioSelector.tsx')
const { TrustedDirsSection } = await import('../src/client/components/TrustedDirsSection.tsx')
const { createSettingsSectionComponent } = await import('../src/client/section.tsx')

const __dirname = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = join(__dirname, '..')

function makeT(locale: LocaleId) {
  return (key: LocaleKey, params?: Record<string, string | number>) =>
    formatMessage(locale, key, params)
}

test('redesigned ScenarioSelector renders compact 4-mode radiogroup with icons and no fake weighted meter', () => {
  const html = renderToStaticMarkup(
    React.createElement(ScenarioSelector, {
      idPrefix: 'r1',
      scenario: 'balanced',
      disabled: false,
      t: makeT('zh'),
      onSelect: () => {},
    }),
  )

  assert.match(html, /role="radiogroup"/)
  assert.match(html, /data-scenario="balanced"/)
  assert.match(html, /data-scenario="multi"/)
  assert.match(html, /data-scenario="strict"/)
  assert.match(html, /data-scenario="fast"/)
  assert.match(html, /aria-checked="true"/)
  assert.match(html, /<svg\b/)
  assert.match(html, /常规开发/)

  // Misleading weighted scenario meter and its classes must be completely gone.
  assert.doesNotMatch(html, /dp-posture-meter|dp-posture-bar|dp-posture-legend|dp-posture-seg/)
  assert.doesNotMatch(html, /width:\s*(48|60|24|72)%/)
})

test('PolicySummary renders 4-outcome "what happens to my work" ledger, reviewer fallback, and owner rule count', () => {
  const htmlNoModel = renderToStaticMarkup(
    React.createElement(PolicySummary, {
      idPrefix: 'p1',
      scenario: 'balanced',
      hasReviewerModel: false,
      globalRuleCount: 2,
      projectRuleCount: 3,
      projectContextAvailable: true,
      t: makeT('zh'),
      onOpenRules: () => {},
    }),
  )

  assert.match(htmlNoModel, /data-testid="dp-policy-summary"/)
  assert.match(htmlNoModel, /我的工作会如何处理/)
  assert.match(htmlNoModel, /data-outcome="allow"/)
  assert.match(htmlNoModel, /data-outcome="review"/)
  assert.match(htmlNoModel, /data-outcome="ask"/)
  assert.match(htmlNoModel, /data-outcome="deny"/)
  assert.match(htmlNoModel, /data-fallback="true"/)
  assert.match(htmlNoModel, /转人工问你/)
  // No-model notice must not repeat as an extra paragraph in collapsed state.
  assert.doesNotMatch(htmlNoModel, /未配置复核模型时/)
  assert.match(htmlNoModel, /写入只读信任目录（询问而非拦截）/)
  // Owner rule count shown directly in Simple view with jump button.
  assert.match(htmlNoModel, /data-testid="dp-simple-rule-count"/)
  assert.match(htmlNoModel, /自定义文件规则：全局 2 条，本项目 3 条/)
  assert.match(htmlNoModel, /data-testid="dp-manage-rules-btn"/)
  // Expandable examples panel collapsed by default.
  assert.match(htmlNoModel, /aria-expanded="false"/)
  assert.doesNotMatch(htmlNoModel, /data-testid="dp-policy-details-panel"/)

  const htmlWithModelEn = renderToStaticMarkup(
    React.createElement(PolicySummary, {
      idPrefix: 'p2',
      scenario: 'strict',
      hasReviewerModel: true,
      globalRuleCount: 1,
      projectRuleCount: 0,
      projectContextAvailable: false,
      t: makeT('en'),
      onOpenRules: () => {},
    }),
  )

  assert.match(htmlWithModelEn, /What happens to my work/)
  assert.doesNotMatch(htmlWithModelEn, /data-fallback="true"/)
  assert.match(htmlWithModelEn, /Custom file rules: 1 global/)
  assert.match(htmlWithModelEn, /Reads in the current project and trusted dirs/)
})

test('PolicySummary expandable details reflect active mode, read-only trust = ask, and file-rule scope', () => {
  const htmlStrictNoModel = renderToStaticMarkup(
    React.createElement(PolicySummary, {
      idPrefix: 'p3',
      scenario: 'strict',
      hasReviewerModel: false,
      globalRuleCount: 0,
      projectRuleCount: 0,
      projectContextAvailable: true,
      t: makeT('zh'),
      defaultDetailsOpen: true,
    }),
  )

  assert.match(htmlStrictNoModel, /aria-expanded="true"/)
  assert.match(htmlStrictNoModel, /data-testid="dp-policy-details-panel"/)
  assert.match(htmlStrictNoModel, /示例为场景默认；有文件规则请到高级页试测/)
  assert.match(htmlStrictNoModel, /主要针对可验证的文件读写，不是任意终端命令的过滤器/)
  assert.match(htmlStrictNoModel, /未配置复核模型时，以上操作将直接弹窗询问你/)
  // In strict mode without reviewer model, editing a project file falls back to Ask.
  assert.match(
    htmlStrictNoModel,
    /编辑当前项目文件（src\/index\.ts）<\/span><span class="dp-outcome-chip" data-outcome="ask">/,
  )
  // Read-only trusted dir write is always Ask, never Deny.
  assert.match(
    htmlStrictNoModel,
    /写入只读信任目录文件<\/span><span class="dp-outcome-chip" data-outcome="ask">/,
  )

  const htmlBalancedWithModel = renderToStaticMarkup(
    React.createElement(PolicySummary, {
      idPrefix: 'p4',
      scenario: 'balanced',
      hasReviewerModel: true,
      globalRuleCount: 0,
      projectRuleCount: 0,
      projectContextAvailable: true,
      t: makeT('en'),
      defaultDetailsOpen: true,
    }),
  )

  assert.match(
    htmlBalancedWithModel,
    /Edit a project file \(src\/index\.ts\)<\/span><span class="dp-outcome-chip" data-outcome="allow">/,
  )
  assert.match(
    htmlBalancedWithModel,
    /Edit a file in a read-only trusted directory<\/span><span class="dp-outcome-chip" data-outcome="ask">/,
  )
  assert.match(htmlBalancedWithModel, /not a filter for arbitrary shell commands/)
})

test('zh and en dictionaries have complete key and placeholder parity without template middle-dot chrome', () => {
  const zhKeys = Object.keys(zh).sort()
  const enKeys = Object.keys(en).sort()
  assert.deepEqual(enKeys, zhKeys)

  const placeholderRe = /\{([a-zA-Z0-9_]+)\}/g
  for (const key of zhKeys as LocaleKey[]) {
    const zhVal = DICTIONARIES.zh[key]
    const enVal = DICTIONARIES.en[key]
    assert.ok(zhVal.trim().length > 0, `Empty zh value for ${key}`)
    assert.ok(enVal.trim().length > 0, `Empty en value for ${key}`)
    assert.doesNotMatch(zhVal, / · /, `Middle-dot template chrome in zh.${key}`)
    assert.doesNotMatch(enVal, / · /, `Middle-dot template chrome in en.${key}`)

    const zhTokens = [...zhVal.matchAll(placeholderRe)].map((m) => m[1]).sort()
    const enTokens = [...enVal.matchAll(placeholderRe)].map((m) => m[1]).sort()
    assert.deepEqual(enTokens, zhTokens, `Placeholder mismatch for ${key}`)
  }

  assert.equal(formatMessage('zh', 'prefs.title'), '给模型的补充偏好')
  assert.match(formatMessage('zh', 'trustedDirs.desc'), /只读信任.*询问你而非直接拦截/)
  assert.match(formatMessage('zh', 'trustedDirs.desc'), /不会扩大 DSH 原生/)
  assert.match(formatMessage('zh', 'rules.scopeNote'), /主要针对可验证的文件读写，不是任意终端命令的过滤器/)
})

test('redesigned styles use strictly --dsw-alias-* tokens, focus-visible, reduced motion, and mobile rules', () => {
  const combined = `${SETTINGS_STYLES}\n${RULE_EDITOR_STYLES}`
  assert.doesNotMatch(combined, /#[0-9a-fA-F]{3,8}\b/)
  assert.doesNotMatch(combined, /\brgba?\s*\(/i)
  assert.doesNotMatch(combined, /\bhsla?\s*\(/i)

  assert.match(SETTINGS_STYLES, /--dsw-alias-bg-base/)
  assert.match(SETTINGS_STYLES, /--dsw-alias-bg-layer-1/)
  assert.match(SETTINGS_STYLES, /--dsw-alias-brand-primary/)
  assert.match(SETTINGS_STYLES, /--dsw-alias-state-success-primary/)
  assert.match(SETTINGS_STYLES, /--dsw-alias-state-warn-primary/)
  assert.match(SETTINGS_STYLES, /--dsw-alias-state-error-primary/)
  assert.match(SETTINGS_STYLES, /:focus-visible/)
  assert.match(SETTINGS_STYLES, /@media \(prefers-reduced-motion: reduce\)/)
  assert.match(SETTINGS_STYLES, /@media \(max-width: 560px\)/)
  assert.match(SETTINGS_STYLES, /\.dp-mobile\b/)
  assert.doesNotMatch(SETTINGS_STYLES, /dp-posture-meter|dp-posture-bar/)
})

test('section mounts combined styles, renders cleanly in zh/en/mobile, and wires RuleEditor + preview + save', async () => {
  const Section = createSettingsSectionComponent({
    localeService: { getLocale: () => ({ active: 'zh-CN' }) },
  })
  const htmlZh = renderToStaticMarkup(
    React.createElement(Section, {
      useMobile: () => false,
      usePanelInfo: (sel) => sel({ activePanelId: null }),
      useSessions: (sel) => sel({ byId: {} }),
    }),
  )
  assert.match(htmlZh, /data-testid="dsh-permission-settings"/)
  assert.match(htmlZh, /分级审批/)
  assert.match(htmlZh, /\.dp-ledger/)
  assert.match(htmlZh, /\.dp-re-root/)

  const SectionEn = createSettingsSectionComponent({
    localeService: { getLocale: () => ({ active: 'en-US' }) },
  })
  const htmlEnMobile = renderToStaticMarkup(
    React.createElement(SectionEn, {
      useMobile: () => true,
      usePanelInfo: (sel) => sel({ activePanelId: null }),
      useSessions: (sel) => sel({ byId: {} }),
    }),
  )
  assert.match(htmlEnMobile, /dp-root dp-mobile/)
  assert.match(htmlEnMobile, /Tiered approvals/)

  // Verify source wiring and guardrails (no Harness UI primitives import, no SCENARIO_POSTURES.tiers).
  const sectionSrc = await readFile(join(REPO_ROOT, 'src/client/section.tsx'), 'utf8')
  const scenarioSrc = await readFile(join(REPO_ROOT, 'src/client/components/ScenarioSelector.tsx'), 'utf8')
  assert.doesNotMatch(sectionSrc, /@deepseek-ai\/dsh-client-ui-primitives/)
  assert.doesNotMatch(scenarioSrc, /SCENARIO_POSTURES|\.tiers/)
  assert.match(sectionSrc, /import \{ RuleEditor \} from '\.\/components\/RuleEditor\.tsx'/)
  assert.match(sectionSrc, /globalRules:\s*draft\.globalRules/)
  assert.match(sectionSrc, /projectRules:/)
  assert.match(sectionSrc, /defaultClient\.preview\(/)
  assert.match(sectionSrc, /draftKey=\{draftKey\}/)
  assert.match(sectionSrc, /onEditingChange=\{setRuleFormOpen\}/)

  // 409 conflict & open-form save protections:
  // - Save is disabled while a 409 conflict is unresolved or a RuleEditor form is open.
  assert.match(sectionSrc, /saveBlockedByConflict\s*=\s*Boolean\(conflictMessage\)/)
  assert.match(sectionSrc, /saveBlockedByRuleForm\s*=\s*ruleFormOpen/)
  assert.match(sectionSrc, /saveDisabled\s*=[\s\S]*saveBlockedByConflict[\s\S]*saveBlockedByRuleForm/)
  // - Discard must NOT clear conflictMessage (view is still stale until explicit reload succeeds).
  const discardFn = sectionSrc.slice(
    sectionSrc.indexOf('const handleDiscard ='),
    sectionSrc.indexOf('const handleReloadAfterConflict ='),
  )
  assert.doesNotMatch(discardFn, /setConflictMessage\(null\)/)
  // - Conflict reload requires destructive consent when dirty OR an inline rule form is open,
  //   remounts RuleEditor on confirmed reload/discard so local form state resets in lockstep,
  //   and retains draft if load fails.
  assert.match(sectionSrc, /if \(dirty \|\| ruleFormOpen\)/)
  assert.match(sectionSrc, /key=\{ruleEditorKey\}/)
  assert.match(sectionSrc, /data-testid="dp-conflict-confirm-reload"/)
  assert.match(sectionSrc, /t\('conflict\.confirmYes'\)/)
  const reloadFn = sectionSrc.slice(
    sectionSrc.indexOf('const handleReloadAfterConflict ='),
    sectionSrc.indexOf('const handleClearGrants ='),
  )
  assert.doesNotMatch(reloadFn, /resetTransientForContextSwitch/)
  assert.match(reloadFn, /setConflictReloadError/)
  assert.match(reloadFn, /setRuleEditorKey/)
})

test('AuditSection translates rule_{scope}_{action} audit codes for owners while preserving technical title', () => {
  const scopes = ['project', 'global'] as const
  const actions = ['allow', 'review', 'ask', 'deny'] as const
  const tZh = makeT('zh')
  const tEn = makeT('en')

  for (const scope of scopes) {
    for (const action of actions) {
      const code = `rule_${scope}_${action}`
      const zhFmt = formatAuditCode(tZh, code)
      const enFmt = formatAuditCode(tEn, code)
      assert.equal(zhFmt.isTechnical, false)
      assert.equal(enFmt.isTechnical, false)
      assert.notEqual(zhFmt.label, code)
      assert.notEqual(enFmt.label, code)
    }
  }

  assert.deepEqual(formatAuditCode(tZh, 'rule_project_allow'), {
    label: '项目规则：直接放行',
    isTechnical: false,
  })
  assert.deepEqual(formatAuditCode(tEn, 'rule_global_deny'), {
    label: 'Global rule: always block',
    isTechnical: false,
  })
  assert.deepEqual(formatAuditCode(tZh, 'scoped_read'), {
    label: 'scoped_read',
    isTechnical: true,
  })

  const html = renderToStaticMarkup(
    React.createElement(AuditSection, {
      locale: 'zh',
      open: true,
      loading: false,
      error: null,
      records: [
        { tool: 'edit', code: 'rule_project_ask', decision: 'allow', source: 'human', at: Date.now() },
        { tool: 'read', code: 'scoped_read', decision: 'allow', source: 'guard', at: Date.now() },
      ],
      t: tZh,
      onToggle: () => {},
      onRefresh: () => {},
    }),
  )
  assert.match(html, /title="rule_project_ask">项目规则：先问我</)
  assert.match(html, /title="scoped_read">scoped_read</)
})

test('all supporting sections render accessible redesigned markup cleanly in zh and en', () => {
  for (const locale of ['zh', 'en'] as const) {
    const t = makeT(locale)
    const reviewerHtml = renderToStaticMarkup(
      React.createElement(ReviewerSection, {
        idPrefix: `rev-${locale}`,
        model: { provider: 'openai', model: 'gpt-mini', effort: '' },
        catalog: [{ provider: 'openai', model: 'gpt-mini', efforts: ['low', 'high'] }],
        modelsLoading: false,
        testing: false,
        testResult: { ok: true, text: t('reviewer.testOk') },
        disabled: false,
        t,
        onRefreshModels: () => {},
        onModelChange: () => {},
        onEffortChange: () => {},
        onTest: () => {},
      }),
    )
    assert.match(reviewerHtml, /data-testid="dp-test-result"/)
    assert.match(reviewerHtml, /<svg\b/)

    const trustedHtml = renderToStaticMarkup(
      React.createElement(TrustedDirsSection, {
        idPrefix: `dir-${locale}`,
        dirs: [{ path: '/workspace/shared', mode: 'read' }],
        newPath: '',
        newMode: 'read',
        error: null,
        disabled: false,
        t,
        onNewPathChange: () => {},
        onNewModeChange: () => {},
        onAdd: () => {},
        onModeChange: () => {},
        onRemove: () => {},
      }),
    )
    assert.match(trustedHtml, /\/workspace\/shared/)

    const prefsHtml = renderToStaticMarkup(
      React.createElement(PreferencesSection, {
        idPrefix: `pref-${locale}`,
        globalPreferences: 'ask before deleting',
        projectRoot: '/workspace/app',
        projectPreferences: null,
        disabled: false,
        t,
        onGlobalChange: () => {},
        onToggleProjectOverride: () => {},
        onProjectChange: () => {},
      }),
    )
    assert.match(prefsHtml, /role="switch"/)

    const grantsHtml = renderToStaticMarkup(
      React.createElement(GrantsSection, {
        grantCount: 2,
        confirming: true,
        clearing: false,
        disabled: false,
        message: null,
        t,
        onStartConfirm: () => {},
        onCancelConfirm: () => {},
        onConfirmClear: () => {},
      }),
    )
    assert.match(grantsHtml, /role="alert"/)

    const auditHtml = renderToStaticMarkup(
      React.createElement(AuditSection, {
        locale,
        open: true,
        loading: false,
        error: null,
        records: [{ tool: 'read', code: 'scoped_read', decision: 'allow', source: 'guard', at: Date.now() }],
        t,
        onToggle: () => {},
        onRefresh: () => {},
      }),
    )
    assert.match(auditHtml, /scoped_read/)
  }
})
