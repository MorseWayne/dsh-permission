import type { LocaleKey } from '../i18n.ts'
import { MAX_TRUSTED_DIRS } from '../state.ts'
import type { TrustedDir, TrustedDirMode } from '../types.ts'

export interface TrustedDirsSectionProps {
  idPrefix: string
  dirs: readonly TrustedDir[]
  newPath: string
  newMode: TrustedDirMode
  error: string | null
  disabled: boolean
  t: (key: LocaleKey, params?: Record<string, string | number>) => string
  onNewPathChange: (value: string) => void
  onNewModeChange: (mode: TrustedDirMode) => void
  onAdd: () => void
  onModeChange: (index: number, mode: TrustedDirMode) => void
  onRemove: (index: number) => void
}

export function TrustedDirsSection({
  idPrefix,
  dirs,
  newPath,
  newMode,
  error,
  disabled,
  t,
  onNewPathChange,
  onNewModeChange,
  onAdd,
  onModeChange,
  onRemove,
}: TrustedDirsSectionProps) {
  const inputId = `${idPrefix}-trusted-dir-input`
  const titleId = `${idPrefix}-trusted-dirs-title`
  const atLimit = dirs.length >= MAX_TRUSTED_DIRS

  return (
    <section className="dp-section dp-section-divider" aria-labelledby={titleId}>
      <div className="dp-section-head">
        <h3 className="dp-section-title" id={titleId}>
          {t('trustedDirs.title')}
        </h3>
        <p className="dp-section-desc">{t('trustedDirs.desc')}</p>
      </div>

      {dirs.length === 0 ? (
        <p className="dp-empty-note">{t('trustedDirs.empty')}</p>
      ) : (
        <ul className="dp-dir-list">
          {dirs.map((dir, index) => (
            <li key={`${dir.path}-${index}`} className="dp-dir-item">
              <span className="dp-dir-path dp-mono">{dir.path}</span>
              <div className="dp-dir-actions">
                <div className="dp-seg" role="group" aria-label={t('trustedDirs.modeLabel')}>
                  <button
                    type="button"
                    className="dp-seg-btn"
                    disabled={disabled}
                    aria-pressed={dir.mode === 'read'}
                    onClick={() => onModeChange(index, 'read')}
                  >
                    {t('trustedDirs.modeRead')}
                  </button>
                  <button
                    type="button"
                    className="dp-seg-btn"
                    disabled={disabled}
                    aria-pressed={dir.mode === 'write'}
                    onClick={() => onModeChange(index, 'write')}
                  >
                    {t('trustedDirs.modeWrite')}
                  </button>
                </div>
                <button
                  type="button"
                  className="dp-btn dp-btn-ghost"
                  disabled={disabled}
                  onClick={() => onRemove(index)}
                >
                  {t('trustedDirs.remove')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="dp-dir-add">
        <input
          id={inputId}
          type="text"
          className="dp-input dp-mono"
          value={newPath}
          aria-label={t('trustedDirs.pathLabel')}
          placeholder={t('trustedDirs.pathPlaceholder')}
          disabled={disabled || atLimit}
          onChange={(e) => onNewPathChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              onAdd()
            }
          }}
        />
        <div className="dp-seg" role="group" aria-label={t('trustedDirs.modeLabel')}>
          <button
            type="button"
            className="dp-seg-btn"
            disabled={disabled || atLimit}
            aria-pressed={newMode === 'read'}
            onClick={() => onNewModeChange('read')}
          >
            {t('trustedDirs.modeRead')}
          </button>
          <button
            type="button"
            className="dp-seg-btn"
            disabled={disabled || atLimit}
            aria-pressed={newMode === 'write'}
            onClick={() => onNewModeChange('write')}
          >
            {t('trustedDirs.modeWrite')}
          </button>
        </div>
        <button
          type="button"
          className="dp-btn"
          disabled={disabled || atLimit}
          onClick={onAdd}
        >
          {t('trustedDirs.add')}
        </button>
      </div>

      {error ? (
        <p className="dp-field-error" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  )
}
