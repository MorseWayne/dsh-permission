import { useState } from 'react'
import type { LocaleKey } from '../i18n.ts'
import type { Scenario } from '../types.ts'
import { AllowIcon, AskIcon, ChevronIcon, DenyIcon, ReviewIcon, SlidersIcon } from './Icons.tsx'

export interface PolicySummaryProps {
  idPrefix: string
  scenario: Scenario
  hasReviewerModel: boolean
  globalRuleCount: number
  projectRuleCount: number
  projectContextAvailable: boolean
  t: (key: LocaleKey, params?: Record<string, string | number>) => string
  onOpenRules?: () => void
  defaultDetailsOpen?: boolean
}

type OutcomeTone = 'allow' | 'review' | 'ask' | 'deny'

function outcomeLabelKey(tone: OutcomeTone): LocaleKey {
  switch (tone) {
    case 'allow':
      return 'summary.outcome.allow'
    case 'review':
      return 'summary.outcome.review'
    case 'ask':
      return 'summary.outcome.ask'
    case 'deny':
      return 'summary.outcome.deny'
  }
}

export function PolicySummary({
  idPrefix,
  scenario,
  hasReviewerModel,
  globalRuleCount,
  projectRuleCount,
  projectContextAvailable,
  t,
  onOpenRules,
  defaultDetailsOpen = false,
}: PolicySummaryProps) {
  const [detailsOpen, setDetailsOpen] = useState(defaultDetailsOpen)
  const titleId = `${idPrefix}-policy-summary-title`
  const detailsId = `${idPrefix}-policy-summary-details`

  const allowKey = `summary.allow.${scenario}` as LocaleKey
  const reviewKey = `summary.review.${scenario}` as LocaleKey
  const scenarioTitleKey = `scenario.${scenario}.title` as LocaleKey

  const totalRules = globalRuleCount + (projectContextAvailable ? projectRuleCount : 0)
  const rulesSummaryText =
    totalRules === 0
      ? t('summary.rulesCountNone')
      : projectContextAvailable
        ? t('summary.rulesCountBoth', { global: globalRuleCount, project: projectRuleCount })
        : t('summary.rulesCountGlobal', { global: globalRuleCount })

  const writeWorkspaceOutcome: OutcomeTone =
    scenario === 'strict' ? (hasReviewerModel ? 'review' : 'ask') : 'allow'

  const examples: Array<{ id: string; text: string; outcome: OutcomeTone }> = [
    { id: 'read-ws', text: t('summary.exReadWorkspace'), outcome: 'allow' },
    { id: 'write-ws', text: t('summary.exWriteWorkspace'), outcome: writeWorkspaceOutcome },
    { id: 'write-ro', text: t('summary.exWriteReadonlyDir'), outcome: 'ask' },
    { id: 'shell', text: t('summary.exRunShell'), outcome: 'ask' },
    { id: 'secret', text: t('summary.exSecret'), outcome: 'deny' },
  ]

  return (
    <section
      className="dp-ledger"
      aria-labelledby={titleId}
      data-testid="dp-policy-summary"
      data-scenario={scenario}
    >
      <div className="dp-ledger-head">
        <h3 className="dp-ledger-title" id={titleId}>
          {t('summary.title')}
        </h3>
        <span className="dp-ledger-mode">{t(scenarioTitleKey)}</span>
      </div>

      <div className="dp-outcome-grid" role="list">
        <div className="dp-outcome-cell" data-outcome="allow" role="listitem">
          <div className="dp-outcome-head">
            <span className="dp-outcome-icon" data-outcome="allow">
              <AllowIcon size={15} />
            </span>
            <span className="dp-outcome-name">{t('summary.outcome.allow')}</span>
          </div>
          <p className="dp-outcome-body">{t(allowKey)}</p>
        </div>

        <div
          className="dp-outcome-cell"
          data-outcome="review"
          data-fallback={!hasReviewerModel ? 'true' : undefined}
          role="listitem"
        >
          <div className="dp-outcome-head">
            <span className="dp-outcome-icon" data-outcome="review">
              <ReviewIcon size={15} />
            </span>
            <span className="dp-outcome-name">{t('summary.outcome.review')}</span>
            {!hasReviewerModel ? (
              <span className="dp-outcome-fallback">{t('summary.outcome.reviewFallback')}</span>
            ) : null}
          </div>
          <p className="dp-outcome-body">{t(reviewKey)}</p>
        </div>

        <div className="dp-outcome-cell" data-outcome="ask" role="listitem">
          <div className="dp-outcome-head">
            <span className="dp-outcome-icon" data-outcome="ask">
              <AskIcon size={15} />
            </span>
            <span className="dp-outcome-name">{t('summary.outcome.ask')}</span>
          </div>
          <p className="dp-outcome-body">{t('summary.ask.body')}</p>
        </div>

        <div className="dp-outcome-cell" data-outcome="deny" role="listitem">
          <div className="dp-outcome-head">
            <span className="dp-outcome-icon" data-outcome="deny">
              <DenyIcon size={15} />
            </span>
            <span className="dp-outcome-name">{t('summary.outcome.deny')}</span>
          </div>
          <p className="dp-outcome-body">{t('summary.deny.body')}</p>
        </div>
      </div>

      <div className="dp-ledger-foot">
        <div className="dp-ledger-rules" data-testid="dp-simple-rule-count">
          <SlidersIcon size={14} className="dp-muted-icon" />
          <span className="dp-ledger-rules-text">{rulesSummaryText}</span>
          {onOpenRules ? (
            <button
              type="button"
              className="dp-link-btn"
              data-testid="dp-manage-rules-btn"
              onClick={onOpenRules}
            >
              {t('summary.manageRules')}
            </button>
          ) : null}
        </div>

        <button
          type="button"
          className="dp-details-toggle"
          aria-expanded={detailsOpen}
          aria-controls={detailsId}
          data-testid="dp-policy-details-toggle"
          onClick={() => setDetailsOpen((prev) => !prev)}
        >
          <span>{detailsOpen ? t('summary.detailsHide') : t('summary.detailsToggle')}</span>
          <ChevronIcon size={14} className="dp-chevron" />
        </button>
      </div>

      {detailsOpen ? (
        <div
          id={detailsId}
          className="dp-ledger-details"
          data-testid="dp-policy-details-panel"
        >
          <div className="dp-details-col">
            <h4 className="dp-details-heading">{t('summary.examplesTitle')}</h4>
            <p className="dp-details-note">{t('summary.examplesNote')}</p>
            <ul className="dp-example-list">
              {examples.map((ex) => (
                <li key={ex.id} className="dp-example-row">
                  <span className="dp-example-action">{ex.text}</span>
                  <span className="dp-outcome-chip" data-outcome={ex.outcome}>
                    {t(outcomeLabelKey(ex.outcome))}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="dp-details-col">
            <h4 className="dp-details-heading">{t('summary.precedenceTitle')}</h4>
            <ul className="dp-precedence-list">
              <li>{t('summary.precedenceScope')}</li>
              <li>{t('summary.precedenceOrder')}</li>
              {!hasReviewerModel ? <li>{t('summary.review.noModelHint')}</li> : null}
            </ul>
          </div>
        </div>
      ) : null}
    </section>
  )
}
