import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'

type ButtonVariant = 'primary' | 'secondary' | 'ghost'
type ButtonSize = 'sm' | 'md' | 'lg'

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-emerald-500 text-[#051811] font-semibold hover:bg-emerald-400 shadow-[0_1px_0_rgba(255,255,255,0.22)_inset,0_6px_20px_-6px_rgba(16,185,129,0.45)]',
  secondary:
    'bg-[#141A17] text-[#F4F3EE] font-medium hover:bg-[#1B231F] shadow-[0_0_0_1px_rgba(244,243,238,0.14)] hover:shadow-[0_0_0_1px_rgba(244,243,238,0.24)]',
  ghost:
    'bg-transparent text-[#9EA7A2] font-medium hover:text-[#F4F3EE] hover:bg-white/[0.05]',
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-9 min-h-[36px] px-3.5 text-sm gap-1.5 rounded-lg',
  md: 'h-10 min-h-[40px] px-4.5 text-sm gap-2 rounded-lg',
  lg: 'h-12 min-h-[48px] px-6 text-[15px] gap-2.5 rounded-xl',
}

interface BaseProps {
  variant?: ButtonVariant
  size?: ButtonSize
  children: ReactNode
  className?: string
  staticPress?: boolean
}

export type ButtonProps = BaseProps & ButtonHTMLAttributes<HTMLButtonElement>

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  staticPress = false,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={[
        'inline-flex items-center justify-center whitespace-nowrap select-none cursor-pointer',
        staticPress ? 'transition-colors duration-150' : 'pressable',
        'disabled:opacity-50 disabled:pointer-events-none',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      ].join(' ')}
      {...props}
    >
      {children}
    </button>
  )
}

export type ButtonLinkProps = BaseProps & AnchorHTMLAttributes<HTMLAnchorElement>

export function ButtonLink({
  variant = 'primary',
  size = 'md',
  className = '',
  staticPress = false,
  children,
  ...props
}: ButtonLinkProps) {
  return (
    <a
      className={[
        'inline-flex items-center justify-center whitespace-nowrap select-none cursor-pointer',
        staticPress ? 'transition-colors duration-150' : 'pressable',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      ].join(' ')}
      {...props}
    >
      {children}
    </a>
  )
}
