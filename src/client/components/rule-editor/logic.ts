import {
  MAX_FILE_RULES,
  MAX_RULE_PATTERN,
  validFileRulePattern,
  type FileRule,
} from '../../../shared/rules.ts'

export type RuleScope = 'project' | 'global'
export type RuleTargetKind = 'file' | 'directory'

export type RulePatternErrorCode =
  | 'empty'
  | 'tooLong'
  | 'absolute'
  | 'backslash'
  | 'leadingDotSlash'
  | 'dotSegment'
  | 'trailingSlash'
  | 'wildcard'
  | 'fileEndsWithGlob'
  | 'invalidChars'
  | 'duplicate'
  | 'limit'

export type PreviewPathErrorCode = 'empty' | 'invalid'

const RULE_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/
const RULE_SEGMENT_RE = /^[\p{L}\p{N}_-][\p{L}\p{N}_. -]*$/u
const WINDOWS_DRIVE_RE = /^[a-zA-Z]:/
const WILDCARD_RE = /[*?[\]{}]/
const PREVIEW_FORBIDDEN_RE = /[\p{Cc}\p{Cf}\\:*?[\]{}]/u

export function isDirectoryPattern(pattern: string): boolean {
  return pattern.endsWith('/**')
}

export function decomposeRulePattern(pattern: string): {
  path: string
  targetKind: RuleTargetKind
} {
  if (pattern.endsWith('/**')) {
    return { path: pattern.slice(0, -3), targetKind: 'directory' }
  }
  return { path: pattern, targetKind: 'file' }
}

/**
 * Validate raw path input + no-code target kind and produce the exact pattern
 * string accepted by `src/shared/rules.ts` (`validFileRulePattern`).
 * Never silently strips leading `./`, `/`, `\` or hidden dot segments.
 */
export function composeRulePattern(
  rawPath: string,
  targetKind: RuleTargetKind,
): { pattern: string | null; error: RulePatternErrorCode | null } {
  if (rawPath.length === 0 || rawPath.trim().length === 0) {
    return { pattern: null, error: 'empty' }
  }
  if (rawPath.includes('\\')) {
    return { pattern: null, error: 'backslash' }
  }
  if (rawPath.startsWith('/') || WINDOWS_DRIVE_RE.test(rawPath)) {
    return { pattern: null, error: 'absolute' }
  }
  if (rawPath.startsWith('./') || rawPath.startsWith('../') || rawPath === '.' || rawPath === '..') {
    return { pattern: null, error: 'leadingDotSlash' }
  }

  let base = rawPath
  if (targetKind === 'directory') {
    if (base.endsWith('/**')) {
      base = base.slice(0, -3)
    }
    if (base.length === 0) {
      return { pattern: null, error: 'wildcard' }
    }
  } else if (base.endsWith('/**')) {
    return { pattern: null, error: 'fileEndsWithGlob' }
  }

  if (WILDCARD_RE.test(base)) {
    return { pattern: null, error: 'wildcard' }
  }
  if (base.endsWith('/') || base.includes('//')) {
    return { pattern: null, error: 'trailingSlash' }
  }

  const segments = base.split('/')
  for (const part of segments) {
    if (part.length === 0) {
      return { pattern: null, error: 'trailingSlash' }
    }
    if (part.startsWith('.')) {
      return { pattern: null, error: 'dotSegment' }
    }
    if (!RULE_SEGMENT_RE.test(part) || part.trimEnd() !== part || part.includes('  ')) {
      return { pattern: null, error: 'invalidChars' }
    }
  }

  const composed = targetKind === 'directory' ? `${base}/**` : base
  if (composed.length > MAX_RULE_PATTERN) {
    return { pattern: null, error: 'tooLong' }
  }
  if (!validFileRulePattern(composed)) {
    return { pattern: null, error: 'invalidChars' }
  }
  return { pattern: composed, error: null }
}

export function validateRuleCandidate(input: {
  rules: readonly FileRule[]
  operation: FileRule['operation']
  rawPath: string
  targetKind: RuleTargetKind
  editingId?: string | null
}): { pattern: string | null; error: RulePatternErrorCode | null } {
  const editing = Boolean(input.editingId)
  if (!editing && input.rules.length >= MAX_FILE_RULES) {
    return { pattern: null, error: 'limit' }
  }
  const { pattern, error } = composeRulePattern(input.rawPath, input.targetKind)
  if (error || !pattern) {
    return { pattern: null, error }
  }
  const duplicate = input.rules.some(
    (rule) =>
      rule.id !== input.editingId &&
      rule.operation === input.operation &&
      rule.pattern === pattern,
  )
  if (duplicate) {
    return { pattern: null, error: 'duplicate' }
  }
  return { pattern, error: null }
}

