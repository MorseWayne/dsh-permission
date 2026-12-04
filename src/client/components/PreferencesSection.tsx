import type { LocaleKey } from '../i18n.ts'
import { MAX_PREFERENCE_CHARS } from '../state.ts'

export interface PreferencesSectionProps {
  idPrefix: string
  globalPreferences: string
  projectRoot: string | null
  projectPreferences: string | null
  disabled: boolean
  t: (key: LocaleKey, params?: Record<string, string | number>) => string
  onGlobalChange: (value: string) => void
  onToggleProjectOverride: () => void
  onProjectChange: (value: string) => void
}

export function PreferencesSection({
  idPrefix,
  globalPreferences,
  projectRoot,
  projectPreferences,
  disabled,
  t,
  onGlobalChange,
  onToggleProjectOverride,
  onProjectChange,
}: PreferencesSectionProps) {
  const globalPrefId = `${idPrefix}-global-pref`
  const projectPrefId = `${idPrefix}-project-pref`
  const globalTooLong = globalPreferences.length > MAX_PREFERENCE_CHARS
  const projectTooLong =
    projectPreferences !== null && projectPreferences.length > MAX_PREFERENCE_CHARS

  return (
    <div className="dp-subblock">
      <div className="dp-section-head">
        <h4 className="dp-section-title">{t('prefs.title')}</h4>
        <p className="dp-section-desc">{t('prefs.desc')}</p>
      </div>

      <p className="dp-note dp-note-warn">{t('prefs.disclosure')}</p>

      <div className="dp-field">
        <label className="dp-label" htmlFor={globalPrefId}>
          <span>{t('prefs.globalLabel')}</span>
          <span>
            {t('prefs.charCount', {
              used: globalPreferences.length,
              max: MAX_PREFERENCE_CHARS,
            })}
          </span>
        </label>
        <textarea
          id={globalPrefId}
          className="dp-textarea"
          disabled={disabled}
          value={globalPreferences}
          placeholder={t('prefs.globalPlaceholder')}
          maxLength={MAX_PREFERENCE_CHARS + 128}
          onChange={(e) => onGlobalChange(e.target.value)}
        />
        {globalTooLong ? (
          <p className="dp-field-error" role="alert">
            {t('prefs.errTooLong')}
          </p>
        ) : null}
      </div>

      {projectRoot !== null ? (
        <div className="dp-stack">
          <div className="dp-switch-row">
            <div className="dp-switch-copy">
              <span className="dp-switch-label">{t('prefs.projectToggle')}</span>
              <span className="dp-note dp-mono">
                {t('prefs.projectPath', { root: projectRoot })}
              </span>
            </div>
            <button
              type="button"
              role="switch"
              disabled={disabled}
              aria-checked={projectPreferences !== null}
              aria-label={t('prefs.projectToggle')}
              className="dp-switch"
              onClick={onToggleProjectOverride}
            >
              <span className="dp-switch-thumb" />
            </button>
          </div>

          {projectPreferences === null ? (
            <p className="dp-note">{t('prefs.projectInheriting')}</p>
          ) : (
            <div className="dp-field">
              <label className="dp-label" htmlFor={projectPrefId}>
                <span>{t('prefs.projectOverrideLabel')}</span>
                <span>
                  {t('prefs.charCount', {
                    used: projectPreferences.length,
                    max: MAX_PREFERENCE_CHARS,
                  })}
                </span>
              </label>
              <textarea
                id={projectPrefId}
                className="dp-textarea"
                disabled={disabled}
                value={projectPreferences}
                placeholder={t('prefs.projectOverridePlaceholder')}
                maxLength={MAX_PREFERENCE_CHARS + 128}
                onChange={(e) => onProjectChange(e.target.value)}
              />
              {projectTooLong ? (
                <p className="dp-field-error" role="alert">
                  {t('prefs.errTooLong')}
                </p>
              ) : null}
            </div>
          )}
        </div>
      ) : (
        <p className="dp-note">{t('prefs.projectNoSession')}</p>
      )}
    </div>
  )
}
