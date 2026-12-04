import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { MAX_FILE_RULES, type FileRule } from '../../shared/rules.ts'
import type { RulePreview } from '../types.ts'
import { copyText, type RuleEditorLocale } from '../rule-editor-copy.ts'
import { RuleForm } from './rule-editor/RuleForm.tsx'
import { RulePreviewPanel } from './rule-editor/RulePreviewPanel.tsx'
import { RuleRow } from './rule-editor/RuleRow.tsx'
import {
  addFileRule,
  computeRulesSignature,
  createPreviewCoordinator,
  deleteFileRule,
  moveFileRule,
  updateFileRule,
  validatePreviewPath,
  type RuleScope,
} from './rule-editor/logic.ts'

export interface RuleEditorProps {
  locale: RuleEditorLocale
  globalRules: FileRule[]
  projectRules: FileRule[]
  projectRoot: string | null
  disabled: boolean
  onChange: (scope: 'global' | 'project', rules: FileRule[]) => void
  onPreview: (operation: 'read' | 'write', path: string, signal: AbortSignal) => Promise<RulePreview>
  draftKey: string
  onEditingChange?: (active: boolean) => void
}

type FormMode = { kind: 'add' } | { kind: 'edit'; rule: FileRule } | null

export function RuleEditor({
  locale,
  globalRules,
  projectRules,
  projectRoot,
  disabled,
  onChange,
  onPreview,
  draftKey,
  onEditingChange,
}: RuleEditorProps) {
  const idPrefix = useId()
  const [scope, setScope] = useState<RuleScope>(() => (projectRoot ? 'project' : 'global'))
  const [formMode, setFormMode] = useState<FormMode>(null)
  const [previewOp, setPreviewOp] = useState<FileRule['operation']>('write')
  const [previewPath, setPreviewPath] = useState('')
  const [previewRunning, setPreviewRunning] = useState(false)
  const [previewResult, setPreviewResult] = useState<RulePreview | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)

  const coordinatorRef = useRef(createPreviewCoordinator())
  const prevProjectRootRef = useRef(projectRoot)
  const projectTabRef = useRef<HTMLButtonElement | null>(null)
  const globalTabRef = useRef<HTMLButtonElement | null>(null)
  const onEditingChangeRef = useRef(onEditingChange)
  const lastReportedEditingRef = useRef(false)
  const rulesSignature = useMemo(
    () => computeRulesSignature(globalRules, projectRules),
    [globalRules, projectRules],
  )
  const isFormOpen = formMode !== null

  useEffect(() => {
    onEditingChangeRef.current = onEditingChange
  }, [onEditingChange])

  // Notify parent when a local rule form opens/closes, and reliably clear on unmount.
  useEffect(() => {
    if (lastReportedEditingRef.current !== isFormOpen) {
      lastReportedEditingRef.current = isFormOpen
      onEditingChangeRef.current?.(isFormOpen)
    }
  }, [isFormOpen])

  useEffect(() => {
    return () => {
      if (lastReportedEditingRef.current) {
        lastReportedEditingRef.current = false
        onEditingChangeRef.current?.(false)
      }
    }
  }, [])

  // Keep form & default scope sensible when the active project context changes,
  // without yanking the user off the global tab on ordinary rule edits.
  useEffect(() => {
    if (prevProjectRootRef.current !== projectRoot) {
      const hadProject = prevProjectRootRef.current !== null
      prevProjectRootRef.current = projectRoot
      setFormMode(null)
      if (projectRoot === null) {
        setScope('global')
      } else if (!hadProject) {
        setScope('project')
      }
    }
  }, [projectRoot])

  // Close an edit form if its target rule disappears (e.g. reload or external reset).
  useEffect(() => {
    if (formMode?.kind !== 'edit') return
    const list = scope === 'project' ? projectRules : globalRules
    if (!list.some((r) => r.id === formMode.rule.id)) {
      setFormMode(null)
    }
  }, [formMode, scope, projectRules, globalRules])

  // Immediately abort and invalidate preview whenever rules, scope, session,
  // projectRoot, open form state, operation, or path change so stale results never linger.
  useEffect(() => {
    coordinatorRef.current.invalidate()
    setPreviewRunning(false)
    setPreviewResult(null)
    setPreviewError(null)
  }, [draftKey, projectRoot, scope, rulesSignature, isFormOpen, previewOp, previewPath])

  // Abort any in-flight preview on unmount.
  useEffect(() => {
    const coordinator = coordinatorRef.current
    return () => {
      coordinator.invalidate()
    }
  }, [])

  const scopeLocked = scope === 'project' && projectRoot === null
  const activeRules = scope === 'project' ? projectRules : globalRules
  const atLimit = activeRules.length >= MAX_FILE_RULES
  const editDisabled = disabled || scopeLocked
  const rowDisabled = editDisabled || isFormOpen

  const handleSelectScope = (nextScope: RuleScope) => {
    if (isFormOpen || nextScope === scope) return
    setScope(nextScope)
  }

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (isFormOpen) return
    let targetScope: RuleScope | null = null
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      targetScope = scope === 'project' ? 'global' : 'project'
    } else if (e.key === 'Home') {
      targetScope = 'project'
    } else if (e.key === 'End') {
      targetScope = 'global'
    }
    if (targetScope) {
      e.preventDefault()
      handleSelectScope(targetScope)
      if (targetScope === 'project') {
        projectTabRef.current?.focus()
      } else {
        globalTabRef.current?.focus()
      }
    }
  }

  const handleFormSubmit = (value: Pick<FileRule, 'operation' | 'pattern' | 'action'>) => {
    if (editDisabled) return
    if (formMode?.kind === 'edit') {
      onChange(scope, updateFileRule(activeRules, formMode.rule.id, value))
    } else {
      onChange(scope, addFileRule(activeRules, value))
    }
    setFormMode(null)
  }

  const handleMove = (index: number, direction: -1 | 1) => {
    if (rowDisabled) return
    onChange(scope, moveFileRule(activeRules, index, direction))
  }

  const handleDelete = (id: string) => {
    if (rowDisabled) return
    onChange(scope, deleteFileRule(activeRules, id))
  }

  const handleRunPreview = async () => {
    if (disabled || isFormOpen || projectRoot === null) return
    const check = validatePreviewPath(previewPath)
    if (check.error || !check.path) {
      coordinatorRef.current.invalidate()
      setPreviewRunning(false)
      setPreviewResult(null)
      setPreviewError(
        copyText(locale, check.error === 'empty' ? 'preview.errEmpty' : 'preview.errInvalid'),
      )
      return
    }

    const { seq, signal } = coordinatorRef.current.begin()
    setPreviewRunning(true)
    setPreviewResult(null)
    setPreviewError(null)

    try {
      const response = await onPreview(previewOp, check.path, signal)
      if (!coordinatorRef.current.isCurrent(seq, signal)) return
      setPreviewResult(response)
      setPreviewRunning(false)
    } catch (err) {
      if (!coordinatorRef.current.isCurrent(seq, signal)) return
      const message = err instanceof Error && err.message ? err.message : String(err)
      setPreviewError(copyText(locale, 'preview.errFailed', { message }))
      setPreviewRunning(false)
    }
  }

  const projectTabId = `${idPrefix}-tab-project`
  const globalTabId = `${idPrefix}-tab-global`
  const panelId = `${idPrefix}-tabpanel`
  const matchedIdInScope =
    previewResult?.matchedRule && previewResult.matchedRule.scope === scope
      ? previewResult.matchedRule.id
      : null

  return (
    <div className="dp-re-root">
      <div className="dp-re-header">
        <h4 className="dp-re-title">{copyText(locale, 'header.title')}</h4>
        <p className="dp-re-priority">{copyText(locale, 'header.priority')}</p>
      </div>

      <div className="dp-re-toolbar">
        <div
          className="dp-re-tabs"
          role="tablist"
          aria-label={copyText(locale, 'scope.tablistLabel')}
        >
          <button
            ref={projectTabRef}
            id={projectTabId}
            type="button"
            role="tab"
            className="dp-re-tab"
            disabled={isFormOpen}
            aria-selected={scope === 'project'}
            aria-controls={panelId}
            tabIndex={scope === 'project' ? 0 : -1}
            onClick={() => handleSelectScope('project')}
            onKeyDown={handleTabKeyDown}
          >
            <span>{copyText(locale, 'scope.project')}</span>
            <span className="dp-re-tab-count">{projectRules.length}</span>
          </button>
          <button
            ref={globalTabRef}
            id={globalTabId}
            type="button"
            role="tab"
            className="dp-re-tab"
            disabled={isFormOpen}
            aria-selected={scope === 'global'}
            aria-controls={panelId}
            tabIndex={scope === 'global' ? 0 : -1}
            onClick={() => handleSelectScope('global')}
            onKeyDown={handleTabKeyDown}
          >
            <span>{copyText(locale, 'scope.global')}</span>
            <span className="dp-re-tab-count">{globalRules.length}</span>
          </button>
        </div>

        <div className="dp-re-toolbar-right">
          {!scopeLocked ? (
            <span className="dp-re-counter">
              {copyText(locale, 'list.count', {
                count: activeRules.length,
                max: MAX_FILE_RULES,
              })}
            </span>
          ) : null}
          {!scopeLocked ? (
            <button
              type="button"
              className="dp-re-btn"
              disabled={editDisabled || atLimit || formMode !== null}
              onClick={() => setFormMode({ kind: 'add' })}
            >
              {copyText(locale, atLimit ? 'list.limitReached' : 'list.add')}
            </button>
          ) : null}
        </div>
      </div>

      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={scope === 'project' ? projectTabId : globalTabId}
        className="dp-re-root"
      >
        {scopeLocked ? (
          <div className="dp-re-locked-box">
            <div className="dp-re-locked-copy">
              <span className="dp-re-locked-title">
                {copyText(locale, 'scope.projectLockedTitle')}
              </span>
              <p className="dp-re-locked-desc">{copyText(locale, 'scope.projectLockedDesc')}</p>
            </div>
            <button
              type="button"
              className="dp-re-btn"
              onClick={() => handleSelectScope('global')}
            >
              {copyText(locale, 'scope.switchToGlobal')}
            </button>
          </div>
        ) : (
          <>
            <div className="dp-re-scope-meta">
              <span>
                {copyText(locale, scope === 'project' ? 'scope.projectDesc' : 'scope.globalDesc')}
              </span>
              {scope === 'project' && projectRoot ? (
                <span className="dp-re-project-path">
                  {copyText(locale, 'scope.projectPath', { root: projectRoot })}
                </span>
              ) : null}
            </div>

            {formMode ? (
              <RuleForm
                key={formMode.kind === 'edit' ? `edit-${formMode.rule.id}` : `add-${scope}`}
                idPrefix={idPrefix}
                locale={locale}
                scope={scope}
                rules={activeRules}
                initialRule={formMode.kind === 'edit' ? formMode.rule : null}
                disabled={editDisabled}
                onSubmit={handleFormSubmit}
                onCancel={() => setFormMode(null)}
              />
            ) : null}

            <div className="dp-re-surface">
              {activeRules.length === 0 ? (
                <div className="dp-re-empty">
                  <p className="dp-re-empty-title">
                    {copyText(
                      locale,
                      scope === 'project' ? 'list.emptyProjectTitle' : 'list.emptyGlobalTitle',
                    )}
                  </p>
                  <p className="dp-re-empty-desc">
                    {copyText(
                      locale,
                      scope === 'project' ? 'list.emptyProjectDesc' : 'list.emptyGlobalDesc',
                    )}
                  </p>
                  {formMode === null ? (
                    <button
                      type="button"
                      className="dp-re-btn"
                      disabled={editDisabled}
                      onClick={() => setFormMode({ kind: 'add' })}
                    >
                      {copyText(locale, 'list.emptyCta')}
                    </button>
                  ) : null}
                </div>
              ) : (
                <ol className="dp-re-list">
                  {activeRules.map((rule, index) => (
                    <RuleRow
                      key={rule.id}
                      locale={locale}
                      rule={rule}
                      index={index}
                      total={activeRules.length}
                      disabled={rowDisabled}
                      isMatched={matchedIdInScope === rule.id}
                      onMove={handleMove}
                      onEdit={(target) => {
                        if (!rowDisabled) setFormMode({ kind: 'edit', rule: target })
                      }}
                      onDelete={handleDelete}
                    />
                  ))}
                </ol>
              )}
            </div>

            {activeRules.length > 1 ? (
              <p className="dp-re-reorder-hint">{copyText(locale, 'list.reorderHint')}</p>
            ) : null}
          </>
        )}
      </div>

      <RulePreviewPanel
        idPrefix={idPrefix}
        locale={locale}
        projectRoot={projectRoot}
        disabled={disabled}
        pendingForm={isFormOpen}
        operation={previewOp}
        path={previewPath}
        running={previewRunning}
        result={previewResult}
        error={previewError}
        onOperationChange={setPreviewOp}
        onPathChange={setPreviewPath}
        onRun={() => {
          void handleRunPreview()
        }}
      />
    </div>
  )
}
