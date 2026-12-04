import type { MatchedRule, RuleSets } from '../shared/rules.ts'

export type Scenario = 'balanced' | 'multi' | 'strict' | 'fast'
export type GuardConfig = { scenario: Scenario; trustedDirs: { path: string; mode: 'read' | 'write' }[] } & Partial<RuleSets>
export type GuardInput = {
  tool: string; args: Record<string, unknown>; workspaceRoot: string; cwd: string; config: GuardConfig
  /** Additional host-resolved private/control-plane directories; never sourced from tool arguments. */
  protectedDirs?: string[]
  /** Linked runtime source directories: apply normal read policy, never authorize file writes. */
  protectedWriteDirs?: string[]
}
export type GuardResult = { action: 'allow' | 'ask' | 'deny' | 'review'; code: string; summary: string; segments?: string[]; rememberable?: boolean; scopeFingerprint?: string; matchedRule?: MatchedRule }

export function decision(action: GuardResult['action'], code: string, summary: string, rememberable = false): GuardResult {
  return { action, code, summary, rememberable }
}
const rank = { deny: 3, ask: 2, review: 1, allow: 0 }
export function stronger(a: GuardResult, b: GuardResult): GuardResult { return rank[a.action] >= rank[b.action] ? a : b }
