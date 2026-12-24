import type { ReactNode } from 'react'
import { AlertTriangle, Info, Lightbulb, ShieldCheck } from 'lucide-react'

export type CalloutVariant = 'note' | 'tip' | 'warning' | 'security'

const CALLOUT_STYLES: Record<
  CalloutVariant,
  { container: string; iconColor: string; label: string; Icon: typeof Info }
> = {
  note: {
    container: 'bg-[#101613] shadow-[0_0_0_1px_rgba(244,243,238,0.1)]',
    iconColor: 'text-sky-400',
    label: 'Note',
    Icon: Info,
  },
  tip: {
    container: 'bg-emerald-500/[0.06] shadow-[0_0_0_1px_rgba(16,185,129,0.22)]',
    iconColor: 'text-emerald-400',
    label: 'Tip',
    Icon: Lightbulb,
  },
  warning: {
    container: 'bg-amber-500/[0.06] shadow-[0_0_0_1px_rgba(245,158,11,0.24)]',
    iconColor: 'text-amber-400',
    label: 'Warning',
    Icon: AlertTriangle,
  },
  security: {
    container: 'bg-emerald-500/[0.06] shadow-[0_0_0_1px_rgba(16,185,129,0.26)]',
    iconColor: 'text-emerald-400',
    label: 'Security',
    Icon: ShieldCheck,
  },
}

export interface CalloutProps {
  variant?: CalloutVariant
  title?: string
  children: ReactNode
  className?: string
}

export function Callout({
  variant = 'note',
  title,
  children,
  className = '',
}: CalloutProps) {
  const { container, iconColor, label, Icon } = CALLOUT_STYLES[variant]

  return (
    <div className={['rounded-xl p-4 flex gap-3.5 items-start', container, className].join(' ')}>
      <Icon className={['h-4 w-4 mt-1 shrink-0', iconColor].join(' ')} aria-hidden="true" />
      <div className="min-w-0 flex-1 text-sm leading-relaxed text-[#C6CEC9]">
        <p className="font-semibold text-[#F4F3EE] mb-1">{title ?? label}</p>
        <div>{children}</div>
      </div>
    </div>
  )
}
