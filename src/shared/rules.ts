/** Serializable rule contract shared by the settings service, client and guard.
 * This module intentionally imports neither Node filesystem APIs nor config. */
export type FileRule = {
  id: string
  operation: 'read' | 'write'
  pattern: string
  action: 'allow' | 'review' | 'ask' | 'deny'
}
export type RuleSets = { globalRules: FileRule[]; projectRules: FileRule[] }
export type MatchedRule = Pick<FileRule, 'id' | 'pattern' | 'action'> & { scope: 'global' | 'project' }
export interface RulePreview {
  action: FileRule['action']
  code: string
  modelConfigured: boolean
  matchedRule?: MatchedRule
}

const invalid = (): never => {
  throw new Error('Invalid file rule list.')
}
const keys = ['id', 'operation', 'pattern', 'action'] as const
export const MAX_FILE_RULES = 32
export const MAX_RULE_PATTERN = 256

export function validFileRulePattern(pattern: unknown): pattern is string {
  if (typeof pattern !== 'string' || pattern.length < 1 || pattern.length > MAX_RULE_PATTERN) return false
  const prefix = pattern.endsWith('/**') ? pattern.slice(0, -3) : pattern
  // No regex/glob language other than the one terminal subtree marker. A
  // pattern cannot designate the project root, a dot path, or a parent.
  return (
    !prefix.includes('..') &&
    prefix
      .split('/')
      .every(
        (part) =>
          /^[\p{L}\p{N}_-][\p{L}\p{N}_. -]*$/u.test(part) && part.trimEnd() === part && !part.includes('  '),
      )
  )
}

export function parseRules(value: unknown): FileRule[] {
  if (!Array.isArray(value) || value.length > MAX_FILE_RULES) return invalid()
  const seen = new Set<string>(),
    parsed: FileRule[] = []
  for (const row of value as unknown[]) {
    if (
      typeof row !== 'object' ||
      row === null ||
      Object.getPrototypeOf(row) !== Object.prototype ||
      Reflect.ownKeys(row).length !== keys.length ||
      !keys.every((k) => Object.hasOwn(row, k))
    )
      return invalid()
    const { id, operation, pattern, action } = row as Record<string, unknown>
    if (
      typeof id !== 'string' ||
      !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(id) ||
      seen.has(id) ||
      !validFileRulePattern(pattern) ||
      (operation !== 'read' && operation !== 'write') ||
      (action !== 'allow' && action !== 'review' && action !== 'ask' && action !== 'deny')
    )
      return invalid()
    seen.add(id)
    parsed.push({ id, operation, pattern, action })
  }
  return parsed
}
