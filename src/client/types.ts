import type { Model, Policy, Scenario } from '../shared/config.ts'
import type { FileRule, RuleSets } from '../shared/rules.ts'

export type { Model, Policy, Scenario }
export type { RulePreview } from '../shared/rules.ts'

export type TrustedDir = Policy['trustedDirs'][number]
export type TrustedDirMode = TrustedDir['mode']

export interface SettingsView extends RuleSets {
  revision: number
  config: Policy
  projectRoot: string | null
  projectPreferences: string | null
  grantCount: number
  currentPreset: string | null
  defaultPreset: string
}

export interface ReviewerModelOption {
  provider: string
  model: string
  efforts: string[]
}

export interface ModelsResponse {
  models: ReviewerModelOption[]
}

export interface TestModelResponse {
  ok: boolean
  reason: string
}

export interface AuditRecord {
  tool: string
  code: string
  decision: string
  source: string
  at: number
}

export interface AuditResponse {
  records: AuditRecord[]
}

export interface SettingsLoadRequest {
  op: 'load'
  sessionId: string | null
}

export interface SettingsSaveRequest extends Partial<RuleSets> {
  op: 'save'
  sessionId: string | null
  revision: number
  projectRoot: string | null
  config: Policy
  projectPreferences: string | null
}

export interface SettingsClearGrantsRequest {
  op: 'clearGrants'
  sessionId: string | null
  revision: number
  projectRoot: string | null
}

export interface SettingsModelsRequest {
  op: 'models'
}

export interface SettingsTestRequest {
  op: 'test'
  model: Model
}

export interface SettingsAuditRequest {
  op: 'audit'
  sessionId: string | null
}

export interface SettingsPreviewRequest extends RuleSets {
  op: 'preview'
  sessionId: string | null
  projectRoot: string | null
  revision: number
  config: Policy
  operation: FileRule['operation']
  path: string
}

export type SettingsRequest =
  | SettingsLoadRequest
  | SettingsSaveRequest
  | SettingsClearGrantsRequest
  | SettingsModelsRequest
  | SettingsTestRequest
  | SettingsAuditRequest
  | SettingsPreviewRequest

export interface SessionSummaryLike {
  id: string
  title?: string
  displayTitle?: string
  retainedBy?: {
    mainView?: number
    [key: string]: number | undefined
  }
}

export interface SessionListStateLike {
  ids?: readonly string[]
  byId?: Readonly<Record<string, SessionSummaryLike | undefined>>
}

export interface PanelInfoLike {
  readonly activePanelId?: string | null
}

export type SnapshotSelectorHookLike<S> = <T = S>(selector?: (snapshot: S) => T) => T

export interface SettingsSectionSlotProps {
  close?: () => void
  useSessions?: SnapshotSelectorHookLike<SessionListStateLike>
  usePanelInfo?: SnapshotSelectorHookLike<PanelInfoLike>
  useMobile?: () => boolean
  useTheme?: SnapshotSelectorHookLike<{ id?: string; mode?: string }>
}

export interface SettingsSectionIconSlotProps {
  size: number
  active: boolean
}

export interface LocaleSnapshotLike {
  active?: string
  id?: string
  locale?: string
}

export interface ClientLocaleServiceLike {
  getLocale?: () => LocaleSnapshotLike | string
  getSnapshot?: () => LocaleSnapshotLike | string
  subscribe?: (listener: () => void) => () => void
  register?: {
    (ns: string, dicts: Record<string, Record<string, string>>): () => void
    (ns: string, locale: string, dict: Record<string, string>): () => void
  }
  bind?: (ns: string) => (key: string, params?: Record<string, string | number>) => string
}

export interface ClientSlotsServiceLike {
  inject: (key: string, callback: () => () => void) => () => void
  register: (
    options: {
      name: string
      id: string
      order?: number
      label?: string | (() => string)
      locale?: string
    },
    component: unknown,
  ) => () => void
}

export interface ClientPluginContextLike {
  slots: ClientSlotsServiceLike
  locale?: ClientLocaleServiceLike
  get?: (name: string) => unknown
  effect?: (callback: () => void | (() => void), label?: string) => () => void
}
