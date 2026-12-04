import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from 'react'
import type { FileRule } from '../shared/rules.ts'
import { createSettingsClient, SettingsApiError, type SettingsClient } from './api.ts'
import { AuditSection } from './components/AuditSection.tsx'
import { GrantsSection } from './components/GrantsSection.tsx'
import { AlertIcon, CheckIcon, InfoIcon } from './components/Icons.tsx'
import { PolicySummary } from './components/PolicySummary.tsx'
import { PreferencesSection } from './components/PreferencesSection.tsx'
import { ReviewerSection } from './components/ReviewerSection.tsx'
import { RuleEditor } from './components/RuleEditor.tsx'
import { ScenarioSelector } from './components/ScenarioSelector.tsx'
import { TrustedDirsSection } from './components/TrustedDirsSection.tsx'
import {
  formatMessage,
  readCurrentLocale,
  translateTestReason,
  type LocaleId,
  type LocaleKey,
} from './i18n.ts'
import { RULE_EDITOR_STYLES } from './rule-editor-styles.ts'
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
  RulePreview,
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

type SettingsTab = 'simple' | 'advanced'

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
    const [activeTab, setActiveTab] = useState<SettingsTab>('simple')
    const [view, setView] = useState<SettingsView | null>(null)
    const [draft, setDraft] = useState<SettingsDraft | null>(null)
    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState<string | null>(null)

    const [saving, setSaving] = useState(false)
    const [saveError, setSaveError] = useState<string | null>(null)
    const [saveSuccess, setSaveSuccess] = useState(false)
    const [conflictMessage, setConflictMessage] = useState<string | null>(null)
    const [confirmingConflictReload, setConfirmingConflictReload] = useState(false)
    const [reloadingConflict, setReloadingConflict] = useState(false)
    const [conflictReloadError, setConflictReloadError] = useState<string | null>(null)
    const [ruleFormOpen, setRuleFormOpen] = useState(false)
    const [ruleEditorKey, setRuleEditorKey] = useState(0)

    const [models, setModels] = useState<ReviewerModelOption[]>([])
    const [modelsLoading, setModelsLoading] = useState(false)
    const [testing, setTesting] = useState(false)
    const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null)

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

    const simpleTabRef = useRef<HTMLButtonElement | null>(null)
    const advancedTabRef = useRef<HTMLButtonElement | null>(null)
    const rulesSectionRef = useRef<HTMLElement | null>(null)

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
      setConfirmingConflictReload(false)
      setReloadingConflict(false)
      setConflictReloadError(null)
      setRuleFormOpen(false)
      setRuleEditorKey((k) => k + 1)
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
    const writeBusy = saving || clearingGrants || reloadingConflict
    const projectContextAvailable = activeSessionId !== null && view?.projectRoot !== null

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

    const handleRulesChange = useCallback((scope: 'global' | 'project', rules: FileRule[]) => {
      setSaveSuccess(false)
      setSaveError(null)
      setDraft((prev) => {
        if (!prev) return prev
        return scope === 'project'
          ? { ...prev, projectRules: rules }
          : { ...prev, globalRules: rules }
      })
    }, [])

    const handlePreviewRule = useCallback(
      async (
        operation: 'read' | 'write',
        path: string,
        signal: AbortSignal,
      ): Promise<RulePreview> => {
        if (!view || !draft) {
          throw new Error('Settings not loaded.')
        }
        const epoch = sessionEpochRef.current
        try {
          return await defaultClient.preview(
            {
              sessionId: activeSessionId,
              projectRoot: view.projectRoot,
              revision: view.revision,
              config: draft.config,
              globalRules: draft.globalRules,
              projectRules: projectContextAvailable ? draft.projectRules : [],
              operation,
              path,
            },
            signal,
          )
        } catch (err) {
          if (
            !signal.aborted &&
            epoch === sessionEpochRef.current &&
            err instanceof SettingsApiError &&
            err.conflict
          ) {
            setConflictMessage(err.message)
            setConfirmingConflictReload(false)
            setConflictReloadError(null)
          }
          throw err
        }
      },
      [activeSessionId, draft, projectContextAvailable, view],
    )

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

    const saveBlockedByConflict = Boolean(conflictMessage)
    const saveBlockedByRuleForm = ruleFormOpen
    const saveDisabled =
      writeBusy ||
      saveBlockedByConflict ||
      saveBlockedByRuleForm ||
      globalPrefsTooLong ||
      projectPrefsTooLong

    const handleSave = useCallback(async () => {
      if (
        !view ||
        !draft ||
        writeBusy ||
        saveBlockedByConflict ||
        saveBlockedByRuleForm ||
        globalPrefsTooLong ||
        projectPrefsTooLong
      ) {
        return
      }
      const epoch = sessionEpochRef.current
      writeAbortRef.current?.abort()
      const controller = new AbortController()
      writeAbortRef.current = controller
      setSaving(true)
      setSaveError(null)
      setSaveSuccess(false)
      setConflictReloadError(null)
      try {
        const updated = await defaultClient.save(
          {
            sessionId: activeSessionId,
            revision: view.revision,
            projectRoot: view.projectRoot,
            config: draft.config,
            projectPreferences: projectContextAvailable ? draft.projectPreferences : null,
            globalRules: draft.globalRules,
            projectRules: projectContextAvailable ? draft.projectRules : [],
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
          setConfirmingConflictReload(false)
          setConflictReloadError(null)
        } else {
          setSaveError(err instanceof Error ? err.message : String(err))
        }
      } finally {
        if (!controller.signal.aborted && epoch === sessionEpochRef.current) {
          setSaving(false)
        }
      }
    }, [
      activeSessionId,
      draft,
      globalPrefsTooLong,
      projectContextAvailable,
      projectPrefsTooLong,
      saveBlockedByConflict,
      saveBlockedByRuleForm,
      view,
      writeBusy,
    ])

    const handleDiscard = useCallback(() => {
      if (!view || writeBusy) return
      // Discard resets the draft back to the loaded view; it intentionally does NOT clear
      // a 409 conflict banner because `view` is still stale until an explicit reload succeeds.
      setDraft(createDraftFromView(view))
      setSaveError(null)
      setDirError(null)
      setSaveSuccess(false)
      setRuleFormOpen(false)
      setRuleEditorKey((k) => k + 1)
    }, [view, writeBusy])

    const handleReloadAfterConflict = useCallback(async () => {
      if (writeBusy) return
      const epoch = sessionEpochRef.current
      loadAbortRef.current?.abort()
      writeAbortRef.current?.abort()
      const controller = new AbortController()
      loadAbortRef.current = controller
      setReloadingConflict(true)
      setConflictReloadError(null)
      try {
        // Fetch fresh settings WITHOUT discarding current draft until the reload succeeds.
        const nextView = await defaultClient.load(activeSessionId, controller.signal)
        if (controller.signal.aborted || epoch !== sessionEpochRef.current) return
        setView(nextView)
        setDraft(createDraftFromView(nextView))
        setConflictMessage(null)
        setConfirmingConflictReload(false)
        setConflictReloadError(null)
        setSaveError(null)
        setSaveSuccess(false)
        setDirError(null)
        setConfirmingClearGrants(false)
        setGrantsMessage(null)
        setRuleFormOpen(false)
        setRuleEditorKey((k) => k + 1)
      } catch (err) {
        if (controller.signal.aborted || epoch !== sessionEpochRef.current) return
        const msg = err instanceof Error ? err.message : String(err)
        setConflictReloadError(t('conflict.reloadFailed', { message: msg }))
      } finally {
        if (!controller.signal.aborted && epoch === sessionEpochRef.current) {
          setReloadingConflict(false)
        }
      }
    }, [activeSessionId, t, writeBusy])

    const handleClearGrants = useCallback(async () => {
      if (
        !view ||
        activeSessionId === null ||
        view.projectRoot === null ||
        writeBusy ||
        saveBlockedByConflict
      ) {
        return
      }
      const epoch = sessionEpochRef.current
      writeAbortRef.current?.abort()
      const controller = new AbortController()
      writeAbortRef.current = controller
      setClearingGrants(true)
      setSaveError(null)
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
          setConfirmingConflictReload(false)
          setConflictReloadError(null)
        } else {
          setSaveError(err instanceof Error ? err.message : String(err))
        }
      } finally {
        if (!controller.signal.aborted && epoch === sessionEpochRef.current) {
          setClearingGrants(false)
        }
      }
    }, [activeSessionId, saveBlockedByConflict, t, view, writeBusy])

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

    const handleOpenRulesFromSimple = useCallback(() => {
      setActiveTab('advanced')
      queueMicrotask(() => {
        rulesSectionRef.current?.focus({ preventScroll: false })
      })
    }, [])

    const handleTabKeyDown = useCallback((event: KeyboardEvent<HTMLButtonElement>) => {
      let next: SettingsTab | null = null
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        next = activeTab === 'simple' ? 'advanced' : 'simple'
      } else if (event.key === 'Home') {
        next = 'simple'
      } else if (event.key === 'End') {
        next = 'advanced'
      }
      if (next) {
        event.preventDefault()
        setActiveTab(next)
        if (next === 'simple') {
          simpleTabRef.current?.focus()
        } else {
          advancedTabRef.current?.focus()
        }
      }
    }, [activeTab])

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

    const ownerRuleCount = useMemo(() => {
      if (!draft) return 0
      return draft.globalRules.length + (projectContextAvailable ? draft.projectRules.length : 0)
    }, [draft, projectContextAvailable])

    const advancedBadgeCount = useMemo(() => {
      if (!draft) return 0
      return ownerRuleCount + draft.config.trustedDirs.length
    }, [draft, ownerRuleCount])

    const draftKey = useMemo(() => {
      if (!view || !draft) return 'empty'
      return JSON.stringify([
        activeSessionId,
        view.revision,
        view.projectRoot,
        draft.config.scenario,
        draft.config.model,
        draft.config.trustedDirs,
        draft.globalRules,
        projectContextAvailable ? draft.projectRules : [],
      ])
    }, [activeSessionId, draft, projectContextAvailable, view])

    const simpleTabId = `${idPrefix}-tab-simple`
    const advancedTabId = `${idPrefix}-tab-advanced`
    const simplePanelId = `${idPrefix}-panel-simple`
    const advancedPanelId = `${idPrefix}-panel-advanced`

    return (
      <div
        className={isMobile ? 'dp-root dp-mobile' : 'dp-root'}
        data-testid="dsh-permission-settings"
      >
        <style>{`${SETTINGS_STYLES}\n${RULE_EDITOR_STYLES}`}</style>

        <header className="dp-header">
          <div className="dp-header-bar">
            <div className="dp-header-identity">
              <h2 className="dp-title">{t('header.title')}</h2>
              <span
                className="dp-status-inline"
                data-tone={statusInfo.tone}
                data-testid="dp-status-inline"
              >
                <span className="dp-status-dot" aria-hidden={true} />
                {statusInfo.text}
              </span>
            </div>

            {!loading && !loadError && view && draft ? (
              <div
                className="dp-tabs"
                role="tablist"
                aria-label={t('tabs.label')}
                data-testid="dp-view-tabs"
              >
                <button
                  ref={simpleTabRef}
                  id={simpleTabId}
                  type="button"
                  role="tab"
                  className="dp-tab"
                  aria-selected={activeTab === 'simple'}
                  aria-controls={simplePanelId}
                  tabIndex={activeTab === 'simple' ? 0 : -1}
                  data-testid="dp-tab-simple"
                  onClick={() => setActiveTab('simple')}
                  onKeyDown={handleTabKeyDown}
                >
                  {t('tabs.simple')}
                </button>
                <button
                  ref={advancedTabRef}
                  id={advancedTabId}
                  type="button"
                  role="tab"
                  className="dp-tab"
                  aria-selected={activeTab === 'advanced'}
                  aria-controls={advancedPanelId}
                  tabIndex={activeTab === 'advanced' ? 0 : -1}
                  data-testid="dp-tab-advanced"
                  onClick={() => setActiveTab('advanced')}
                  onKeyDown={handleTabKeyDown}
                >
                  <span>{t('tabs.advanced')}</span>
                  {advancedBadgeCount > 0 ? (
                    <span className="dp-tab-count" data-testid="dp-tab-advanced-count">
                      {advancedBadgeCount}
                    </span>
                  ) : null}
                </button>
              </div>
            ) : null}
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
            <div className="dp-banner-lead">
              <AlertIcon size={14} className="dp-banner-icon" />
              <div className="dp-banner-body">
                <span className="dp-banner-text">
                  {t('error.loadFailed', { message: loadError })}
                </span>
              </div>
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
                <div className="dp-banner-lead">
                  <InfoIcon size={14} className="dp-banner-icon" />
                  <div className="dp-banner-body">
                    <span className="dp-banner-text">
                      {view.currentPreset !== null
                        ? t('preset.noticeCurrent', { preset: view.currentPreset })
                        : t('preset.noticeGlobal')}
                    </span>
                  </div>
                </div>
              </div>
            ) : null}

            {conflictMessage ? (
              <div
                className="dp-banner dp-conflict-banner"
                data-tone="warn"
                role="alert"
                data-testid="dp-conflict-banner"
              >
                <div className="dp-conflict-main">
                  <div className="dp-banner-lead">
                    <AlertIcon size={14} className="dp-banner-icon" />
                    <div className="dp-banner-body">
                      <span className="dp-banner-title">{t('conflict.title')}</span>
                      <span className="dp-banner-text">{conflictMessage}</span>
                      <span className="dp-banner-text">{t('conflict.body')}</span>
                    </div>
                  </div>
                  {!confirmingConflictReload ? (
                    <button
                      type="button"
                      className="dp-btn dp-btn-sm"
                      disabled={writeBusy}
                      data-testid="dp-conflict-reload-trigger"
                      onClick={() => {
                        if (dirty || ruleFormOpen) {
                          setConfirmingConflictReload(true)
                          setConflictReloadError(null)
                        } else {
                          void handleReloadAfterConflict()
                        }
                      }}
                    >
                      {reloadingConflict ? t('conflict.reloading') : t('conflict.reload')}
                    </button>
                  ) : null}
                </div>

                {confirmingConflictReload ? (
                  <div
                    className="dp-conflict-confirm"
                    data-testid="dp-conflict-confirm-strip"
                  >
                    <span className="dp-conflict-confirm-text">
                      {t('conflict.confirmPrompt')}
                    </span>
                    <div className="dp-btn-group">
                      <button
                        type="button"
                        className="dp-btn dp-btn-sm"
                        disabled={writeBusy}
                        onClick={() => {
                          setConfirmingConflictReload(false)
                          setConflictReloadError(null)
                        }}
                      >
                        {t('conflict.confirmCancel')}
                      </button>
                      <button
                        type="button"
                        className="dp-btn dp-btn-sm dp-btn-danger"
                        disabled={writeBusy}
                        data-testid="dp-conflict-confirm-reload"
                        onClick={() => void handleReloadAfterConflict()}
                      >
                        {reloadingConflict ? t('conflict.reloading') : t('conflict.confirmYes')}
                      </button>
                    </div>
                  </div>
                ) : null}

                {conflictReloadError ? (
                  <p className="dp-field-error" role="alert" data-testid="dp-conflict-reload-error">
                    {conflictReloadError}
                  </p>
                ) : null}
              </div>
            ) : null}

            {saveError ? (
              <div className="dp-banner" data-tone="error" role="alert">
                <div className="dp-banner-lead">
                  <AlertIcon size={14} className="dp-banner-icon" />
                  <div className="dp-banner-body">
                    <span className="dp-banner-text">{saveError}</span>
                  </div>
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
                <div className="dp-banner-lead">
                  <CheckIcon size={14} className="dp-banner-icon" />
                  <div className="dp-banner-body">
                    <span className="dp-banner-title">{t('actions.saved')}</span>
                  </div>
                </div>
              </div>
            ) : null}

            <fieldset className="dp-form-fieldset" disabled={writeBusy}>
              <div
                id={simplePanelId}
                role="tabpanel"
                aria-labelledby={simpleTabId}
                hidden={activeTab !== 'simple'}
                className="dp-tabpanel"
                data-testid="dp-panel-simple"
              >
                <ScenarioSelector
                  idPrefix={idPrefix}
                  scenario={draft.config.scenario}
                  disabled={writeBusy}
                  t={t}
                  onSelect={updateScenario}
                />

                <PolicySummary
                  idPrefix={idPrefix}
                  scenario={draft.config.scenario}
                  hasReviewerModel={draft.config.model !== null}
                  globalRuleCount={draft.globalRules.length}
                  projectRuleCount={projectContextAvailable ? draft.projectRules.length : 0}
                  projectContextAvailable={projectContextAvailable}
                  t={t}
                  onOpenRules={handleOpenRulesFromSimple}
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
              </div>

              <div
                id={advancedPanelId}
                role="tabpanel"
                aria-labelledby={advancedTabId}
                hidden={activeTab !== 'advanced'}
                className="dp-tabpanel"
                data-testid="dp-panel-advanced"
              >
                <section
                  ref={rulesSectionRef}
                  tabIndex={-1}
                  className="dp-section"
                  data-testid="dp-rules-section"
                >
                  <p className="dp-note" data-testid="dp-rules-scope-note">
                    {t('rules.scopeNote')}
                  </p>
                  <RuleEditor
                    key={ruleEditorKey}
                    locale={locale}
                    globalRules={draft.globalRules}
                    projectRules={projectContextAvailable ? draft.projectRules : []}
                    projectRoot={projectContextAvailable ? view.projectRoot : null}
                    disabled={writeBusy}
                    onChange={handleRulesChange}
                    onPreview={handlePreviewRule}
                    draftKey={draftKey}
                    onEditingChange={setRuleFormOpen}
                  />
                </section>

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
                    disabled={writeBusy || saveBlockedByConflict}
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
            </fieldset>

            {dirty || saving ? (
              <div
                className="dp-save-bar"
                role="region"
                aria-label={t('actions.unsaved')}
                data-testid="dp-save-bar"
              >
                <div className="dp-save-copy">
                  <span className="dp-save-status">{t('actions.unsaved')}</span>
                  {saveBlockedByConflict ? (
                    <span className="dp-save-hint" data-testid="dp-save-blocked-conflict">
                      {t('actions.unsavedBlockedConflict')}
                    </span>
                  ) : saveBlockedByRuleForm ? (
                    <span className="dp-save-hint" data-testid="dp-save-blocked-rule-form">
                      {t('actions.unsavedBlockedRuleForm')}
                    </span>
                  ) : null}
                </div>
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
                    disabled={saveDisabled}
                    data-testid="dp-save-btn"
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
