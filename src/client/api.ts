import type {
  AuditResponse,
  Model,
  ModelsResponse,
  SettingsRequest,
  SettingsView,
  TestModelResponse,
  RulePreview,
  SettingsPreviewRequest,
  SettingsSaveRequest,
} from './types.ts'

/** Document-relative same-origin settings endpoint owned by the Host plugin. */
export const SETTINGS_ENDPOINT = 'api/dsh-permission/settings'

export const SETTINGS_REQUEST_HEADERS: Readonly<Record<string, string>> = {
  'content-type': 'application/json',
  'x-dsh-permission': '1',
}

export type FetchLike = typeof fetch

export class SettingsApiError extends Error {
  readonly status: number
  readonly conflict: boolean
  readonly rateLimited: boolean

  constructor(message: string, status: number) {
    super(message)
    this.name = 'SettingsApiError'
    this.status = status
    this.conflict = status === 409
    this.rateLimited = status === 429
  }
}

export interface SettingsClient {
  load(sessionId: string | null, signal?: AbortSignal): Promise<SettingsView>
  save(params: Omit<SettingsSaveRequest, 'op'>, signal?: AbortSignal): Promise<SettingsView>
  preview(params: Omit<SettingsPreviewRequest, 'op'>, signal?: AbortSignal): Promise<RulePreview>
  clearGrants(
    params: {
      sessionId: string | null
      revision: number
      projectRoot: string | null
    },
    signal?: AbortSignal,
  ): Promise<SettingsView>
  models(signal?: AbortSignal): Promise<ModelsResponse>
  test(model: Model, signal?: AbortSignal): Promise<TestModelResponse>
  audit(sessionId: string | null, signal?: AbortSignal): Promise<AuditResponse>
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function extractErrorMessage(payload: unknown, status: number): string {
  if (isPlainObject(payload) && typeof payload.error === 'string' && payload.error.trim().length > 0) {
    return payload.error
  }
  return `HTTP ${status}`
}

async function postSettings<T>(
  fetchImpl: FetchLike,
  body: SettingsRequest,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetchImpl(SETTINGS_ENDPOINT, {
    method: 'POST',
    credentials: 'same-origin',
    redirect: 'error',
    headers: { ...SETTINGS_REQUEST_HEADERS },
    body: JSON.stringify(body),
    signal,
  })

  let payload: unknown = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (!response.ok) {
    throw new SettingsApiError(extractErrorMessage(payload, response.status), response.status)
  }

  if (!isPlainObject(payload)) {
    throw new SettingsApiError('Invalid response payload.', response.status)
  }

  return payload as T
}

const defaultFetch: FetchLike = (input, init) => globalThis.fetch(input, init)

export function createSettingsClient(fetchImpl: FetchLike = defaultFetch): SettingsClient {
  return {
    load(sessionId, signal) {
      return postSettings<SettingsView>(fetchImpl, { op: 'load', sessionId }, signal)
    },
    save(
      { sessionId, revision, projectRoot, config, projectPreferences, globalRules, projectRules },
      signal,
    ) {
      return postSettings<SettingsView>(
        fetchImpl,
        {
          op: 'save',
          sessionId,
          revision,
          projectRoot,
          config: {
            scenario: config.scenario,
            model: config.model
              ? {
                  provider: config.model.provider,
                  model: config.model.model,
                  effort: config.model.effort,
                }
              : null,
            trustedDirs: config.trustedDirs.map((dir) => ({
              path: dir.path,
              mode: dir.mode,
            })),
            preferences: config.preferences,
          },
          projectPreferences,
          ...(globalRules !== undefined ? { globalRules } : {}),
          ...(projectRules !== undefined ? { projectRules } : {}),
        },
        signal,
      )
    },
    preview(
      { sessionId, revision, projectRoot, config, globalRules, projectRules, operation, path },
      signal,
    ) {
      return postSettings<RulePreview>(
        fetchImpl,
        {
          op: 'preview',
          sessionId,
          revision,
          projectRoot,
          config,
          globalRules,
          projectRules,
          operation,
          path,
        },
        signal,
      )
    },
    clearGrants({ sessionId, revision, projectRoot }, signal) {
      return postSettings<SettingsView>(
        fetchImpl,
        { op: 'clearGrants', sessionId, revision, projectRoot },
        signal,
      )
    },
    models(signal) {
      return postSettings<ModelsResponse>(fetchImpl, { op: 'models' }, signal)
    },
    test(model, signal) {
      return postSettings<TestModelResponse>(
        fetchImpl,
        {
          op: 'test',
          model: {
            provider: model.provider,
            model: model.model,
            effort: model.effort,
          },
        },
        signal,
      )
    },
    audit(sessionId, signal) {
      return postSettings<AuditResponse>(fetchImpl, { op: 'audit', sessionId }, signal)
    },
  }
}
