import { ArrowUpRight } from 'lucide-react'

export interface FooterProps {
  onNavigate: (to: string) => void
}

const GITHUB_URL = 'https://github.com/LiquidatorCoder/codeturtle'

const PRODUCT_LINKS = [
  { label: 'How it works', href: '/#how-it-works' },
  { label: 'Stats & telemetry', href: '/#stats' },
  { label: 'Security model', href: '/#security' },
  { label: 'Cost comparison', href: '/#pricing' },
  { label: 'Quick install', href: '/#install' },
]

const DOCS_LINKS = [
  { label: 'Getting started', href: '/docs/getting-started' },
  { label: 'How a review works', href: '/docs/how-it-works' },
  { label: 'Configuration', href: '/docs/configuration' },
  { label: 'Providers & logins', href: '/docs/providers' },
  { label: 'Security', href: '/docs/security' },
  { label: 'Fleet & releases', href: '/docs/fleet-and-releases' },
  { label: 'Result artifact & callers', href: '/docs/result-and-callers' },
]

export function Footer({ onNavigate }: FooterProps) {
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    onNavigate(href)
  }

  return (
    <footer className="border-t border-white/[0.08] bg-[#070908]">
      <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Brand column */}
          <div className="md:col-span-5 flex flex-col gap-4">
            <a
              href="/"
              onClick={(e) => handleClick(e, '/')}
              className="inline-flex items-center gap-2.5 text-[#F4F3EE] w-fit"
            >
              <img
                src="/assets/icon.png"
                alt="CodeTurtle logo"
                width={28}
                height={28}
                className="h-7 w-7 rounded-[6px] img-frame"
              />
              <span className="text-[15px] font-semibold tracking-[-0.02em]">CodeTurtle</span>
            </a>
            <p className="max-w-sm text-sm leading-relaxed text-[#8C9690]">
              Senior-engineer pull request reviews powered by your existing Antigravity, Codex,
              Grok, and Claude subscriptions — customizable per repository in GitHub Actions.
            </p>
            <div className="flex items-center gap-4 text-xs text-[#6C7670]">
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#9EA7A2] hover:text-[#F4F3EE] transition-colors"
              >
                <span>GitHub Repository</span>
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </a>
              <a
                href={`${GITHUB_URL}/releases`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#9EA7A2] hover:text-[#F4F3EE] transition-colors"
              >
                <span>Releases</span>
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Product column */}
          <div className="md:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6C7670] mb-3.5">
              Product
            </h3>
            <ul className="flex flex-col gap-2.5 text-sm">
              {PRODUCT_LINKS.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    onClick={(e) => handleClick(e, item.href)}
                    className="text-[#9EA7A2] hover:text-[#F4F3EE] transition-colors"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Docs column */}
          <div className="md:col-span-4">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6C7670] mb-3.5">
              Documentation
            </h3>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-sm">
              {DOCS_LINKS.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    onClick={(e) => handleClick(e, item.href)}
                    className="text-[#9EA7A2] hover:text-[#F4F3EE] transition-colors"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/[0.07] pt-6 text-xs text-[#6C7670] sm:flex-row sm:items-center sm:justify-between">
          <p>
            Open source under MIT. Security rules adapted from Cloudflare&apos;s{' '}
            <a
              href="https://github.com/cloudflare/security-audit-skill"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#9EA7A2] underline decoration-white/20 underline-offset-2 hover:text-[#F4F3EE]"
            >
              security-audit skill
            </a>
            .
          </p>
          <p className="font-mono text-[11px] text-[#6C7670]">
            GitHub Actions · Python 3.10+
          </p>
        </div>
      </div>
    </footer>
  )
}
