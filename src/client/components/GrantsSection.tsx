import type { LocaleKey } from '../i18n.ts'
import { AlertIcon, CheckIcon } from './Icons.tsx'

export interface GrantsSectionProps {
  grantCount: number
  confirming: boolean
  clearing: boolean
  disabled: boolean
  message: string | null
  t: (key: LocaleKey, params?: Record<string, string | number>) => string
  onStartConfirm: () => void
  onCancelConfirm: () => void
  onConfirmClear: () => void
}

export function GrantsSection({
  grantCount,
  confirming,
  clearing,
  disabled,
  message,
  t,
  onStartConfirm,
  onCancelConfirm,
  onConfirmClear,
}: GrantsSectionProps) {
  if (grantCount <= 0 && !message) return null

  return (
    <section className="dp-section dp-section-divider" data-testid="dp-grants-section">
      <div className="dp-section-head">
        <h3 className="dp-section-title">{t('grants.title')}</h3>
        <p className="dp-section-desc">{t('grants.desc')}</p>
      </div>

      {message ? (
        <div
          className="dp-inline-feedback"
          data-tone="success"
          role="status"
          aria-live="polite"
        >
          <CheckIcon size={14} />
          <span>{message}</span>
        </div>
      ) : null}

      {grantCount > 0 ? (
        confirming ? (
          <div className="dp-confirm-strip" role="alert">
            <span className="dp-confirm-copy">
              <AlertIcon size={14} className="dp-danger-icon" />
              <span>{t('grants.confirmPrompt', { count: grantCount })}</span>
            </span>
            <div className="dp-btn-group">
              <button
                type="button"
                className="dp-btn dp-btn-sm"
                disabled={disabled || clearing}
                onClick={onCancelConfirm}
              >
                {t('grants.confirmCancel')}
              </button>
              <button
                type="button"
                className="dp-btn dp-btn-sm dp-btn-danger"
                disabled={disabled || clearing}
                onClick={onConfirmClear}
              >
                {clearing ? t('grants.clearing') : t('grants.confirmYes')}
              </button>
            </div>
          </div>
        ) : (
          <div className="dp-grants-row">
            <span className="dp-grants-count">{t('grants.count', { count: grantCount })}</span>
            <button
              type="button"
              className="dp-btn dp-btn-sm dp-btn-danger"
              disabled={disabled}
              onClick={onStartConfirm}
            >
              {t('grants.clear')}
            </button>
          </div>
        )
      ) : null}
    </section>
  )
}
