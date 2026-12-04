import type { KeyboardEvent } from 'react'
import type { LocaleKey } from '../i18n.ts'
import type { Scenario } from '../types.ts'
import { ScenarioIcon } from './Icons.tsx'

export interface ScenarioSelectorProps {
  idPrefix: string
  scenario: Scenario
  disabled: boolean
  t: (key: LocaleKey, params?: Record<string, string | number>) => string
  onSelect: (scenario: Scenario) => void
}

const SCENARIOS: ReadonlyArray<{ id: Scenario; isDefault?: boolean }> = [
  { id: 'balanced', isDefault: true },
  { id: 'multi' },
  { id: 'strict' },
  { id: 'fast' },
]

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
    const count = SCENARIOS.length
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % count
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + count) % count
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = count - 1
    }
    if (nextIndex !== null) {
      event.preventDefault()
      onSelect(SCENARIOS[nextIndex]!.id)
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

      <div className="dp-mode-strip" role="radiogroup" aria-labelledby={titleId}>
        {SCENARIOS.map((item, index) => {
          const selected = scenario === item.id
          const titleKey = `scenario.${item.id}.title` as LocaleKey
          const shortKey = `scenario.${item.id}.short` as LocaleKey
          return (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              disabled={disabled}
              className="dp-mode-option"
              data-scenario={item.id}
              onClick={() => onSelect(item.id)}
              onKeyDown={(e) => handleKeyDown(e, index)}
            >
              <span className="dp-mode-top">
                <span className="dp-mode-lead">
                  <ScenarioIcon scenario={item.id} size={15} className="dp-mode-icon" />
                  <span className="dp-mode-name">{t(titleKey)}</span>
                </span>
                {item.isDefault ? (
                  <span className="dp-mode-default">{t('scenario.balanced.badge')}</span>
                ) : null}
              </span>
              <span className="dp-mode-short">{t(shortKey)}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