/**
 * Matches host `samplePath` rules in `src/adapter/dsh/settings.ts`:
 * concrete project-relative file path (no globs, backslashes, control chars,
 * absolute prefixes, or dot-traversal segments).
 */
export function validatePreviewPath(rawPath: string): {
  path: string | null
  error: PreviewPathErrorCode | null
} {
  const trimmed = rawPath.trim()
  if (!trimmed) {
    return { path: null, error: 'empty' }
  }
  if (
    trimmed.length > 1024 ||
    trimmed.startsWith('/') ||
    PREVIEW_FORBIDDEN_RE.test(trimmed) ||
    !trimmed.split('/').every((segment) => segment !== '' && segment !== '.' && segment !== '..')
  ) {
    return { path: null, error: 'invalid' }
  }
  return { path: trimmed, error: null }
}

export function createRuleId(existing: readonly FileRule[]): string {
  const used = new Set(existing.map((rule) => rule.id))
  for (let attempt = 0; attempt < 16; attempt++) {
    const timePart = Date.now().toString(36)
    const randPart = Math.floor(Math.random() * 0x100000).toString(36)
    const candidate = `rule_${timePart}_${randPart}`
    if (RULE_ID_RE.test(candidate) && !used.has(candidate)) {
      return candidate
    }
  }
  let seq = existing.length + 1
  while (used.has(`rule_${seq}`)) seq += 1
  return `rule_${seq}`
}

export function addFileRule(
  rules: readonly FileRule[],
  next: Omit<FileRule, 'id'> & { id?: string },
): FileRule[] {
  const id = next.id && RULE_ID_RE.test(next.id) ? next.id : createRuleId(rules)
  return [
    ...rules,
    {
      id,
      operation: next.operation,
      pattern: next.pattern,
      action: next.action,
    },
  ]
}

export function updateFileRule(
  rules: readonly FileRule[],
  id: string,
  patch: Pick<FileRule, 'operation' | 'pattern' | 'action'>,
): FileRule[] {
  return rules.map((rule) =>
    rule.id === id
      ? {
          id: rule.id,
          operation: patch.operation,
          pattern: patch.pattern,
          action: patch.action,
        }
      : rule,
  )
}

export function deleteFileRule(rules: readonly FileRule[], id: string): FileRule[] {
  return rules.filter((rule) => rule.id !== id)
}

export function moveFileRule(
  rules: readonly FileRule[],
  index: number,
  direction: -1 | 1,
): FileRule[] {
  const target = index + direction
  if (index < 0 || index >= rules.length || target < 0 || target >= rules.length) {
    return [...rules]
  }
  const next = [...rules]
  const [item] = next.splice(index, 1)
  next.splice(target, 0, item!)
  return next
}

export function computeRulesSignature(
  globalRules: readonly FileRule[],
  projectRules: readonly FileRule[],
): string {
  return JSON.stringify([
    projectRules.map((r) => [r.id, r.operation, r.pattern, r.action]),
    globalRules.map((r) => [r.id, r.operation, r.pattern, r.action]),
  ])
}

export interface PreviewCoordinator {
  begin: () => { seq: number; signal: AbortSignal }
  isCurrent: (seq: number, signal: AbortSignal) => boolean
  invalidate: () => void
}

/**
 * Coordinates in-flight rule preview requests so edits, scope switches,
 * session/draft changes, or op/path changes immediately abort prior requests
 * and drop any late-resolving responses.
 */
export function createPreviewCoordinator(): PreviewCoordinator {
  let seq = 0
  let controller: AbortController | null = null

  const invalidate = () => {
    seq += 1
    if (controller) {
      controller.abort()
      controller = null
    }
  }

  return {
    begin() {
      invalidate()
      const next = new AbortController()
      controller = next
      return { seq, signal: next.signal }
    },
    isCurrent(candidateSeq: number, signal: AbortSignal) {
      return candidateSeq === seq && !signal.aborted
    },
    invalidate,
  }
}
