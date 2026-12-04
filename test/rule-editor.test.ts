import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'
import {
  MAX_FILE_RULES,
  MAX_RULE_PATTERN,
  parseRules,
  validFileRulePattern,
  type FileRule,
} from '../src/shared/rules.ts'
import {
  addFileRule,
  composeRulePattern,
  computeRulesSignature,
  createPreviewCoordinator,
  createRuleId,
  decomposeRulePattern,
  deleteFileRule,
  moveFileRule,
  updateFileRule,
  validatePreviewPath,
  validateRuleCandidate,
} from '../src/client/components/rule-editor/logic.ts'
import {
  copyText,
  explainPreviewCode,
  RULE_EDITOR_DICTIONARIES,
} from '../src/client/rule-editor-copy.ts'
import { RULE_EDITOR_STYLES } from '../src/client/rule-editor-styles.ts'
import type { RulePreview } from '../src/client/types.ts'

const __dirname = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = join(__dirname, '..')
const nodeRequire = createRequire(import.meta.url)

/**
 * In-memory TypeScript/TSX loader for isolated testing without touching dist/.
 */
function loadTsxModule<T>(entryAbsPath: string): T {
  const cache = new Map<string, { exports: unknown }>()

  function load(absPath: string): unknown {
    const existing = cache.get(absPath)
    if (existing) return existing.exports

    const source = readFileSync(absPath, 'utf8')
    const { outputText } = ts.transpileModule(source, {
      fileName: absPath,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2024,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    })

    const mod = { exports: {} as Record<string, unknown> }
    cache.set(absPath, mod)

    const localRequire = (specifier: string): unknown => {
      if (specifier.startsWith('.')) {
        const target = resolve(dirname(absPath), specifier)
        return load(target)
      }
      return nodeRequire(specifier)
    }

    const fn = new Function('require', 'module', 'exports', outputText)
    fn(localRequire, mod, mod.exports)
    return mod.exports
  }

  return load(entryAbsPath) as T
}

test('composeRulePattern matches shared validFileRulePattern and parseRules strictly', () => {
  const validFiles = [
    'package.json',
    'config/production.json',
    'docs/release notes.md',
    'src/模块-1/index_2.ts',
    'a-b_c.1',
  ]
  for (const raw of validFiles) {
    const res = composeRulePattern(raw, 'file')
    assert.equal(res.error, null, `expected valid file: ${raw}`)
    assert.equal(res.pattern, raw)
    assert.equal(validFileRulePattern(res.pattern), true)
    assert.equal(
      parseRules([{ id: 'rule_1', operation: 'read', pattern: res.pattern, action: 'allow' }]).length,
      1,
    )
  }

  const validDirs: Array<[string, string]> = [
    ['docs', 'docs/**'],
    ['src/generated', 'src/generated/**'],
    ['src/generated/**', 'src/generated/**'],
    ['deploy/staging env', 'deploy/staging env/**'],
  ]
  for (const [raw, expected] of validDirs) {
    const res = composeRulePattern(raw, 'directory')
    assert.equal(res.error, null, `expected valid directory: ${raw}`)
    assert.equal(res.pattern, expected)
    assert.equal(validFileRulePattern(res.pattern), true)
    assert.equal(
      parseRules([{ id: 'rule_dir', operation: 'write', pattern: res.pattern, action: 'review' }]).length,
      1,
    )
    assert.deepEqual(decomposeRulePattern(expected), {
      path: expected.slice(0, -3),
      targetKind: 'directory',
    })
  }

  const invalidCases: Array<[string, 'file' | 'directory', string]> = [
    ['', 'file', 'empty'],
    ['   ', 'directory', 'empty'],
    ['/etc/passwd', 'file', 'absolute'],
    ['C:/repo/file.ts', 'file', 'absolute'],
    ['src\\app.ts', 'file', 'backslash'],
    ['./src/app.ts', 'file', 'leadingDotSlash'],
    ['../secret.txt', 'file', 'leadingDotSlash'],
    ['.env', 'file', 'dotSegment'],
    ['.git/config', 'file', 'dotSegment'],
    ['src/.hidden/file.ts', 'file', 'dotSegment'],
    ['src/..', 'directory', 'dotSegment'],
    ['src/', 'directory', 'trailingSlash'],
    ['src//app.ts', 'file', 'trailingSlash'],
    ['src/*.ts', 'file', 'wildcard'],
    ['**', 'directory', 'wildcard'],
    ['src/generated/**/**', 'directory', 'wildcard'],
    ['src/generated/**', 'file', 'fileEndsWithGlob'],
    ['src/file  name.ts', 'file', 'invalidChars'],
    ['src/file.ts ', 'file', 'invalidChars'],
    [' src/file.ts', 'file', 'invalidChars'],
    ['src/a:b.ts', 'file', 'invalidChars'],
    ['a'.repeat(MAX_RULE_PATTERN + 1), 'file', 'tooLong'],
    ['a'.repeat(MAX_RULE_PATTERN - 2), 'directory', 'tooLong'],
  ]

  for (const [raw, kind, expectedErr] of invalidCases) {
    const res = composeRulePattern(raw, kind)
    assert.equal(res.pattern, null, `expected rejection for ${raw} (${kind})`)
    assert.equal(res.error, expectedErr, `wrong error code for ${raw} (${kind})`)
  }
})

