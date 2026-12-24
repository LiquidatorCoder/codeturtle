import type { ReactNode } from 'react'

export interface TerminalWindowProps {
  title?: string
  rightSlot?: ReactNode
  children: ReactNode
  className?: string
}

export function TerminalWindow({
  title = 'terminal',
  rightSlot,
  children,
  className = '',
}: TerminalWindowProps) {
  return (
    <div
      className={[
        'overflow-hidden rounded-2xl bg-[#0B0F0D] shadow-[0_0_0_1px_rgba(244,243,238,0.1),0_20px_50px_-20px_rgba(0,0,0,0.8)]',
        className,
      ].join(' ')}
    >
      <div className="flex items-center justify-between border-b border-white/[0.07] bg-[#101613] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" aria-hidden="true" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" aria-hidden="true" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" aria-hidden="true" />
          <span className="ml-2 font-mono text-xs text-[#8C9690]">{title}</span>
        </div>
        {rightSlot ? <div className="flex items-center gap-2">{rightSlot}</div> : null}
      </div>
      <div className="overflow-x-auto thin-scrollbar p-4 sm:p-5 font-mono text-[13px] leading-6 text-[#E6E8E4] tabular-nums">
        {children}
      </div>
    </div>
  )
}
