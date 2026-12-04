import { en, formatMessage, LOCALE_NS, readCurrentLocale, zh } from './i18n.ts'
import { TieredApprovalIcon } from './icon.tsx'
import { createSettingsSectionComponent } from './section.tsx'
import type { ClientLocaleServiceLike, ClientPluginContextLike } from './types.ts'

export const SETTINGS_SECTION_ID = 'dsh-permission'
export const SETTINGS_SECTION_ORDER = 32

export const name = 'dsh-permission-client'
export const inject = ['slots', 'locale'] as const

function resolveLocaleService(ctx: ClientPluginContextLike): ClientLocaleServiceLike | undefined {
  // On Cordis contexts always use ctx.get('locale') — never touch ctx.locale directly
  // without guaranteed fiber injection, because Cordis throws on uninjected property access.
  if (typeof ctx.get === 'function') {
    return ctx.get('locale') as ClientLocaleServiceLike | undefined
  }
  return ctx.locale
}

function registerLocaleDictionaries(
  ctx: ClientPluginContextLike,
  localeService: ClientLocaleServiceLike | undefined,
): void {
  if (!localeService?.register) return
  const register = () => {
    try {
      return localeService.register!(LOCALE_NS, { zh, en })
    } catch {
      const disposeZh = localeService.register!(LOCALE_NS, 'zh', zh)
      const disposeEn = localeService.register!(LOCALE_NS, 'en', en)
      return () => {
        disposeZh?.()
        disposeEn?.()
      }
    }
  }
  if (typeof ctx.effect === 'function') {
    ctx.effect(register, 'dsh-permission: locale dictionaries')
  } else {
    register()
  }
}

export function apply(ctx: ClientPluginContextLike): void {
  const localeService = resolveLocaleService(ctx)
  registerLocaleDictionaries(ctx, localeService)

  const Section = createSettingsSectionComponent({ localeService })
  const label = () => formatMessage(readCurrentLocale(localeService), 'nav.title')

  const registerSection = () =>
    ctx.slots.inject('settings.section', () =>
      ctx.slots.register(
        {
          name: 'settings.section',
          id: SETTINGS_SECTION_ID,
          order: SETTINGS_SECTION_ORDER,
          label,
        },
        Section,
      ),
    )

  const registerIcon = () =>
    ctx.slots.inject('settings.section.icon', () =>
      ctx.slots.register(
        {
          name: 'settings.section.icon',
          id: SETTINGS_SECTION_ID,
        },
        TieredApprovalIcon,
      ),
    )

  if (typeof ctx.effect === 'function') {
    ctx.effect(registerSection, 'dsh-permission: settings.section')
    ctx.effect(registerIcon, 'dsh-permission: settings.section.icon')
  } else {
    registerSection()
    registerIcon()
  }
}

export { createSettingsSectionComponent } from './section.tsx'
export { TieredApprovalIcon } from './icon.tsx'
export { ScenarioSelector } from './components/ScenarioSelector.tsx'
export { ReviewerSection } from './components/ReviewerSection.tsx'
export { TrustedDirsSection } from './components/TrustedDirsSection.tsx'
export { PreferencesSection } from './components/PreferencesSection.tsx'
export { GrantsSection } from './components/GrantsSection.tsx'
export { AuditSection } from './components/AuditSection.tsx'
export { createSettingsClient, SETTINGS_ENDPOINT, SettingsApiError } from './api.ts'
export {
  applyModelSelection,
  createDraftFromView,
  isDraftDirty,
  selectActiveSessionId,
  validateNewTrustedDir,
} from './state.ts'