test('validateRuleCandidate enforces scope limit and duplicate detection while permitting edits', () => {
  const existing: FileRule[] = [
    { id: 'r1', operation: 'write', pattern: 'docs/**', action: 'allow' },
  ]

  assert.equal(
    validateRuleCandidate({
      rules: existing,
      operation: 'write',
      rawPath: 'docs',
      targetKind: 'directory',
    }).error,
    'duplicate',
  )

  // Different operation on same pattern is allowed.
  assert.equal(
    validateRuleCandidate({
      rules: existing,
      operation: 'read',
      rawPath: 'docs',
      targetKind: 'directory',
    }).error,
    null,
  )

  // Editing the same rule does not trigger self-duplicate.
  assert.equal(
    validateRuleCandidate({
      rules: existing,
      operation: 'write',
      rawPath: 'docs',
      targetKind: 'directory',
      editingId: 'r1',
    }).error,
    null,
  )

  // 32 rules limit applies to add, not edit.
  const fullList: FileRule[] = Array.from({ length: MAX_FILE_RULES }, (_, i) => ({
    id: `r_${i}`,
    operation: 'read',
    pattern: `dir/file_${i}.ts`,
    action: 'allow',
  }))

  assert.equal(
    validateRuleCandidate({
      rules: fullList,
      operation: 'read',
      rawPath: 'dir/new.ts',
      targetKind: 'file',
    }).error,
    'limit',
  )

  assert.equal(
    validateRuleCandidate({
      rules: fullList,
      operation: 'read',
      rawPath: 'dir/file_0.ts',
      targetKind: 'file',
      editingId: 'r_0',
    }).error,
    null,
  )
})

test('validatePreviewPath matches host samplePath rules (concrete relative file only)', () => {
  assert.deepEqual(validatePreviewPath('deploy/app.yml'), { path: 'deploy/app.yml', error: null })
  assert.deepEqual(validatePreviewPath('  .env  '), { path: '.env', error: null })
  assert.deepEqual(validatePreviewPath('src/generated/schema.ts'), {
    path: 'src/generated/schema.ts',
    error: null,
  })

  assert.equal(validatePreviewPath('').error, 'empty')
  assert.equal(validatePreviewPath('   ').error, 'empty')

  const invalid = [
    '/etc/passwd',
    'src/**',
    'src/*.ts',
    'src/a?b.ts',
    'src/[a].ts',
    'src/{a,b}.ts',
    '../outside.ts',
    './local.ts',
    'a//b.ts',
    'dir/',
    'a\\b.ts',
    'C:foo.ts',
    'src/a\nb.ts',
    'a'.repeat(1025),
  ]
  for (const sample of invalid) {
    assert.equal(validatePreviewPath(sample).error, 'invalid', `should reject preview path: ${sample}`)
  }
})

test('immutable rule list operations preserve order, IDs, bounds, and parseRules validity', () => {
  let list: FileRule[] = []
  list = addFileRule(list, { operation: 'write', pattern: 'docs/**', action: 'allow' })
  list = addFileRule(list, { operation: 'write', pattern: 'config/prod.json', action: 'ask' })
  list = addFileRule(list, { operation: 'read', pattern: 'secrets/export.txt', action: 'deny' })

  assert.equal(list.length, 3)
  assert.equal(parseRules(list).length, 3)

  const originalFirstId = list[0]!.id
  const movedDown = moveFileRule(list, 0, 1)
  assert.equal(movedDown[1]!.id, originalFirstId)
  assert.equal(list[0]!.id, originalFirstId) // immutable

  // Out-of-bounds move keeps order unchanged.
  assert.deepEqual(moveFileRule(movedDown, 0, -1), movedDown)
  assert.deepEqual(moveFileRule(movedDown, 2, 1), movedDown)

  // Update preserves ID and position.
  const updated = updateFileRule(movedDown, originalFirstId, {
    operation: 'write',
    pattern: 'docs/**',
    action: 'review',
  })
  assert.equal(updated[1]!.id, originalFirstId)
  assert.equal(updated[1]!.action, 'review')

  // Delete removes only matching ID.
  const deleted = deleteFileRule(updated, originalFirstId)
  assert.equal(deleted.length, 2)
  assert.equal(deleted.some((r) => r.id === originalFirstId), false)

  // Generated IDs stay unique and valid.
  const nextId = createRuleId(deleted)
  assert.match(nextId, /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/)
  assert.equal(deleted.some((r) => r.id === nextId), false)
})

