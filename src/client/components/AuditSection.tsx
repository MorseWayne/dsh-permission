import type { LocaleId, LocaleKey } from '../i18n.ts'
import type { AuditRecord } from '../types.ts'

export interface AuditSectionProps {
  locale: LocaleId
  open: boolean
  loading: boolean
  error: string | null
  records: readonly AuditRecord[]
  t: (key: LocaleKey, params?: Record<string, string | number>) => string
  onToggle: () => void
  onRefresh: () => void
}

function formatRelativeTime(locale: LocaleId, timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000))
  if (diffSec < 60) return locale === 'zh' ? `${diffSec} 秒前` : `${diffSec}s ago`
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return locale === 'zh' ? `${diffMin} 分钟前` : `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  return locale === 'zh' ? `${diffHr} 小时前` : `${diffHr}h ago`
}

function decisionLabel(t: (k: LocaleKey) => string, decision: string): string {
  if (decision === 'allow') return t('decision.allow')
  if (decision === 'deny') return t('decision.deny')
  if (decision === 'cancel') return t('decision.cancel')
  return decision
}

function sourceLabel(t: (k: LocaleKey) => string, source: string): string {
  if (source === 'guard') return t('source.guard')
  if (source === 'model') return t('source.model')
  if (source === 'human') return t('source.human')
  if (source === 'remember') return t('source.remember')
  if (source === 'transport') return t('source.transport')
  if (source === 'system') return t('source.system')
  return source
}

export function AuditSection({
  locale,
  open,
  loading,
  error,
  records,
  t,
  onToggle,
  onRefresh,
}: AuditSectionProps) {
  return (
    <div className="dp-subblock" data-testid="dp-audit-section">
      <div className="dp-audit-head">
        <div className="dp-section-head">
          <h4 className="dp-section-title">{t('audit.title')}</h4>
          <p className="dp-section-desc">{t('audit.desc')}</p>
        </div>
        <div className="dp-btn-group">
          {open ? (
            <button
              type="button"
              className="dp-btn dp-btn-sm"
              disabled={loading}
              onClick={onRefresh}
            >
              {t('audit.refresh')}
            </button>
          ) : null}
          <button
            type="button"
            className="dp-btn dp-btn-sm"
            aria-expanded={open}
            onClick={onToggle}
          >
            {open ? t('audit.close') : t('audit.open')}
          </button>
        </div>
      </div>

      {open ? (
        loading ? (
          <p className="dp-note" role="status">
            {t('audit.loading')}
          </p>
        ) : error ? (
          <p className="dp-field-error" role="alert">
            {error}
          </p>
        ) : (
          <div className="dp-audit-list">
            <div className="dp-audit-meta">{t('audit.nonPersistent')}</div>
            {records.length === 0 ? (
              <div style={{ padding: '12px' }}>
                <p className="dp-note">{t('audit.empty')}</p>
              </div>
            ) : (
              records.map((row, idx) => (
                <div key={`${row.at}-${row.tool}-${idx}`} className="dp-audit-row">
                  <span className="dp-mono">{row.tool}</span>
                  <span className="dp-badge" data-decision={row.decision}>
                    {decisionLabel(t, row.decision)}
                  </span>
                  <span className="dp-badge">{sourceLabel(t, row.source)}</span>
                  <span className="dp-code-cell dp-mono" title={row.code}>
                    {row.code}
                  </span>
                  <span className="dp-time-cell">{formatRelativeTime(locale, row.at)}</span>
                </div>
              ))
            )}
          </div>
        )
      ) : null}
    </div>
  )
}
