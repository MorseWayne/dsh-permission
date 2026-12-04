import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { createSettingsClient, SettingsApiError, type SettingsClient } from './api.ts'
import { AuditSection } from './components/AuditSection.tsx'
import { GrantsSection } from './components/GrantsSection.tsx'
import { PreferencesSection } from './components/PreferencesSection.tsx'
import { ReviewerSection } from './components/ReviewerSection.tsx'
import { ScenarioSelector } from './components/ScenarioSelector.tsx'
import { TrustedDirsSection } from './components/TrustedDirsSection.tsx'
import {
  formatMessage,
  readCurrentLocale,
  translateTestReason,
  type LocaleId,
  type LocaleKey,
} from './i18n.ts'
import {
  applyModelSelection,
  createDraftFromView,
  isDraftDirty,
  MAX_PREFERENCE_CHARS,
  selectActiveSessionId,
  validateNewTrustedDir,
  type SettingsDraft,
  type TrustedDirValidationError,
} from './state.ts'
import { SETTINGS_STYLES } from './styles.ts'
import type {
  AuditRecord,
  ClientLocaleServiceLike,
  ReviewerModelOption,
  Scenario,
  SettingsSectionSlotProps,
  SettingsView,
  TrustedDirMode,
} from './types.ts'

export interface SettingsSectionDeps {
  client?: SettingsClient
  localeService?: ClientLocaleServiceLike
}

const PRESET_ID = 'tiered-approval'

function mapDirErrorKey(err: TrustedDirValidationError): LocaleKey {
  switch (err) {
    case 'empty':
      return 'trustedDirs.errEmpty'
    case 'relative':
      return 'trustedDirs.errRelative'
    case 'root':
      return 'trustedDirs.errRoot'
    case 'duplicate':
      return 'trustedDirs.errDuplicate'
    case 'limit':
      return 'trustedDirs.errLimit'
    case 'control':
      return 'trustedDirs.errControl'
  }
}