test('preview coordinator aborts prior requests and drops stale completions across edits/scope/session/op/path', () => {
  const coordinator = createPreviewCoordinator()

  const req1 = coordinator.begin()
  assert.equal(req1.signal.aborted, false)
  assert.equal(coordinator.isCurrent(req1.seq, req1.signal), true)

  // Starting a new request aborts req1 and invalidates its seq.
  const req2 = coordinator.begin()
  assert.equal(req1.signal.aborted, true)
  assert.equal(coordinator.isCurrent(req1.seq, req1.signal), false)
  assert.equal(req2.signal.aborted, false)
  assert.equal(coordinator.isCurrent(req2.seq, req2.signal), true)

  // Invalidating on edit / scope / draftKey / op / path aborts req2 too.
  coordinator.invalidate()
  assert.equal(req2.signal.aborted, true)
  assert.equal(coordinator.isCurrent(req2.seq, req2.signal), false)

  // computeRulesSignature detects order, action, and scope mutations.
  const rA: FileRule = { id: 'a', operation: 'write', pattern: 'docs/**', action: 'allow' }
  const rB: FileRule = { id: 'b', operation: 'write', pattern: 'deploy/**', action: 'ask' }
  const sig1 = computeRulesSignature([rA], [rB])
  const sig2 = computeRulesSignature([rA], [rB, { ...rA, id: 'c' }])
  const sig3 = computeRulesSignature([rA], [{ ...rB, action: 'deny' }])
  const sig4 = computeRulesSignature([], [rB, rA])
  const sig5 = computeRulesSignature([], [rA, rB])

  assert.notEqual(sig1, sig2)
  assert.notEqual(sig1, sig3)
  assert.notEqual(sig4, sig5)
})

test('bilingual copy has full zh/en parity, no middle-dot strings, and explains preview codes', () => {
  const zhKeys = Object.keys(RULE_EDITOR_DICTIONARIES.zh).sort()
  const enKeys = Object.keys(RULE_EDITOR_DICTIONARIES.en).sort()
  assert.deepEqual(enKeys, zhKeys)

  for (const key of zhKeys) {
    const zhVal = RULE_EDITOR_DICTIONARIES.zh[key as keyof typeof RULE_EDITOR_DICTIONARIES.zh]
    const enVal = RULE_EDITOR_DICTIONARIES.en[key as keyof typeof RULE_EDITOR_DICTIONARIES.en]
    assert.ok(zhVal.trim().length > 0, `empty zh copy: ${key}`)
    assert.ok(enVal.trim().length > 0, `empty en copy: ${key}`)
    assert.equal(zhVal.includes('·'), false, `unexpected middle-dot in zh:${key}`)
    assert.equal(enVal.includes('·'), false, `unexpected middle-dot in en:${key}`)
  }

  for (const code of [
    'file_rule_allow',
    'file_rule_ask',
    'file_rule_deny',
    'review_workspace_read',
    'review_workspace_write',
    'review_trusted_read',
    'review_trusted_write',
    'unreviewable_file_rule',
    'restricted_read_channel',
  ]) {
    assert.ok(!explainPreviewCode('zh', code).includes(code), `zh missing real preview code: ${code}`)
    assert.ok(!explainPreviewCode('en', code).includes(code), `en missing real preview code: ${code}`)
  }
  for (const scope of ['project', 'global'] as const) {
    for (const action of ['allow', 'review', 'ask', 'deny'] as const) {
      const code = `rule_${scope}_${action}`
      assert.ok(!explainPreviewCode('zh', code).includes(code))
      assert.ok(!explainPreviewCode('en', code).includes(code))
    }
  }
  assert.doesNotMatch(copyText('zh', 'list.reorderHint'), /拖动/)
  assert.match(copyText('zh', 'action.allowHint'), /内置护栏/)
  assert.match(copyText('zh', 'preview.desc'), /不会读取文件内容/)
  assert.match(copyText('en', 'preview.desc'), /metadata; never reads file contents/i)
  assert.equal(copyText('zh', 'form.submitAdd'), '加入草稿')
  assert.equal(copyText('zh', 'form.submitSave'), '更新草稿')
  assert.match(copyText('zh', 'form.stageHint'), /先加入草稿，再预览或保存/)
  assert.doesNotMatch(explainPreviewCode('zh', 'file_rule_ask', true), /内置/)
  assert.doesNotMatch(explainPreviewCode('en', 'file_rule_ask', true), /built-in/i)
  assert.doesNotMatch(explainPreviewCode('zh', 'custom_future_code', true), /内置/)
  assert.doesNotMatch(explainPreviewCode('en', 'custom_future_code', true), /built-in/i)
  assert.match(explainPreviewCode('zh', 'custom_future_code', false), /内置策略/)
  assert.match(explainPreviewCode('zh', 'protected_path'), /内置护栏/)
  assert.match(explainPreviewCode('en', 'protected_path'), /built-in guardrail/i)
  assert.match(explainPreviewCode('en', 'custom_unseen_code'), /custom_unseen_code/)
  assert.equal(copyText('en', 'list.count', { count: 2, max: 32 }), '2 / 32 rules')
})

