import type { FileRule } from '../../../shared/rules.ts'
import type { RulePreview } from '../../types.ts'
import {
  actionLabel,
  copyText,
  explainPreviewCode,
  operationLabel,
  scopeLabel,
  type RuleEditorLocale,
} from '../../rule-editor-copy.ts'

export interface RulePreviewPanelProps {
  idPrefix: string
  locale: RuleEditorLocale
  projectRoot: string | null
  disabled: boolean
  pendingForm: boolean
  operation: FileRule['operation']
  path: string
  running: boolean
  result: RulePreview | null
  error: string | null
  onOperationChange: (op: FileRule['operation']) => void
  onPathChange: (path: string) => void
  onRun: () => void
}

export function RulePreviewPanel({
  idPrefix,
  locale,
  projectRoot,
  disabled,
  pendingForm,
  operation,
  path,
  running,
  result,
  error,
  onOperationChange,
  onPathChange,
  onRun,
}: RulePreviewPanelProps) {
  const inputId = `${idPrefix}-preview-path`
  const unavailable = projectRoot === null
  const inputsDisabled = disabled || pendingForm
  const controlsDisabled = inputsDisabled || unavailable || running

  return (
    <div className="dp-re-preview">
      <div className="dp-re-preview-head">
        <p className="dp-re-preview-title">{copyText(locale, 'preview.title')}</p>
        <p className="dp-re-preview-desc">{copyText(locale, 'preview.desc')}</p>
      </div>

      {unavailable ? (
        <p className="dp-re-help">{copyText(locale, 'preview.noProject')}</p>
      ) : (
        <>
          {pendingForm ? (
            <p className="dp-re-preview-warn" role="status">
              {copyText(locale, 'preview.pendingForm')}
            </p>
          ) : null}

          <div className="dp-re-preview-controls">
            <div className="dp-re-seg" role="group" aria-label={copyText(locale, 'op.label')}>
              <button
                type="button"
                className="dp-re-seg-btn"
                disabled={inputsDisabled}
                aria-pressed={operation === 'read'}
                onClick={() => onOperationChange('read')}
              >
                {operationLabel(locale, 'read')}
              </button>
              <button
                type="button"
                className="dp-re-seg-btn"
                disabled={inputsDisabled}
                aria-pressed={operation === 'write'}
                onClick={() => onOperationChange('write')}
              >
                {operationLabel(locale, 'write')}
              </button>
            </div>

            <div className="dp-re-input-wrap" data-invalid={error ? 'true' : undefined}>
              <input
                id={inputId}
                type="text"
                className="dp-re-input"
                value={path}
                disabled={inputsDisabled}
                aria-label={copyText(locale, 'preview.pathLabel')}
                aria-invalid={Boolean(error)}
                placeholder={copyText(locale, 'preview.pathPlaceholder')}
                onChange={(e) => onPathChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !inputsDisabled) {
                    e.preventDefault()
                    onRun()
                  }
                }}
              />
            </div>

            <button
              type="button"
              className="dp-re-btn"
              disabled={controlsDisabled}
              onClick={onRun}
            >
              {copyText(locale, running ? 'preview.running' : 'preview.run')}
            </button>
          </div>

          {error ? (
            <p className="dp-re-error" role="alert">
              {error}
            </p>
          ) : null}

          {result ? (
            <div className="dp-re-preview-result" aria-live="polite">
              <div className="dp-re-preview-result-top">
                <span className="dp-re-preview-result-label">
                  {copyText(locale, 'preview.resultLabel')}
                </span>
                <span className="dp-re-action-badge" data-action={result.action}>
                  <span className="dp-re-action-dot" aria-hidden="true" />
                  <span>{actionLabel(locale, result.action)}</span>
                </span>
              </div>

              <p className="dp-re-preview-detail">
                {result.matchedRule
                  ? copyText(locale, 'preview.matchedRule', {
                      scope: scopeLabel(locale, result.matchedRule.scope),
                      pattern: result.matchedRule.pattern,
                    })
                  : copyText(locale, 'preview.matchedFallback')}
              </p>

              <p className="dp-re-preview-sub">
                {copyText(locale, 'preview.codeLabel', {
                  reason: explainPreviewCode(locale, result.code, Boolean(result.matchedRule)),
                })}
              </p>

              {result.action === 'review' && !result.modelConfigured ? (
                <p className="dp-re-preview-warn">{copyText(locale, 'preview.modelFallback')}</p>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}