function useLiveLocale(service: ClientLocaleServiceLike | undefined): LocaleId {
  const subscribe = useCallback(
    (onChange: () => void) => (service?.subscribe ? service.subscribe(onChange) : () => {}),
    [service],
  )
  const getSnapshot = useCallback(() => readCurrentLocale(service), [service])
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

export function createSettingsSectionComponent(deps: SettingsSectionDeps = {}) {
  const defaultClient = deps.client ?? createSettingsClient()

  return function TieredApprovalSettingsSection(props: SettingsSectionSlotProps) {
    const locale = useLiveLocale(deps.localeService)
    const t = useCallback(
      (key: LocaleKey, params?: Record<string, string | number>) =>
        formatMessage(locale, key, params),
      [locale],
    )

    // Read current session strictly via supported slot hooks; null when absent or ambiguous.
    // Keep each store selector pure (no closed-over variables) for SnapshotSelectorHook stability.
    const activePanelId = props.usePanelInfo
      ? props.usePanelInfo((info) => info?.activePanelId ?? null)
      : null
    const uniqueMainSessionId = props.useSessions
      ? props.useSessions((snapshot) => selectActiveSessionId(snapshot))
      : null
    const activeSessionId = activePanelId === null ? uniqueMainSessionId : null
    const isMobile = props.useMobile ? props.useMobile() : false

    const idPrefix = useId()
    const [view, setView] = useState<SettingsView | null>(null)
    const [draft, setDraft] = useState<SettingsDraft | null>(null)
    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState<string | null>(null)

    const [saving, setSaving] = useState(false)
    const [saveError, setSaveError] = useState<string | null>(null)
    const [saveSuccess, setSaveSuccess] = useState(false)
    const [conflictMessage, setConflictMessage] = useState<string | null>(null)

    const [models, setModels] = useState<ReviewerModelOption[]>([])
    const [modelsLoading, setModelsLoading] = useState(false)
    const [testing, setTesting] = useState(false)
    const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null)

    const [advancedOpen, setAdvancedOpen] = useState(false)
    const [newDirPath, setNewDirPath] = useState('')
    const [newDirMode, setNewDirMode] = useState<TrustedDirMode>('read')
    const [dirError, setDirError] = useState<string | null>(null)

    const [confirmingClearGrants, setConfirmingClearGrants] = useState(false)
    const [clearingGrants, setClearingGrants] = useState(false)
    const [grantsMessage, setGrantsMessage] = useState<string | null>(null)

    const [auditOpen, setAuditOpen] = useState(false)
    const [auditLoading, setAuditLoading] = useState(false)
    const [auditRecords, setAuditRecords] = useState<AuditRecord[]>([])
    const [auditError, setAuditError] = useState<string | null>(null)

    // Monotonic epoch binds every async response to the active session/reload cycle.
    const sessionEpochRef = useRef(0)
    const loadAbortRef = useRef<AbortController | null>(null)
    const writeAbortRef = useRef<AbortController | null>(null)
    const modelsAbortRef = useRef<AbortController | null>(null)
    const testAbortRef = useRef<AbortController | null>(null)
    const auditAbortRef = useRef<AbortController | null>(null)

    const resetTransientForContextSwitch = useCallback(() => {
      loadAbortRef.current?.abort()
      writeAbortRef.current?.abort()
      auditAbortRef.current?.abort()
      testAbortRef.current?.abort()
      setView(null)
      setDraft(null)
      setLoadError(null)
      setSaving(false)
      setSaveError(null)
      setSaveSuccess(false)
      setConflictMessage(null)
      setTesting(false)
      setTestResult(null)
      setDirError(null)
      setConfirmingClearGrants(false)
      setClearingGrants(false)
      setGrantsMessage(null)
      setAuditOpen(false)
      setAuditLoading(false)
      setAuditRecords([])
      setAuditError(null)
    }, [])

    const loadSettings = useCallback(
      async (sessionId: string | null) => {
        const epoch = ++sessionEpochRef.current
        resetTransientForContextSwitch()
        const controller = new AbortController()
        loadAbortRef.current = controller
        setLoading(true)
        try {
          const nextView = await defaultClient.load(sessionId, controller.signal)
          if (controller.signal.aborted || epoch !== sessionEpochRef.current) return
          setView(nextView)
          setDraft(createDraftFromView(nextView))
        } catch (err) {
          if (controller.signal.aborted || epoch !== sessionEpochRef.current) return
          setLoadError(err instanceof Error ? err.message : String(err))
        } finally {
          if (!controller.signal.aborted && epoch === sessionEpochRef.current) {
            setLoading(false)
          }
        }
      },
      [resetTransientForContextSwitch],
    )

    const loadModels = useCallback(async () => {
      modelsAbortRef.current?.abort()
      const controller = new AbortController()
      modelsAbortRef.current = controller
      setModelsLoading(true)
      try {
        const res = await defaultClient.models(controller.signal)
        if (controller.signal.aborted) return
        setModels(Array.isArray(res.models) ? res.models : [])
      } catch {
        if (!controller.signal.aborted) setModels([])
      } finally {
        if (!controller.signal.aborted) setModelsLoading(false)
      }
    }, [])

    useEffect(() => {
      void loadSettings(activeSessionId)
      return () => {
        sessionEpochRef.current += 1
        loadAbortRef.current?.abort()
        writeAbortRef.current?.abort()
        auditAbortRef.current?.abort()
        testAbortRef.current?.abort()
      }
    }, [activeSessionId, loadSettings])

    useEffect(() => {
      void loadModels()
      return () => {
        modelsAbortRef.current?.abort()
      }
    }, [loadModels])

    const dirty = useMemo(() => isDraftDirty(view, draft), [view, draft])
    const writeBusy = saving || clearingGrants

    const updateScenario = useCallback((scenario: Scenario) => {
      setSaveSuccess(false)
      setSaveError(null)
      setDraft((prev) => (prev ? { ...prev, config: { ...prev.config, scenario } } : prev))
    }, [])

    const handleModelChange = useCallback(
      (encoded: string) => {
        testAbortRef.current?.abort()
        setTesting(false)
        setTestResult(null)
        setSaveSuccess(false)
        setSaveError(null)
        setDraft((prev) => {
          if (!prev) return prev
          const nextModel = applyModelSelection(prev.config.model, encoded, models)
          return { ...prev, config: { ...prev.config, model: nextModel } }
        })
      },
      [models],
    )

    const handleEffortChange = useCallback((effort: string) => {
      testAbortRef.current?.abort()
      setTesting(false)
      setTestResult(null)
      setSaveSuccess(false)
      setSaveError(null)
      setDraft((prev) => {
        if (!prev || !prev.config.model) return prev
        return {
          ...prev,
          config: { ...prev.config, model: { ...prev.config.model, effort } },
        }
      })
    }, [])

    const handleTestReviewer = useCallback(async () => {
      const model = draft?.config.model
      if (!model) return
      const epoch = sessionEpochRef.current
      testAbortRef.current?.abort()
      const controller = new AbortController()
      testAbortRef.current = controller
      setTesting(true)
      setTestResult(null)
      try {
        const res = await defaultClient.test(model, controller.signal)
        if (controller.signal.aborted || epoch !== sessionEpochRef.current) return
        setTestResult({
          ok: res.ok,
          text: res.ok
            ? t('reviewer.testOk')
            : t('reviewer.testFailed', { reason: translateTestReason(locale, res.reason) }),
        })
      } catch (err) {
        if (controller.signal.aborted || epoch !== sessionEpochRef.current) return
        const msg = err instanceof Error ? err.message : String(err)
        setTestResult({
          ok: false,
          text: t('reviewer.testFailed', { reason: msg }),
        })
      } finally {
        if (!controller.signal.aborted && epoch === sessionEpochRef.current) {
          setTesting(false)
        }
      }
    }, [draft?.config.model, locale, t])

    const handleAddDir = useCallback(() => {
      if (!draft) return
      const check = validateNewTrustedDir(newDirPath, draft.config.trustedDirs)
      if (!check.ok) {
        setDirError(t(mapDirErrorKey(check.error)))
        return
      }
      setDirError(null)
      setSaveSuccess(false)
      setSaveError(null)
      setDraft((prev) =>
        prev
          ? {
              ...prev,
              config: {
                ...prev.config,
                trustedDirs: [...prev.config.trustedDirs, { path: check.path, mode: newDirMode }],
              },
            }
          : prev,
      )
      setNewDirPath('')
    }, [draft, newDirMode, newDirPath, t])

    const handleDirModeChange = useCallback((index: number, mode: TrustedDirMode) => {
      setSaveSuccess(false)
      setSaveError(null)
      setDraft((prev) => {
        if (!prev) return prev
        const nextDirs = prev.config.trustedDirs.map((item, i) =>
          i === index ? { ...item, mode } : item,
        )
        return { ...prev, config: { ...prev.config, trustedDirs: nextDirs } }
      })
    }, [])

    const handleRemoveDir = useCallback((index: number) => {
      setSaveSuccess(false)
      setSaveError(null)
      setDirError(null)
      setDraft((prev) => {
        if (!prev) return prev
        return {
          ...prev,
          config: {
            ...prev.config,
            trustedDirs: prev.config.trustedDirs.filter((_, i) => i !== index),
          },
        }
      })
    }, [])

    const handleGlobalPrefsChange = useCallback((value: string) => {
      setSaveSuccess(false)
      setSaveError(null)
      setDraft((prev) =>
        prev ? { ...prev, config: { ...prev.config, preferences: value } } : prev,
      )
    }, [])

    const handleToggleProjectOverride = useCallback(() => {
      setSaveSuccess(false)
      setSaveError(null)
      setDraft((prev) => {
        if (!prev) return prev
        return {
          ...prev,
          projectPreferences: prev.projectPreferences === null ? '' : null,
        }
      })
    }, [])

    const handleProjectPrefsChange = useCallback((value: string) => {
      setSaveSuccess(false)
      setSaveError(null)
      setDraft((prev) => (prev ? { ...prev, projectPreferences: value } : prev))
    }, [])

    const globalPrefsTooLong = (draft?.config.preferences.length ?? 0) > MAX_PREFERENCE_CHARS
    const projectPrefsTooLong =
      draft?.projectPreferences !== null &&
      (draft?.projectPreferences.length ?? 0) > MAX_PREFERENCE_CHARS

    const handleSave = useCallback(async () => {
      if (!view || !draft || writeBusy || globalPrefsTooLong || projectPrefsTooLong) return
      const epoch = sessionEpochRef.current
      writeAbortRef.current?.abort()
      const controller = new AbortController()
      writeAbortRef.current = controller
      setSaving(true)
      setSaveError(null)
      setSaveSuccess(false)
      setConflictMessage(null)
      try {
        const updated = await defaultClient.save(
          {
            sessionId: activeSessionId,
            revision: view.revision,
            projectRoot: view.projectRoot,
            config: draft.config,
            projectPreferences:
              activeSessionId !== null && view.projectRoot !== null
                ? draft.projectPreferences
                : null,
          },
          controller.signal,
        )
        if (controller.signal.aborted || epoch !== sessionEpochRef.current) return
        setView(updated)
        setDraft(createDraftFromView(updated))
        setSaveSuccess(true)
      } catch (err) {
        if (controller.signal.aborted || epoch !== sessionEpochRef.current) return
        if (err instanceof SettingsApiError && err.conflict) {
          setConflictMessage(err.message)
        } else {
          setSaveError(err instanceof Error ? err.message : String(err))
        }
      } finally {
        if (!controller.signal.aborted && epoch === sessionEpochRef.current) {
          setSaving(false)
        }
      }
    }, [activeSessionId, draft, globalPrefsTooLong, projectPrefsTooLong, view, writeBusy])

    const handleDiscard = useCallback(() => {
      if (!view || writeBusy) return
      setDraft(createDraftFromView(view))
      setSaveError(null)
      setConflictMessage(null)
      setDirError(null)
      setSaveSuccess(false)
    }, [view, writeBusy])

    const handleClearGrants = useCallback(async () => {
      if (!view || activeSessionId === null || view.projectRoot === null || writeBusy) return
      const epoch = sessionEpochRef.current
      writeAbortRef.current?.abort()
      const controller = new AbortController()
      writeAbortRef.current = controller
      setClearingGrants(true)
      setSaveError(null)
      setConflictMessage(null)
      setGrantsMessage(null)
      try {
        const updated = await defaultClient.clearGrants(
          {
            sessionId: activeSessionId,
            revision: view.revision,
            projectRoot: view.projectRoot,
          },
          controller.signal,
        )
        if (controller.signal.aborted || epoch !== sessionEpochRef.current) return
        setView(updated)
        setConfirmingClearGrants(false)
        setGrantsMessage(t('grants.cleared'))
      } catch (err) {
        if (controller.signal.aborted || epoch !== sessionEpochRef.current) return
        setConfirmingClearGrants(false)
        if (err instanceof SettingsApiError && err.conflict) {
          setConflictMessage(err.message)
        } else {
          setSaveError(err instanceof Error ? err.message : String(err))
        }
      } finally {
        if (!controller.signal.aborted && epoch === sessionEpochRef.current) {
          setClearingGrants(false)
        }
      }
    }, [activeSessionId, t, view, writeBusy])

    const fetchAudit = useCallback(async (sessionId: string | null) => {
      if (!sessionId) return
      const epoch = sessionEpochRef.current
      auditAbortRef.current?.abort()
      const controller = new AbortController()
      auditAbortRef.current = controller
      setAuditLoading(true)
      setAuditError(null)
      try {
        const res = await defaultClient.audit(sessionId, controller.signal)
        if (controller.signal.aborted || epoch !== sessionEpochRef.current) return
        setAuditRecords(Array.isArray(res.records) ? res.records : [])
      } catch (err) {
        if (controller.signal.aborted || epoch !== sessionEpochRef.current) return
        setAuditError(err instanceof Error ? err.message : String(err))
      } finally {
        if (!controller.signal.aborted && epoch === sessionEpochRef.current) {
          setAuditLoading(false)
        }
      }
    }, [])

    const handleToggleAudit = useCallback(() => {
      setAuditOpen((prev) => {
        const next = !prev
        if (next && activeSessionId) {
          void fetchAudit(activeSessionId)
        }
        return next
      })
    }, [activeSessionId, fetchAudit])

    const statusInfo = useMemo(() => {
      if (!view) return { tone: 'neutral', text: t('status.noSession') }
      if (view.currentPreset === PRESET_ID) {
        return { tone: 'active', text: t('status.active') }
      }
      if (view.currentPreset !== null) {
        return { tone: 'warn', text: t('status.inactive') }
      }
      if (view.defaultPreset === PRESET_ID) {
        return { tone: 'active', text: t('status.defaultOnly') }
      }
      return { tone: 'neutral', text: t('status.noSession') }
    }, [t, view])

    const projectContextAvailable = activeSessionId !== null && view?.projectRoot !== null

    const advancedSummary = useMemo(() => {
      if (!draft) return t('advanced.summaryDefault')
      const parts: string[] = []
      if (draft.config.trustedDirs.length > 0) {
        parts.push(t('advanced.summaryDirs', { count: draft.config.trustedDirs.length }))
      }
      if (projectContextAvailable && draft.projectPreferences !== null) {
        parts.push(t('advanced.summaryOverride'))
      } else if (draft.config.preferences.trim().length > 0) {
        parts.push(t('advanced.summaryGlobalPref'))
      }
      if (projectContextAvailable && (view?.grantCount ?? 0) > 0) {
        parts.push(t('advanced.summaryGrants', { count: view!.grantCount }))
      }
      return parts.length > 0 ? parts.join(' / ') : t('advanced.summaryDefault')
    }, [draft, projectContextAvailable, t, view])

    const advancedPanelId = `${idPrefix}-advanced-panel`

    return (
      <div
        className={isMobile ? 'dp-root dp-mobile' : 'dp-root'}
        data-testid="dsh-permission-settings"
      >
        <style>{SETTINGS_STYLES}</style>

        <header className="dp-header">
          <div className="dp-header-top">
            <h2 className="dp-title">{t('header.title')}</h2>
            <span
              className="dp-status-pill"
              data-tone={statusInfo.tone}
              data-testid="dp-status-pill"
            >
              <span className="dp-status-dot" aria-hidden={true} />
              {statusInfo.text}
            </span>
          </div>
          <p className="dp-subtitle">{t('header.subtitle')}</p>
        </header>

        {loading ? (
          <div className="dp-loading-box" role="status" aria-live="polite">
            {t('loading.text')}
          </div>
        ) : null}

        {!loading && loadError ? (
          <div className="dp-banner" data-tone="error" role="alert" data-testid="dp-load-error">
            <div className="dp-banner-body">
              <span className="dp-banner-text">
                {t('error.loadFailed', { message: loadError })}
              </span>
            </div>
            <button
              type="button"
              className="dp-btn dp-btn-sm"
              onClick={() => void loadSettings(activeSessionId)}
            >
              {t('error.retry')}
            </button>
          </div>
        ) : null}

        {!loading && !loadError && view && draft ? (
          <>
            {view.currentPreset !== PRESET_ID ? (
              <div className="dp-banner" data-tone="info" role="status">
                <div className="dp-banner-body">
                  <span className="dp-banner-text">
                    {view.currentPreset !== null
                      ? t('preset.noticeCurrent', { preset: view.currentPreset })
                      : t('preset.noticeGlobal')}
                  </span>
                </div>
              </div>
            ) : null}

            {conflictMessage ? (
              <div
                className="dp-banner"
                data-tone="warn"
                role="alert"
                data-testid="dp-conflict-banner"
              >
                <div className="dp-banner-body">
                  <span className="dp-banner-title">{t('conflict.title')}</span>
                  <span className="dp-banner-text">{conflictMessage}</span>
                  <span className="dp-banner-text">{t('conflict.body')}</span>
                </div>
                <button
                  type="button"
                  className="dp-btn dp-btn-sm"
                  disabled={writeBusy}
                  onClick={() => void loadSettings(activeSessionId)}
                >
                  {t('conflict.reload')}
                </button>
              </div>
            ) : null}

            {saveError ? (
              <div className="dp-banner" data-tone="error" role="alert">
                <div className="dp-banner-body">
                  <span className="dp-banner-text">{saveError}</span>
                </div>
              </div>
            ) : null}

            {saveSuccess && !dirty ? (
              <div
                className="dp-banner"
                data-tone="success"
                role="status"
                aria-live="polite"
              >
                <div className="dp-banner-body">
                  <span className="dp-banner-title">{t('actions.saved')}</span>
                </div>
              </div>
            ) : null}

            <fieldset className="dp-form-fieldset" disabled={writeBusy}>
              <ScenarioSelector
                idPrefix={idPrefix}
                scenario={draft.config.scenario}
                disabled={writeBusy}
                t={t}
                onSelect={updateScenario}
              />

              <ReviewerSection
                idPrefix={idPrefix}
                model={draft.config.model}
                catalog={models}
                modelsLoading={modelsLoading}
                testing={testing}
                testResult={testResult}
                disabled={writeBusy}
                t={t}
                onRefreshModels={() => void loadModels()}
                onModelChange={handleModelChange}
                onEffortChange={handleEffortChange}
                onTest={() => void handleTestReviewer()}
              />

              <section className="dp-disclosure">
                <button
                  type="button"
                  className="dp-disclosure-btn"
                  aria-expanded={advancedOpen}
                  aria-controls={advancedPanelId}
                  data-testid="dp-advanced-toggle"
                  onClick={() => setAdvancedOpen((prev) => !prev)}
                >
                  <span className="dp-disclosure-lead">
                    <span className="dp-disclosure-title">{t('advanced.toggle')}</span>
                    <span className="dp-disclosure-summary">{advancedSummary}</span>
                  </span>
                  <svg
                    className="dp-chevron"
                    width={16}
                    height={16}
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden={true}
                  >
                    <path
                      d="M4 6l4 4 4-4"
                      stroke="currentColor"
                      strokeWidth={1.6}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>

                {advancedOpen ? (
                  <div id={advancedPanelId} className="dp-disclosure-panel">
                    <div className="dp-advanced-stack">
                      <TrustedDirsSection
                        idPrefix={idPrefix}
                        dirs={draft.config.trustedDirs}
                        newPath={newDirPath}
                        newMode={newDirMode}
                        error={dirError}
                        disabled={writeBusy}
                        t={t}
                        onNewPathChange={(value) => {
                          setNewDirPath(value)
                          if (dirError) setDirError(null)
                        }}
                        onNewModeChange={setNewDirMode}
                        onAdd={handleAddDir}
                        onModeChange={handleDirModeChange}
                        onRemove={handleRemoveDir}
                      />

                      <PreferencesSection
                        idPrefix={idPrefix}
                        globalPreferences={draft.config.preferences}
                        projectRoot={projectContextAvailable ? view.projectRoot : null}
                        projectPreferences={
                          projectContextAvailable ? draft.projectPreferences : null
                        }
                        disabled={writeBusy}
                        t={t}
                        onGlobalChange={handleGlobalPrefsChange}
                        onToggleProjectOverride={handleToggleProjectOverride}
                        onProjectChange={handleProjectPrefsChange}
                      />

                      {projectContextAvailable ? (
                        <GrantsSection
                          grantCount={view.grantCount}
                          confirming={confirmingClearGrants}
                          clearing={clearingGrants}
                          disabled={writeBusy}
                          message={grantsMessage}
                          t={t}
                          onStartConfirm={() => setConfirmingClearGrants(true)}
                          onCancelConfirm={() => setConfirmingClearGrants(false)}
                          onConfirmClear={() => void handleClearGrants()}
                        />
                      ) : null}

                      {activeSessionId !== null ? (
                        <AuditSection
                          locale={locale}
                          open={auditOpen}
                          loading={auditLoading}
                          error={auditError}
                          records={auditRecords}
                          t={t}
                          onToggle={handleToggleAudit}
                          onRefresh={() => void fetchAudit(activeSessionId)}
                        />
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </section>
            </fieldset>

            {dirty || saving ? (
              <div
                className="dp-save-bar"
                role="region"
                aria-label={t('actions.unsaved')}
                data-testid="dp-save-bar"
              >
                <span className="dp-save-status">{t('actions.unsaved')}</span>
                <div className="dp-btn-group">
                  <button
                    type="button"
                    className="dp-btn"
                    disabled={writeBusy}
                    onClick={handleDiscard}
                  >
                    {t('actions.discard')}
                  </button>
                  <button
                    type="button"
                    className="dp-btn dp-btn-primary"
                    disabled={writeBusy || globalPrefsTooLong || projectPrefsTooLong}
                    onClick={() => void handleSave()}
                  >
                    {saving ? t('actions.saving') : t('actions.save')}
                  </button>
                </div>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    )
  }
}
