import type { ReactNode } from 'react'

export type BadgeVariant =
  | 'default'
  | 'accent'
  | 'subtle'
  | 'blocker'
  | 'major'
  | 'minor'
  | 'info'

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  default: 'bg-[#141A17] text-[#D7DCD8] ring-1 ring-inset ring-white/10',
  accent: 'bg-emerald-500/12 text-emerald-300 ring-1 ring-inset ring-emerald-500/30',
  subtle: 'bg-white/[0.04] text-[#9EA7A2] ring-1 ring-inset ring-white/[0.08]',
  blocker: 'bg-rose-500/12 text-rose-300 ring-1 ring-inset ring-rose-500/30',
  major: 'bg-amber-500/12 text-amber-300 ring-1 ring-inset ring-amber-500/30',
  minor: 'bg-yellow-500/10 text-yellow-200 ring-1 ring-inset ring-yellow-500/25',
  info: 'bg-sky-500/12 text-sky-300 ring-1 ring-inset ring-sky-500/25',
}

export interface BadgeProps {
  variant?: BadgeVariant
  children: ReactNode
  className?: string
  mono?: boolean
}

export function Badge({
  variant = 'default',
  children,
  className = '',
  mono = false,
}: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium leading-none',
        mono ? 'font-mono' : '',
        BADGE_CLASSES[variant],
        className,
      ].join(' ')}
    >
      {children}
    </span>
  )
}
