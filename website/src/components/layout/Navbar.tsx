import { useEffect, useState } from 'react'
import { ArrowUpRight, BookOpen, Menu, X } from 'lucide-react'
import { ButtonLink } from '../ui/Button'

export interface NavbarProps {
  currentPath: string
  onNavigate: (to: string) => void
}

const GITHUB_URL = 'https://github.com/LiquidatorCoder/codeturtle'

const NAV_LINKS = [
  { label: 'How it works', href: '/#how-it-works' },
  { label: 'Stats', href: '/#stats' },
  { label: 'Security', href: '/#security' },
  { label: 'Cost', href: '/#pricing' },
  { label: 'Docs', href: '/docs' },
]

export function Navbar({ currentPath, onNavigate }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const isDocs = currentPath.startsWith('/docs')

  useEffect(() => {
    if (!mobileOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mobileOpen])

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    setMobileOpen(false)
    onNavigate(href)
  }

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-white/[0.07] bg-[#080A09]/85 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <a
          href="/"
          onClick={(e) => handleLinkClick(e, '/')}
          className="inline-flex items-center gap-2.5 text-[#F4F3EE] focus-visible:rounded-lg"
        >
          <img
            src="/assets/icon.png"
            alt="CodeTurtle logo"
            width={30}
            height={30}
            className="h-[30px] w-[30px] rounded-[7px] img-frame shrink-0"
          />
          <span className="text-[15px] font-semibold tracking-[-0.02em] whitespace-nowrap">
            CodeTurtle
          </span>
        </a>

        {/* Desktop Nav */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
          {NAV_LINKS.map((item) => {
            const active = item.href === '/docs' && isDocs
            return (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => handleLinkClick(e, item.href)}
                className={[
                  'inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors duration-150',
                  active
                    ? 'bg-white/[0.07] text-[#F4F3EE]'
                    : 'text-[#9EA7A2] hover:text-[#F4F3EE] hover:bg-white/[0.04]',
                ].join(' ')}
              >
                {item.label}
              </a>
            )
          })}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden md:flex items-center gap-2.5">
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-[#9EA7A2] hover:text-[#F4F3EE] hover:bg-white/[0.05] transition-colors duration-150 whitespace-nowrap"
          >
            <span>GitHub</span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
          </a>
          <ButtonLink
            href="/#install"
            size="sm"
            onClick={(e) => handleLinkClick(e, '/#install')}
          >
            Install
          </ButtonLink>
        </div>

        {/* Mobile menu button */}
        <div className="flex items-center gap-2 md:hidden">
          <ButtonLink
            href="/docs"
            variant="ghost"
            size="sm"
            onClick={(e) => handleLinkClick(e, '/docs')}
            className="px-2.5"
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span>Docs</span>
          </ButtonLink>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#D7DCD8] hover:bg-white/[0.06] cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="md:hidden border-b border-white/[0.08] bg-[#0B0F0D] px-4 pb-5 pt-3 shadow-2xl">
          <nav aria-label="Mobile" className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => {
              const active = item.href === '/docs' && isDocs
              return (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleLinkClick(e, item.href)}
                  className={[
                    'flex h-11 items-center rounded-lg px-3 text-[15px] font-medium transition-colors',
                    active
                      ? 'bg-white/[0.07] text-[#F4F3EE]'
                      : 'text-[#9EA7A2] hover:bg-white/[0.04] hover:text-[#F4F3EE]',
                  ].join(' ')}
                >
                  {item.label}
                </a>
              )
            })}
          </nav>
          <div className="mt-4 flex flex-col gap-2.5 border-t border-white/[0.08] pt-4">
            <ButtonLink
              href="/#install"
              size="md"
              className="w-full"
              onClick={(e) => handleLinkClick(e, '/#install')}
            >
              Install CodeTurtle
            </ButtonLink>
            <ButtonLink
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              variant="secondary"
              size="md"
              className="w-full"
            >
              <span>View on GitHub</span>
              <ArrowUpRight className="h-4 w-4 opacity-70" aria-hidden="true" />
            </ButtonLink>
          </div>
        </div>
      )}
    </header>
  )
}
