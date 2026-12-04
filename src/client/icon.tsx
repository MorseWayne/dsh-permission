import type { SettingsSectionIconSlotProps } from './types.ts'

/**
 * Navigation icon for the `settings.section.icon` slot.
 * Echoes the package's three-tier stepped gate motif from icon.svg while
 * adapting to DSH's light/dark navigation states via currentColor and theme tokens.
 */
export function TieredApprovalIcon({ size = 16, active = false }: SettingsSectionIconSlotProps) {
  const strokeWidth = active ? 2.4 : 2.1
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden={true}
      style={{
        display: 'block',
        flexShrink: 0,
        color: active ? 'var(--dsw-alias-brand-primary, currentColor)' : 'currentColor',
      }}
    >
      <path
        d="M5 17.5V7.5a2 2 0 0 1 2-2h6.5M8.5 17.5v-5a2 2 0 0 1 2-2h5.5M12 17.5v-1.2a2 2 0 0 1 2-2h4"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={18}
        cy={5.5}
        r={active ? 2.1 : 1.75}
        fill={active ? 'var(--dsw-alias-brand-primary, currentColor)' : 'currentColor'}
        opacity={active ? 1 : 0.72}
      />
    </svg>
  )
}
