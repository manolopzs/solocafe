import { FloatingNav } from '@/components/landing/nav'
import { Hero } from '@/components/landing/hero'
import { HowItWorks } from '@/components/landing/how-it-works'
import { ForCafes } from '@/components/landing/for-cafes'
import { FinalCTA, LaunchWaitlist } from '@/components/landing/final-cta'
import { Footer } from '@/components/landing/footer'

export default function Home() {
  return (
    <main
      lang="en"
      data-theme="dark"
      className="landing-page flex flex-1 flex-col bg-[#241d1a] font-sans text-[#fdf7f2]"
    >
      <FloatingNav />
      <div className="landing-fade-up">
        <Hero />
        <HowItWorks />
        <ForCafes />
        <FinalCTA />
        <LaunchWaitlist />
        <Footer />
      </div>
    </main>
  )
}