test('RULE_EDITOR_STYLES uses strictly .dp-re-* classes and --dsw-alias-* host tokens', () => {
  assert.doesNotMatch(RULE_EDITOR_STYLES, /#[0-9a-fA-F]{3,8}\b/)
  assert.doesNotMatch(RULE_EDITOR_STYLES, /\brgba?\s*\(/i)
  assert.doesNotMatch(RULE_EDITOR_STYLES, /\bhsla?\s*\(/i)

  const vars = [...RULE_EDITOR_STYLES.matchAll(/var\((--[^,)]+)/g)].map((m) => m[1]!)
  assert.ok(vars.length > 0)
  for (const token of vars) {
    assert.ok(token.startsWith('--dsw-alias-'), `non-alias token in rule-editor styles: ${token}`)
  }

  assert.match(RULE_EDITOR_STYLES, /\.dp-mobile\s+\.dp-re-/)
  assert.match(RULE_EDITOR_STYLES, /@media\s*\(max-width:\s*560px\)/)
  assert.match(RULE_EDITOR_STYLES, /@media\s*\(prefers-reduced-motion:\s*reduce\)/)
})

test('RuleEditor, RuleForm, and RulePreviewPanel render semantic TSX in zh/en for project and no-session states', () => {
  const { RuleEditor } = loadTsxModule<{
    RuleEditor: React.ComponentType<{
      locale: 'zh' | 'en'
      globalRules: FileRule[]
      projectRules: FileRule[]
      projectRoot: string | null
      disabled: boolean
      onChange: (scope: 'global' | 'project', rules: FileRule[]) => void
      onPreview: (op: 'read' | 'write', path: string, signal: AbortSignal) => Promise<RulePreview>
      draftKey: string
      onEditingChange?: (active: boolean) => void
    }>
  }>(join(REPO_ROOT, 'src/client/components/RuleEditor.tsx'))

  const { RuleForm } = loadTsxModule<{
    RuleForm: React.ComponentType<{
      idPrefix: string
      locale: 'zh' | 'en'
      scope: 'global' | 'project'
      rules: readonly FileRule[]
      initialRule: FileRule | null
      disabled: boolean
      onSubmit: (v: Pick<FileRule, 'operation' | 'pattern' | 'action'>) => void
      onCancel: () => void
    }>
  }>(join(REPO_ROOT, 'src/client/components/rule-editor/RuleForm.tsx'))

  const { RulePreviewPanel } = loadTsxModule<{
    RulePreviewPanel: React.ComponentType<{
      idPrefix: string
      locale: 'zh' | 'en'
      projectRoot: string | null
      disabled: boolean
      pendingForm: boolean
      operation: 'read' | 'write'
      path: string
      running: boolean
      result: RulePreview | null
      error: string | null
      onOperationChange: (op: 'read' | 'write') => void
      onPathChange: (path: string) => void
      onRun: () => void
    }>
  }>(join(REPO_ROOT, 'src/client/components/rule-editor/RulePreviewPanel.tsx'))

  const noopPreview = async (): Promise<RulePreview> => ({
    action: 'allow',
    code: 'scoped_read',
    modelConfigured: false,
  })

  // 1. Populated project scope in zh
  const zhHtml = renderToStaticMarkup(
    React.createElement(RuleEditor, {
      locale: 'zh',
      projectRoot: '/workspace/demo',
      projectRules: [
        { id: 'p1', operation: 'write', pattern: 'src/generated/**', action: 'allow' },
        { id: 'p2', operation: 'write', pattern: 'deploy/prod.yml', action: 'ask' },
      ],
      globalRules: [{ id: 'g1', operation: 'read', pattern: 'docs/**', action: 'allow' }],
      disabled: false,
      onChange: () => {},
      onPreview: noopPreview,
      draftKey: 'sess-1:1',
      onEditingChange: () => {},
    }),
  )
  assert.match(zhHtml, /role="tablist"/)
  assert.match(zhHtml, /当前项目/)
  assert.match(zhHtml, /全局规则/)
  assert.match(zhHtml, /\/workspace\/demo/)
  assert.match(zhHtml, /src\/generated\/\*\*/)
  assert.match(zhHtml, /deploy\/prod\.yml/)
  assert.match(zhHtml, /保存前试测路径/)
  assert.match(zhHtml, /不会读取文件内容、修改文件或执行工具/)

  // 2. No active project session -> defaults to global tab, preview unavailable
  const noProjectHtml = renderToStaticMarkup(
    React.createElement(RuleEditor, {
      locale: 'en',
      projectRoot: null,
      projectRules: [],
      globalRules: [],
      disabled: false,
      onChange: () => {},
      onPreview: noopPreview,
      draftKey: 'none:1',
    }),
  )
  assert.match(noProjectHtml, /No global file rules yet/)
  assert.match(noProjectHtml, /Open a single active project session to simulate/)
  assert.doesNotMatch(noProjectHtml, /Test path<\/button>/)

  // 3. RuleForm editing a directory rule pre-selects folder mode and displays /** suffix
  const formHtml = renderToStaticMarkup(
    React.createElement(RuleForm, {
      idPrefix: 're-test',
      locale: 'en',
      scope: 'project',
      rules: [{ id: 'p1', operation: 'write', pattern: 'src/generated/**', action: 'review' }],
      initialRule: { id: 'p1', operation: 'write', pattern: 'src/generated/**', action: 'review' },
      disabled: false,
      onSubmit: () => {},
      onCancel: () => {},
    }),
  )
  assert.match(formHtml, /role="radiogroup"/)
  assert.match(formHtml, /value="src\/generated"/)
  assert.match(formHtml, /\/\*\*/)
  assert.match(formHtml, /Model review/)
  assert.match(formHtml, /Update draft/)

  const zhAddFormHtml = renderToStaticMarkup(
    React.createElement(RuleForm, {
      idPrefix: 're-add-zh',
      locale: 'zh',
      scope: 'project',
      rules: [],
      initialRule: null,
      disabled: false,
      onSubmit: () => {},
      onCancel: () => {},
    }),
  )
  assert.match(zhAddFormHtml, /加入草稿/)
  assert.match(zhAddFormHtml, /先加入草稿，再预览或保存/)

  // 4. RulePreviewPanel displays matched rule, explanation, and model-not-configured warning
  const previewHtml = renderToStaticMarkup(
    React.createElement(RulePreviewPanel, {
      idPrefix: 're-prev',
      locale: 'en',
      projectRoot: '/workspace/demo',
      disabled: false,
      pendingForm: false,
      operation: 'write',
      path: 'deploy/app.yml',
      running: false,
      result: {
        action: 'review',
        code: 'review_workspace_write',
        matchedRule: {
          id: 'p2',
          scope: 'project',
          pattern: 'deploy/app.yml',
          action: 'review',
        },
        modelConfigured: false,
      },
      error: null,
      onOperationChange: () => {},
      onPathChange: () => {},
      onRun: () => {},
    }),
  )
  assert.match(previewHtml, /Matched project rule: deploy\/app\.yml/)
  assert.match(previewHtml, /Policy sends this project file write to review/)
  assert.match(previewHtml, /No reviewer model is configured/)

  // 5. RulePreviewPanel disables controls and shows staging hint while a rule form is open
  const gatedPreviewHtml = renderToStaticMarkup(
    React.createElement(RulePreviewPanel, {
      idPrefix: 're-prev-gated',
      locale: 'zh',
      projectRoot: '/workspace/demo',
      disabled: false,
      pendingForm: true,
      operation: 'write',
      path: 'deploy/app.yml',
      running: false,
      result: null,
      error: null,
      onOperationChange: () => {},
      onPathChange: () => {},
      onRun: () => {},
    }),
  )
  assert.match(gatedPreviewHtml, /请先加入草稿或取消编辑，再预览或保存/)
  assert.match(gatedPreviewHtml, /<input[^>]*disabled=""/)
  assert.match(gatedPreviewHtml, /<button[^>]*disabled=""[^>]*>试测判定<\/button>/)
})
