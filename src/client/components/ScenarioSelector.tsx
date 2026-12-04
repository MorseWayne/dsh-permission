import type { KeyboardEvent } from 'react'
import type { LocaleKey } from '../i18n.ts'
import { SCENARIO_POSTURES } from '../state.ts'
import type { Scenario } from '../types.ts'

export interface ScenarioSelectorProps {
  idPrefix: string
  scenario: Scenario
  disabled: boolean
  t: (key: LocaleKey, params?: Record<string, string | number>) => string
  onSelect: (scenario: Scenario) => void
}

export function ScenarioSelector({
  idPrefix,
  scenario,
  disabled,
  t,
  onSelect,
}: ScenarioSelectorProps) {
  const titleId = `${idPrefix}-scenario-title`

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (disabled) return
    const count = SCENARIO_POSTURES.length
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % count
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + count) % count
    }
    if (nextIndex !== null) {
      event.preventDefault()
      onSelect(SCENARIO_POSTURES[nextIndex]!.id)
      const group = event.currentTarget.parentElement
      const target = group?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[nextIndex]
      target?.focus()
    }
  }

  return (
    <section className="dp-section" aria-labelledby={titleId}>
      <div className="dp-section-head">
        <h3 className="dp-section-title" id={titleId}>
          {t('scenario.title')}
        </h3>
        <p className="dp-section-desc">{t('scenario.desc')}</p>
      </div>

      <div className="dp-scenario-grid" role="radiogroup" aria-labelledby={titleId}>
        {SCENARIO_POSTURES.map((posture, index) => {
          const selected = scenario === posture.id
          const titleKey = `scenario.${posture.id}.title` as LocaleKey
          const descKey = `scenario.${posture.id}.desc` as LocaleKey
          return (
            <button
              key={posture.id}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              disabled={disabled}
              className="dp-scenario-card"
              data-scenario={posture.id}
              onClick={() => onSelect(posture.id)}
              onKeyDown={(e) => handleKeyDown(e, index)}
            >
              <div className="dp-scenario-head">
                <span className="dp-scenario-name-wrap">
                  <span className="dp-radio-ring" aria-hidden={true}>
                    <span className="dp-radio-dot" />
                  </span>
                  <span className="dp-scenario-name">{t(titleKey)}</span>
                </span>
                {posture.recommended ? (
                  <span className="dp-rec-tag">{t('scenario.balanced.badge')}</span>
                ) : null}
              </div>

              <p className="dp-scenario-desc">{t(descKey)}</p>

              <div className="dp-posture-meter" aria-hidden={true}>
                <div className="dp-posture-bar">
                  <span
                    className="dp-posture-seg-rule"
                    style={{ width: `${posture.tiers.rule}%` }}
                  />
                  <span
                    className="dp-posture-seg-model"
                    style={{ width: `${posture.tiers.model}%` }}
                  />
                  <span
                    className="dp-posture-seg-human"
                    style={{ width: `${posture.tiers.human}%` }}
                  />
                </div>
                <div className="dp-posture-legend">
                  <span className="dp-legend-item">
                    <span
                      className="dp-legend-swatch"
                      style={{ background: 'var(--dsw-alias-state-success-primary)' }}
                    />
                    {t('scenario.meter.rule')}
                  </span>
                  <span className="dp-legend-item">
                    <span
                      className="dp-legend-swatch"
                      style={{ background: 'var(--dsw-alias-brand-primary)' }}
                    />
                    {t('scenario.meter.model')}
                  </span>
                  <span className="dp-legend-item">
                    <span
                      className="dp-legend-swatch"
                      style={{ background: 'var(--dsw-alias-state-warn-primary)' }}
                    />
                    {t('scenario.meter.human')}
                  </span>
                </div>
              </div>
            </button>
          )
        })}
      </div>
    </section>
  )
}
