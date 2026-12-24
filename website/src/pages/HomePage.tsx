import { HeroSection } from '../components/landing/HeroSection'
import { CostComparisonSection } from '../components/landing/CostComparisonSection'
import { PipelineSection } from '../components/landing/PipelineSection'
import { PrShowcaseSection } from '../components/landing/PrShowcaseSection'
import { StatsSection } from '../components/landing/StatsSection'
import { SecuritySection } from '../components/landing/SecuritySection'
import { InstallSection } from '../components/landing/InstallSection'
import { FeaturesAndCtaSection } from '../components/landing/FeaturesAndCtaSection'

export interface HomePageProps {
  onNavigate: (to: string) => void
}

export function HomePage({ onNavigate }: HomePageProps) {
  return (
    <div className="flex flex-col">
      <HeroSection onNavigate={onNavigate} />
      <CostComparisonSection />
      <PipelineSection />
      <PrShowcaseSection />
      <StatsSection />
      <SecuritySection onNavigate={onNavigate} />
      <InstallSection onNavigate={onNavigate} />
      <FeaturesAndCtaSection onNavigate={onNavigate} />
    </div>
  )
}
