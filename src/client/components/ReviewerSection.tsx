import type { LocaleKey } from '../i18n.ts'
import { encodeModelKey, findCatalogModel } from '../state.ts'
import type { Model, ReviewerModelOption } from '../types.ts'

export interface ReviewerSectionProps {
  idPrefix: string
  model: Model | null
  catalog: readonly ReviewerModelOption[]
  modelsLoading: boolean
  testing: boolean
  testResult: { ok: boolean; text: string } | null
  disabled: boolean
  t: (key: LocaleKey, params?: Record<string, string | number>) => string
  onRefreshModels: () => void
  onModelChange: (encodedKey: string) => void
  onEffortChange: (effort: string) => void
  onTest: () => void
}

export function ReviewerSection({
  idPrefix,
  model,
  catalog,
  modelsLoading,
  testing,
  testResult,
  disabled,
  t,
  onRefreshModels,
  onModelChange,
  onEffortChange,
  onTest,
}: ReviewerSectionProps) {
  const titleId = `${idPrefix}-reviewer-title`
  const modelSelectId = `${idPrefix}-reviewer-model`
  const effortSelectId = `${idPrefix}-reviewer-effort`

  const catalogMatch = findCatalogModel(catalog, model)
  const selectedKey = model ? encodeModelKey(model.provider, model.model) : ''
  const missingFromCatalog = Boolean(model && !modelsLoading && !catalogMatch)

  const efforts = catalogMatch ? [...catalogMatch.efforts] : []
  if (model?.effort && !efforts.includes(model.effort)) {
    efforts.push(model.effort)
  }

  return (
    <section className="dp-section" aria-labelledby={titleId}>
      <div className="dp-section-head">
        <h3 className="dp-section-title" id={titleId}>
          {t('reviewer.title')}
        </h3>
        <p className="dp-section-desc">{t('reviewer.desc')}</p>
      </div>

      <div className="dp-reviewer-box">
        <div className="dp-control-row">
          <div className="dp-field">
            <label className="dp-label" htmlFor={modelSelectId}>
              <span>{t('reviewer.modelLabel')}</span>
              <button
                type="button"
                className="dp-btn dp-btn-ghost"
                disabled={disabled || modelsLoading}
                onClick={onRefreshModels}
              >
                {modelsLoading ? t('reviewer.loadingModels') : t('reviewer.refreshModels')}
              </button>
            </label>
            <select
              id={modelSelectId}
              className="dp-select"
              disabled={disabled}
              value={selectedKey}
              onChange={(e) => onModelChange(e.target.value)}
            >
              <option value="">{t('reviewer.none')}</option>
              {missingFromCatalog && model ? (
                <option value={selectedKey}>
                  {t('reviewer.missingCurrent', {
                    provider: model.provider,
                    model: model.model,
                  })}
                </option>
              ) : null}
              {catalog.map((item) => {
                const key = encodeModelKey(item.provider, item.model)
                return (
                  <option key={key} value={key}>
                    {item.provider} / {item.model}
                  </option>
                )
              })}
            </select>
          </div>

          <div className="dp-field">
            <label className="dp-label" htmlFor={effortSelectId}>
              {t('reviewer.effortLabel')}
            </label>
            <select
              id={effortSelectId}
              className="dp-select"
              disabled={disabled || model === null}
              value={model?.effort ?? ''}
              onChange={(e) => onEffortChange(e.target.value)}
            >
              <option value="">{t('reviewer.effortAuto')}</option>
              {efforts.map((effort) => (
                <option key={effort} value={effort}>
                  {effort}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="dp-btn"
            disabled={disabled || model === null || testing}
            onClick={onTest}
          >
            {testing ? t('reviewer.testing') : t('reviewer.test')}
          </button>
        </div>

        {!modelsLoading && catalog.length === 0 ? (
          <p className="dp-note">{t('reviewer.noModels')}</p>
        ) : null}

        {testResult ? (
          <div
            className="dp-inline-feedback"
            data-tone={testResult.ok ? 'success' : 'error'}
            role="status"
            aria-live="polite"
            data-testid="dp-test-result"
          >
            <span aria-hidden={true}>{testResult.ok ? '✓' : '✕'}</span>
            <span>{testResult.text}</span>
          </div>
        ) : null}

        <p className="dp-note">{t('reviewer.privacy')}</p>
      </div>
    </section>
  )
}
