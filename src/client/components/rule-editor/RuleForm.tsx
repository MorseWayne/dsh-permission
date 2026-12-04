import { useRef, useState, type KeyboardEvent } from 'react'
import type { FileRule } from '../../../shared/rules.ts'
import {
  actionHint,
  actionLabel,
  copyText,
  operationLabel,
  scopeLabel,
  type RuleEditorCopyKey,
  type RuleEditorLocale,
} from '../../rule-editor-copy.ts'
import {
  composeRulePattern,
  decomposeRulePattern,
  validateRuleCandidate,
  type RulePatternErrorCode,
  type RuleScope,
  type RuleTargetKind,
} from './logic.ts'

const ACTIONS: readonly FileRule['action'][] = ['allow', 'review', 'ask', 'deny']

export interface RuleFormProps {
  idPrefix: string
  locale: RuleEditorLocale
  scope: RuleScope
  rules: readonly FileRule[]
  initialRule: FileRule | null
  disabled: boolean
  onSubmit: (value: Pick<FileRule, 'operation' | 'pattern' | 'action'>) => void
  onCancel: () => void
}

export function RuleForm({
  idPrefix,
  locale,
  scope,
  rules,
  initialRule,
  disabled,
  onSubmit,
  onCancel,
}: RuleFormProps) {
  const initial = initialRule ? decomposeRulePattern(initialRule.pattern) : null
  const [targetKind, setTargetKind] = useState<RuleTargetKind>(initial?.targetKind ?? 'file')
  const [operation, setOperation] = useState<FileRule['operation']>(initialRule?.operation ?? 'write')
  const [rawPath, setRawPath] = useState<string>(initial?.path ?? '')
  const [action, setAction] = useState<FileRule['action']>(initialRule?.action ?? 'ask')
  const [errorCode, setErrorCode] = useState<RulePatternErrorCode | null>(null)
  const actionRefs = useRef<Array<HTMLButtonElement | null>>([])

  const pathInputId = `${idPrefix}-rule-path`
  const hintId = `${idPrefix}-rule-hint`
  const errId = `${idPrefix}-rule-err`

  const previewCompose = rawPath.trim().length > 0 ? composeRulePattern(rawPath, targetKind) : null

  const handleSubmit = () => {
    if (disabled) return
    const result = validateRuleCandidate({
      rules,
      operation,
      rawPath,
      targetKind,
      editingId: initialRule?.id ?? null,
    })
    if (result.error || !result.pattern) {
      setErrorCode(result.error ?? 'invalidChars')
      return
    }
    setErrorCode(null)
    onSubmit({ operation, pattern: result.pattern, action })
  }

  const handleActionKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (disabled) return
    let nextIndex = -1
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIndex = (index + 1) % ACTIONS.length
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIndex = (index - 1 + ACTIONS.length) % ACTIONS.length
    } else if (e.key === 'Home') {
      nextIndex = 0
    } else if (e.key === 'End') {
      nextIndex = ACTIONS.length - 1
    }
    if (nextIndex >= 0) {
      e.preventDefault()
      setAction(ACTIONS[nextIndex]!)
      actionRefs.current[nextIndex]?.focus()
    }
  }

  const handleSwitchToDirectory = () => {
    const stripped = rawPath.endsWith('/**') ? rawPath.slice(0, -3) : rawPath
    setTargetKind('directory')
    setRawPath(stripped)
    setErrorCode(null)
  }

  const scopeName = scopeLabel(locale, scope)
  const formTitle = copyText(locale, initialRule ? 'form.editTitle' : 'form.addTitle', {
    scope: scopeName,
  })
  const errorText = errorCode ? copyText(locale, `err.${errorCode}` as RuleEditorCopyKey) : null

  return (
    <div
      className="dp-re-form"
      role="region"
      aria-label={formTitle}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          onCancel()
        }
      }}
    >
      <p className="dp-re-form-title">{formTitle}</p>

      <div className="dp-re-form-row">
        <div className="dp-re-field">
          <span className="dp-re-label">{copyText(locale, 'kind.label')}</span>
          <div className="dp-re-seg" role="group" aria-label={copyText(locale, 'kind.label')}>
            <button
              type="button"
              className="dp-re-seg-btn"
              disabled={disabled}
              aria-pressed={targetKind === 'file'}
              onClick={() => {
                setTargetKind('file')
                setErrorCode(null)
              }}
            >
              {copyText(locale, 'kind.file')}
            </button>
            <button
              type="button"
              className="dp-re-seg-btn"
              disabled={disabled}
              aria-pressed={targetKind === 'directory'}
              onClick={() => {
                setTargetKind('directory')
                setErrorCode(null)
              }}
            >
              {copyText(locale, 'kind.directory')}
            </button>
          </div>
        </div>

        <div className="dp-re-field">
          <span className="dp-re-label">{copyText(locale, 'op.label')}</span>
          <div className="dp-re-seg" role="group" aria-label={copyText(locale, 'op.label')}>
            <button
              type="button"
              className="dp-re-seg-btn"
              disabled={disabled}
              aria-pressed={operation === 'read'}
              onClick={() => {
                setOperation('read')
                setErrorCode(null)
              }}
            >
              {operationLabel(locale, 'read')}
            </button>
            <button
              type="button"
              className="dp-re-seg-btn"
              disabled={disabled}
              aria-pressed={operation === 'write'}
              onClick={() => {
                setOperation('write')
                setErrorCode(null)
              }}
            >
              {operationLabel(locale, 'write')}
            </button>
          </div>
        </div>
      </div>

      <div className="dp-re-field dp-re-field-grow">
        <label className="dp-re-label" htmlFor={pathInputId}>
          {copyText(locale, targetKind === 'directory' ? 'form.pathLabelDir' : 'form.pathLabelFile')}
        </label>
        <div className="dp-re-input-wrap" data-invalid={errorCode ? 'true' : undefined}>
          <input
            id={pathInputId}
            type="text"
            className="dp-re-input"
            value={rawPath}
            disabled={disabled}
            aria-invalid={Boolean(errorCode)}
            aria-describedby={errorCode ? `${hintId} ${errId}` : hintId}
            placeholder={copyText(
              locale,
              targetKind === 'directory' ? 'form.pathPlaceholderDir' : 'form.pathPlaceholderFile',
            )}
            onChange={(e) => {
              setRawPath(e.target.value)
              setErrorCode(null)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                handleSubmit()
              }
            }}
          />
          {targetKind === 'directory' ? (
            <span className="dp-re-input-suffix" aria-hidden="true">
              /**
            </span>
          ) : null}
        </div>
        {previewCompose?.pattern ? (
          <p className="dp-re-effective">
            {copyText(locale, 'form.effectivePattern', { pattern: previewCompose.pattern })}
          </p>
        ) : null}
        <p id={hintId} className="dp-re-help">
          {copyText(locale, 'form.pathHint')}
        </p>
      </div>

      <div className="dp-re-field">
        <span className="dp-re-label">{copyText(locale, 'action.label')}</span>
        <div
          className="dp-re-action-grid"
          role="radiogroup"
          aria-label={copyText(locale, 'action.label')}
        >
          {ACTIONS.map((option, index) => (
            <button
              key={option}
              ref={(el) => {
                actionRefs.current[index] = el
              }}
              type="button"
              role="radio"
              aria-checked={action === option}
              data-action={option}
              className="dp-re-action-opt"
              disabled={disabled}
              tabIndex={action === option ? 0 : -1}
              onClick={() => setAction(option)}
              onKeyDown={(e) => handleActionKeyDown(e, index)}
            >
              <span className="dp-re-action-dot" aria-hidden="true" />
              <span>{actionLabel(locale, option)}</span>
            </button>
          ))}
        </div>
        <p className="dp-re-help">{actionHint(locale, action)}</p>
      </div>

      {errorText ? (
        <div className="dp-re-error-row" role="alert">
          <p id={errId} className="dp-re-error">
            {errorText}
          </p>
          {errorCode === 'fileEndsWithGlob' ? (
            <button
              type="button"
              className="dp-re-btn dp-re-btn-ghost"
              disabled={disabled}
              onClick={handleSwitchToDirectory}
            >
              {copyText(locale, 'form.switchToDir')}
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="dp-re-form-actions">
        <span className="dp-re-help">{copyText(locale, 'form.stageHint')}</span>
        <div className="dp-re-form-buttons">
          <button
            type="button"
            className="dp-re-btn dp-re-btn-ghost"
            disabled={disabled}
            onClick={onCancel}
          >
            {copyText(locale, 'form.cancel')}
          </button>
          <button
            type="button"
            className="dp-re-btn dp-re-btn-primary"
            disabled={disabled}
            onClick={handleSubmit}
          >
            {copyText(locale, initialRule ? 'form.submitSave' : 'form.submitAdd')}
          </button>
        </div>
      </div>
    </div>
  )
}
