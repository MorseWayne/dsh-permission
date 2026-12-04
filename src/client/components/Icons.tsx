import type { Scenario } from '../types.ts'

export interface IconProps {
  size?: number
  className?: string
}

export function AllowIcon({ size = 15, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden={true}
      className={className}
    >
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M5.4 8.2L7.2 10L10.8 6.2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function ReviewIcon({ size = 15, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden={true}
      className={className}
    >
      <path
        d="M8 2.25L9.45 6.55L13.75 8L9.45 9.45L8 13.75L6.55 9.45L2.25 8L6.55 6.55L8 2.25Z"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function AskIcon({ size = 15, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden={true}
      className={className}
    >
      <path
        d="M2.75 8a5.25 5.25 0 1 1 2.2 4.28L2.5 13.25l.88-2.32A5.22 5.22 0 0 1 2.75 8Z"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinejoin="round"
      />
      <path
        d="M6.65 6.55a1.4 1.4 0 1 1 2.05 1.24c-.5.26-.7.5-.7 1.01"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
      <circle cx="8" cy="10.75" r="0.75" fill="currentColor" />
    </svg>
  )
}

export function DenyIcon({ size = 15, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden={true}
      className={className}
    >
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M4.2 11.8L11.8 4.2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function ScenarioIcon({
  scenario,
  size = 15,
  className,
}: IconProps & { scenario: Scenario }) {
  if (scenario === 'balanced') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden={true}
        className={className}
      >
        <path
          d="M8 2.5v11M4.75 13.5h6.5M3.25 5.5h9.5"
          stroke="currentColor"
          strokeWidth="1.45"
          strokeLinecap="round"
        />
        <path
          d="M4.25 5.5L2.75 9a1.85 1.85 0 0 0 3 0L4.25 5.5ZM11.75 5.5L10.25 9a1.85 1.85 0 0 0 3 0l-1.5-3.5Z"
          stroke="currentColor"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
      </svg>
    )
  }
  if (scenario === 'multi') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden={true}
        className={className}
      >
        <rect
          x="2.25"
          y="3.25"
          width="7.25"
          height="6.25"
          rx="1.4"
          stroke="currentColor"
          strokeWidth="1.45"
        />
        <path
          d="M6.5 9.5v2.25c0 .77.63 1.4 1.4 1.4h4.45c.77 0 1.4-.63 1.4-1.4V7.9c0-.77-.63-1.4-1.4-1.4H9.5"
          stroke="currentColor"
          strokeWidth="1.45"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )
  }
  if (scenario === 'strict') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden={true}
        className={className}
      >
        <path
          d="M8 2.25L13 4.1v3.75c0 3.05-2.08 5.25-5 6.05-2.92-.8-5-3-5-6.05V4.1L8 2.25Z"
          stroke="currentColor"
          strokeWidth="1.45"
          strokeLinejoin="round"
        />
        <path
          d="M8 6.5v2.5"
          stroke="currentColor"
          strokeWidth="1.45"
          strokeLinecap="round"
        />
      </svg>
    )
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden={true}
      className={className}
    >
      <path
        d="M9 2.25L4 8.75h4l-1 5 5-6.5H8l1-5Z"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function SlidersIcon({ size = 14, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden={true}
      className={className}
    >
      <path
        d="M2.5 4.5h7M12 4.5h1.5M2.5 8h2M7 8h6.5M2.5 11.5h5.5M10.5 11.5h3"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
      />
      <circle cx="10.75" cy="4.5" r="1.25" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="5.75" cy="8" r="1.25" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="9.25" cy="11.5" r="1.25" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  )
}

export function ChevronIcon({ size = 14, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden={true}
      className={className}
    >
      <path
        d="M4.25 6.25L8 10l3.75-3.75"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function RefreshIcon({ size = 14, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden={true}
      className={className}
    >
      <path
        d="M13 8a5 5 0 1 1-1.35-3.42M13 3.25v2.25h-2.25"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function CheckIcon({ size = 14, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden={true}
      className={className}
    >
      <path
        d="M3.5 8.4L6.6 11.5L12.6 4.75"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function AlertIcon({ size = 14, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden={true}
      className={className}
    >
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.45" />
      <path
        d="M8 5.2v3.3"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="8" cy="10.9" r="0.8" fill="currentColor" />
    </svg>
  )
}

export function InfoIcon({ size = 14, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden={true}
      className={className}
    >
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.45" />
      <path
        d="M8 7.5v3.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="8" cy="5.2" r="0.8" fill="currentColor" />
    </svg>
  )
}
