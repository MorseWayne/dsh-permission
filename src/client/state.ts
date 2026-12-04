import type {
  Model,
  PanelInfoLike,
  Policy,
  ReviewerModelOption,
  SessionListStateLike,
  SettingsView,
  TrustedDirMode,
} from './types.ts'
import type { FileRule, RuleSets } from '../shared/rules.ts'

export const MAX_TRUSTED_DIRS = 32
export const MAX_PREFERENCE_CHARS = 2048

export interface SettingsDraft extends RuleSets {
  config: Policy
  projectPreferences: string | null
}

export function clonePolicy(policy: Policy): Policy {
  return {
    scenario: policy.scenario,
    model: policy.model ? { ...policy.model } : null,
    trustedDirs: policy.trustedDirs.map((dir) => ({ path: dir.path, mode: dir.mode })),
    preferences: policy.preferences,
  }
}

export function createDraftFromView(view: SettingsView): SettingsDraft {
  return {
    config: clonePolicy(view.config),
    projectPreferences: view.projectPreferences,
    globalRules: (view.globalRules ?? []).map((r) => ({ ...r })),
    projectRules: (view.projectRules ?? []).map((r) => ({ ...r })),
  }
}

export function isSameModel(a: Model | null, b: Model | null): boolean {
  if (a === null || b === null) return a === b
  return a.provider === b.provider && a.model === b.model && a.effort === b.effort
}

export function isDraftDirty(view: SettingsView | null, draft: SettingsDraft | null): boolean {
  if (!view || !draft) return false
  const base = view.config
  const next = draft.config
  if (base.scenario !== next.scenario) return true
  if (!isSameModel(base.model, next.model)) return true
  if (base.preferences !== next.preferences) return true
  if (view.projectPreferences !== draft.projectPreferences) return true
  const sameRules = (a: FileRule[], b: FileRule[]) =>
    a.length === b.length &&
    a.every(
      (r, i) =>
        r.id === b[i]?.id &&
        r.operation === b[i]?.operation &&
        r.pattern === b[i]?.pattern &&
        r.action === b[i]?.action,
    )
  if (
    !sameRules(view.globalRules ?? [], draft.globalRules) ||
    !sameRules(view.projectRules ?? [], draft.projectRules)
  )
    return true
  if (base.trustedDirs.length !== next.trustedDirs.length) return true
  for (let i = 0; i < base.trustedDirs.length; i++) {
    if (
      base.trustedDirs[i]!.path !== next.trustedDirs[i]!.path ||
      base.trustedDirs[i]!.mode !== next.trustedDirs[i]!.mode
    ) {
      return true
    }
  }
  return false
}

/**
 * Extract the uniquely identifiable active main-view session ID from DSH's
 * `useSessions` and optional `usePanelInfo` snapshots.
 * Returns `null` when:
 * - the main panel is showing a non-conversation global panel (`activePanelId !== null`),
 * - no session is retained by `mainView`, or
 * - more than one session is retained by `mainView` (ambiguous project context).
 */
export function selectActiveSessionId(
  state: SessionListStateLike | undefined | null,
  panelInfo?: PanelInfoLike | null,
): string | null {
  if (panelInfo && panelInfo.activePanelId !== null && panelInfo.activePanelId !== undefined) {
    return null
  }
  if (!state || !state.byId) return null
  const matches: string[] = []
  for (const summary of Object.values(state.byId)) {
    if (summary && typeof summary.id === 'string' && summary.id.length > 0) {
      if ((summary.retainedBy?.mainView ?? 0) > 0) {
        matches.push(summary.id)
        if (matches.length > 1) return null
      }
    }
  }
  return matches.length === 1 ? matches[0]! : null
}

export function isAbsoluteLikePath(raw: string): boolean {
  if (raw.startsWith('/')) return true
  return /^[a-zA-Z]:[\\/]/.test(raw)
}

export function isFilesystemRootPath(raw: string): boolean {
  const trimmed = raw.trim()
  if (/^\/+$/.test(trimmed)) return true
  if (/^[a-zA-Z]:[\\/]+$/.test(trimmed)) return true
  return false
}

export function normalizeInputPath(raw: string): string {
  const trimmed = raw.trim()
  if (trimmed.length > 1 && trimmed.endsWith('/') && !/^\/+$/.test(trimmed)) {
    return trimmed.replace(/\/+$/, '')
  }
  if (/^[a-zA-Z]:[\\/].+[\\/]+$/.test(trimmed)) {
    return trimmed.replace(/[\\/]+$/, '')
  }
  return trimmed
}

export type TrustedDirValidationError = 'empty' | 'relative' | 'root' | 'duplicate' | 'limit' | 'control'

export function validateNewTrustedDir(
  rawPath: string,
  existing: readonly { path: string; mode: TrustedDirMode }[],
): { ok: true; path: string } | { ok: false; error: TrustedDirValidationError } {
  const cleaned = normalizeInputPath(rawPath)
  if (!cleaned) return { ok: false, error: 'empty' }
  if (/[\p{Cc}\p{Cf}]/u.test(cleaned)) return { ok: false, error: 'control' }
  if (!isAbsoluteLikePath(cleaned)) return { ok: false, error: 'relative' }
  if (isFilesystemRootPath(cleaned)) return { ok: false, error: 'root' }
  if (existing.length >= MAX_TRUSTED_DIRS) return { ok: false, error: 'limit' }
  if (existing.some((item) => item.path === cleaned)) return { ok: false, error: 'duplicate' }
  return { ok: true, path: cleaned }
}

export function encodeModelKey(provider: string, model: string): string {
  return JSON.stringify([provider, model])
}

export function decodeModelKey(key: string): { provider: string; model: string } | null {
  if (!key) return null
  try {
    const parsed = JSON.parse(key) as unknown
    if (
      Array.isArray(parsed) &&
      parsed.length === 2 &&
      typeof parsed[0] === 'string' &&
      typeof parsed[1] === 'string'
    ) {
      return { provider: parsed[0], model: parsed[1] }
    }
  } catch {
    return null
  }
  return null
}

export function findCatalogModel(
  catalog: readonly ReviewerModelOption[],
  model: Model | null,
): ReviewerModelOption | null {
  if (!model) return null
  return catalog.find((item) => item.provider === model.provider && item.model === model.model) ?? null
}

export function applyModelSelection(
  current: Model | null,
  encodedKey: string,
  catalog: readonly ReviewerModelOption[],
): Model | null {
  const decoded = decodeModelKey(encodedKey)
  if (!decoded) return null
  const option = catalog.find((item) => item.provider === decoded.provider && item.model === decoded.model)
  const keepEffort =
    current &&
    current.provider === decoded.provider &&
    current.model === decoded.model &&
    (current.effort === '' || (option?.efforts.includes(current.effort) ?? false))
      ? current.effort
      : ''
  return {
    provider: decoded.provider,
    model: decoded.model,
    effort: keepEffort,
  }
}
