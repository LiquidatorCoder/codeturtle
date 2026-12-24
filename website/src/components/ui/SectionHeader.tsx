import type { ReactNode } from 'react'

export interface SectionHeaderProps {
  eyebrow?: string
  title: string
  description?: string
  align?: 'left' | 'center'
  className?: string
  action?: ReactNode
}

export function SectionHeader({
  eyebrow,
  title,
  description,
  align = 'left',
  className = '',
  action,
}: SectionHeaderProps) {
  const isCentered = align === 'center'

  return (
    <div
      className={[
        'flex flex-col gap-3',
        isCentered ? 'items-center text-center mx-auto max-w-2xl' : 'items-start max-w-2xl',
        className,
      ].join(' ')}
    >
      {eyebrow && (
        <span className="font-mono text-xs font-medium uppercase tracking-[0.16em] text-emerald-400">
          {eyebrow}
        </span>
      )}
      <h2 className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] leading-[1.12] text-[#F4F3EE]">
        {title}
      </h2>
      {description && (
        <p className="text-base sm:text-[17px] leading-relaxed text-[#9EA7A2] max-w-[62ch]">
          {description}
        </p>
      )}
      {action && <div className="pt-2">{action}</div>}
    </div>
  )
}
