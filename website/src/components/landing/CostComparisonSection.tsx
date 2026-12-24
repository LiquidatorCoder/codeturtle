import { useState } from 'react'
import {
  Check,
  Handshake,
  Repeat,
  Server,
  Shield,
  Target,
  Wallet,
  X,
} from 'lucide-react'
import { Badge, SectionHeader } from '../ui'
import { COST_COMPARISON, VALUE_PROPS } from '../../data/content'
import type { ValueProp } from '../../data/content'

const ICON_MAP: Record<ValueProp['icon'], typeof Wallet> = {
  wallet: Wallet,
  target: Target,
  repeat: Repeat,
  shield: Shield,
  server: Server,
  handshake: Handshake,
}

function formatUsd(amount: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount)
}

export function CostComparisonSection() {
  const [seats, setSeats] = useState<number>(COST_COMPARISON.defaultSeats)
  const [saasSeatPrice, setSaasSeatPrice] = useState<number>(
    COST_COMPARISON.saasPricePerSeatMonthly[1]?.price ?? 24,
  )

  const saasMonthly = seats * saasSeatPrice
  const saasAnnual = saasMonthly * 12
  const fillPct =
    ((seats - COST_COMPARISON.minSeats) /
      (COST_COMPARISON.maxSeats - COST_COMPARISON.minSeats)) *
    100

  return (
    <section id="pricing" className="border-b border-white/[0.06] py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <SectionHeader
          title={COST_COMPARISON.title}
          description={COST_COMPARISON.subtitle}
        />

        {/* Asymmetric 5/7 split: Interactive Estimator + Direct Comparison */}
        <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Interactive team-size savings estimator */}
          <div className="surface-elevated rounded-2xl p-6 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-[#F4F3EE]">
                Seat-fee savings estimator
              </h3>
              <Badge variant="accent" mono>
                $0 / seat
              </Badge>
            </div>

            {/* Team size slider */}
            <div className="mt-6">
              <div className="flex items-baseline justify-between">
                <label
                  htmlFor="team-seats-slider"
                  className="text-sm font-medium text-[#9EA7A2]"
                >
                  Engineering team size
                </label>
                <span className="font-mono text-2xl font-semibold text-[#F4F3EE] tabular-nums">
                  {seats}{' '}
                  <span className="text-xs font-normal text-[#6C7670]">
                    {seats === 1 ? 'engineer' : 'engineers'}
                  </span>
                </span>
              </div>

              <div className="relative mt-4 flex items-center py-2">
                <input
                  id="team-seats-slider"
                  type="range"
                  min={COST_COMPARISON.minSeats}
                  max={COST_COMPARISON.maxSeats}
                  value={seats}
                  onChange={(e) => setSeats(Number(e.target.value))}
                  aria-label="Engineering team size"
                  style={{
                    background: `linear-gradient(to right, #10B981 0%, #10B981 ${fillPct}%, rgba(244,243,238,0.12) ${fillPct}%, rgba(244,243,238,0.12) 100%)`,
                  }}
                  className="h-1.5 w-full cursor-pointer appearance-none rounded-full accent-emerald-400"
                />
              </div>

              <div className="flex justify-between font-mono text-[11px] text-[#6C7670] tabular-nums">
                <span>{COST_COMPARISON.minSeats}</span>
                <span>25</span>
                <span>50</span>
                <span>75</span>
                <span>{COST_COMPARISON.maxSeats}</span>
              </div>
            </div>

            {/* SaaS rate selector */}
            <div className="mt-6">
              <span className="block text-xs font-medium text-[#9EA7A2]">
                Typical AI PR review SaaS benchmark
              </span>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {COST_COMPARISON.saasPricePerSeatMonthly.map((opt) => {
                  const selected = saasSeatPrice === opt.price
                  return (
                    <button
                      key={opt.price}
                      type="button"
                      onClick={() => setSaasSeatPrice(opt.price)}
                      className={[
                        'pressable min-h-[40px] rounded-lg px-3 py-2 font-mono text-xs font-medium cursor-pointer tabular-nums',
                        selected
                          ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/40'
                          : 'bg-[#0E1210] text-[#9EA7A2] ring-1 ring-white/[0.08] hover:text-[#F4F3EE]',
                      ].join(' ')}
                    >
                      {opt.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Readout */}
            <div className="mt-6 space-y-3 border-t border-white/[0.08] pt-5">
              <div className="flex items-baseline justify-between text-sm">
                <span className="text-[#9EA7A2]">Typical per-seat SaaS</span>
                <span className="font-mono text-[#D7DCD8] tabular-nums">
                  {formatUsd(saasMonthly)}/mo{' '}
                  <span className="text-xs text-[#6C7670]">
                    ({formatUsd(saasAnnual)}/yr)
                  </span>
                </span>
              </div>

              <div className="flex items-baseline justify-between text-sm">
                <span className="text-[#9EA7A2]">CodeTurtle seat fees</span>
                <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                  $0/mo
                </span>
              </div>

              <div className="mt-3 flex items-baseline justify-between rounded-xl bg-emerald-500/[0.08] px-4 py-3 ring-1 ring-emerald-500/25">
                <span className="text-sm font-medium text-[#F4F3EE]">
                  SaaS fees avoided
                </span>
                <span className="font-mono text-xl font-semibold text-emerald-300 tabular-nums">
                  {formatUsd(saasAnnual)}
                  <span className="text-xs font-normal text-emerald-400/80">/yr</span>
                </span>
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[#6C7670]">
              {COST_COMPARISON.note}
            </p>
          </div>

          {/* Structured comparison table */}
          <div className="surface-card overflow-hidden rounded-2xl lg:col-span-7">
            <div className="overflow-x-auto thin-scrollbar">
              <table className="w-full min-w-[480px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-[#101512]">
                    <th className="px-5 py-3.5 font-mono text-xs font-medium uppercase tracking-wider text-[#6C7670]">
                      Dimension
                    </th>
                    <th className="px-5 py-3.5 font-mono text-xs font-medium uppercase tracking-wider text-emerald-400">
                      CodeTurtle
                    </th>
                    <th className="px-5 py-3.5 font-mono text-xs font-medium uppercase tracking-wider text-[#9EA7A2]">
                      Typical SaaS bot
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {COST_COMPARISON.rows.map((row) => (
                    <tr
                      key={row.dimension}
                      className="transition-colors duration-150 hover:bg-white/[0.02]"
                    >
                      <td className="px-5 py-4 font-medium text-[#F4F3EE]">
                        {row.dimension}
                      </td>
                      <td className="px-5 py-4 text-[#D7DCD8]">
                        <span className="inline-flex items-start gap-2">
                          <Check
                            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                            aria-hidden="true"
                          />
                          <span>{row.codeturtle}</span>
                        </span>
                      </td>
                      <td className="px-5 py-4 text-[#8C9690]">
                        <span className="inline-flex items-start gap-2">
                          <X
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#6C7670]"
                            aria-hidden="true"
                          />
                          <span>{row.typicalSaas}</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Architectural hairline grid of 6 core value props (not floating cards) */}
        <div className="mt-14 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B0F0D]">
          <div className="grid grid-cols-1 divide-y divide-white/[0.07] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3">
            {VALUE_PROPS.map((prop, index) => {
              const Icon = ICON_MAP[prop.icon]
              return (
                <div
                  key={prop.id}
                  className={[
                    'p-6 sm:p-7',
                    index % 3 !== 2 ? 'lg:border-r lg:border-white/[0.07]' : '',
                    index < 3 ? 'lg:border-b lg:border-white/[0.07]' : '',
                    index % 2 === 0 ? 'sm:border-r sm:border-white/[0.07] lg:border-r' : '',
                    index < 4 ? 'sm:border-b sm:border-white/[0.07]' : '',
                  ].join(' ')}
                >
                  <div className="flex items-center gap-2.5 text-emerald-400">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <h3 className="text-[15px] font-semibold text-[#F4F3EE]">
                      {prop.title}
                    </h3>
                  </div>
                  <p className="mt-2.5 text-sm font-medium text-[#D7DCD8]">
                    {prop.summary}
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#8C9690]">
                    {prop.detail}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
