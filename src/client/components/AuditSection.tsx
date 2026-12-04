import type { LocaleId, LocaleKey } from '../i18n.ts'
import type { AuditRecord } from '../types.ts'
import { ChevronIcon, RefreshIcon } from './Icons.tsx'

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

const RULE_AUDIT_CODE_RE = /^rule_(project|global)_(allow|review|ask|deny)$/

export function formatAuditCode(
  t: (k: LocaleKey, params?: Record<string, string | number>) => string,
  code: string,
): { label: string; isTechnical: boolean } {
  const match = RULE_AUDIT_CODE_RE.exec(code)
  if (!match) {
    return { label: code, isTechnical: true }
  }
  const scopeKey = `audit.ruleScope.${match[1]}` as LocaleKey
  const actionKey = `audit.ruleAction.${match[2]}` as LocaleKey
  return {
    label: t('audit.ruleCode', {
      scope: t(scopeKey),
      action: t(actionKey),
    }),
    isTechnical: false,
  }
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
    <section className="dp-section dp-section-divider" data-testid="dp-audit-section">
      <div className="dp-section-row-head">
        <div className="dp-section-head">
          <h3 className="dp-section-title">{t('audit.title')}</h3>
          <p className="dp-section-desc">{t('audit.desc')}</p>
        </div>
        <div className="dp-btn-group">
          {open ? (
            <button
              type="button"
              className="dp-btn dp-btn-ghost"
              disabled={loading}
              onClick={onRefresh}
            >
              <RefreshIcon size={13} />
              <span>{t('audit.refresh')}</span>
            </button>
          ) : null}
          <button
            type="button"
            className="dp-btn dp-btn-sm"
            aria-expanded={open}
            onClick={onToggle}
          >
            <span>{open ? t('audit.close') : t('audit.open')}</span>
            <ChevronIcon size={13} className={open ? 'dp-chevron dp-chevron-open' : 'dp-chevron'} />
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
              <div className="dp-audit-empty">
                <p className="dp-note">{t('audit.empty')}</p>
              </div>
            ) : (
              records.map((row, idx) => {
                const formattedCode = formatAuditCode(t, row.code)
                return (
                  <div key={`${row.at}-${row.tool}-${idx}`} className="dp-audit-row">
                    <span className="dp-mono">{row.tool}</span>
                    <span className="dp-outcome-chip" data-decision={row.decision}>
                      {decisionLabel(t, row.decision)}
                    </span>
                    <span className="dp-audit-source">{sourceLabel(t, row.source)}</span>
                    <span
                      className={
                        formattedCode.isTechnical ? 'dp-code-cell dp-mono' : 'dp-code-cell'
                      }
                      title={row.code}
                    >
                      {formattedCode.label}
                    </span>
                    <span className="dp-time-cell">{formatRelativeTime(locale, row.at)}</span>
                  </div>
                )
              })
            )}
          </div>
        )
      ) : null}
    </section>
  )
}
