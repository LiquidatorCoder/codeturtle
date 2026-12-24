import { ArrowRight, FileLock2, KeyRound, Lock, ShieldAlert, ShieldCheck, Terminal } from 'lucide-react'
import { Button, SectionHeader } from '../ui'
import { SECURITY_GUARANTEES, SITE_META } from '../../data/content'

interface SecuritySectionProps {
  onNavigate: (to: string) => void
}

const TRUST_STEPS = [
  {
    label: '1. Untrusted PR diff',
    sub: 'Trusted commenters & dispatches only',
    icon: ShieldAlert,
    highlight: false,
  },
  {
    label: '2. Base-branch rules',
    sub: 'Config & threat model from main',
    icon: FileLock2,
    highlight: false,
  },
  {
    label: '3. Read-only sandbox',
    sub: 'No network · No GITHUB_TOKEN',
    icon: Terminal,
    highlight: true,
  },
  {
    label: '4. Secret redaction',
    sub: 'Independent verifier + token scrub',
    icon: KeyRound,
    highlight: false,
  },
  {
    label: '5. Comment-only PR',
    sub: 'Ephemeral 0700 logins deleted',
    icon: ShieldCheck,
    highlight: true,
  },
] as const

export function SecuritySection({ onNavigate }: SecuritySectionProps) {
  return (
    <section
      id="security"
      className="border-b border-white/[0.06] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeader
            eyebrow="Security architecture"
            title="Built for private repos with strict trust boundaries"
            description="Every model runs inside a read-only sandbox in GitHub Actions without access to GitHub tokens, network egress, or PR-supplied agent instructions."
          />

          <div className="shrink-0">
            <Button
              variant="secondary"
              size="md"
              onClick={() => onNavigate('/docs/security')}
            >
              <Lock className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <span>Read the full security model</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {/* Visual Trust Boundary Diagram */}
        <div className="mt-12 rounded-2xl border border-white/[0.08] bg-[#0B0F0D] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-4">
            <span className="font-mono text-xs uppercase tracking-wider text-emerald-400">
              Execution isolation boundary
            </span>
            <span className="font-mono text-xs text-[#6C7670]">
              Security pass adapted from{' '}
              <a
                href={SITE_META.cloudflareSkillUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[#9EA7A2] underline decoration-white/20 underline-offset-4 transition-colors duration-150 hover:text-[#F4F3EE]"
              >
                Cloudflare security-audit-skill
              </a>
            </span>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {TRUST_STEPS.map((step, idx) => {
              const Icon = step.icon
              return (
                <div
                  key={step.label}
                  className={[
                    'relative flex flex-col justify-between rounded-xl p-4',
                    step.highlight
                      ? 'bg-emerald-500/[0.08] ring-1 ring-emerald-500/30'
                      : 'bg-[#0E1210] ring-1 ring-white/[0.07]',
                  ].join(' ')}
                >
                  <div className="flex items-center justify-between">
                    <Icon
                      className={[
                        'h-4 w-4',
                        step.highlight ? 'text-emerald-400' : 'text-[#9EA7A2]',
                      ].join(' ')}
                      aria-hidden="true"
                    />
                    {idx < TRUST_STEPS.length - 1 && (
                      <ArrowRight
                        className="hidden h-3.5 w-3.5 text-[#4C5650] lg:block"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div className="mt-3">
                    <div className="text-sm font-semibold text-[#F4F3EE]">
                      {step.label}
                    </div>
                    <div className="mt-1 font-mono text-[11px] leading-snug text-[#8C9690]">
                      {step.sub}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* 6 concrete security guarantees */}
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {SECURITY_GUARANTEES.map((item) => (
            <div
              key={item.title}
              className="surface-card flex flex-col justify-between rounded-2xl p-6"
            >
              <div>
                <h3 className="text-[15px] font-semibold text-[#F4F3EE]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#9EA7A2]">
                  {item.detail}
                </p>
              </div>
              <div className="mt-4 rounded-lg bg-[#080A09] px-3 py-2 font-mono text-[11px] leading-relaxed text-emerald-300/90 ring-1 ring-white/[0.06] break-words">
                {item.enforcement}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
