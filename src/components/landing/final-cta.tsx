import { WaitlistForm } from './waitlist-form'
import { OpenCafeButton, StudentSignInLink } from './links'

export function FinalCTA() {
  return (
    <section className="relative px-5 py-20 lg:px-12 lg:py-32">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[460px]"
      >
        <div
          className="mx-auto h-full w-full max-w-[720px]"
          style={{
            background:
              'radial-gradient(ellipse at center, rgb(188 213 227 / .28) 0%, transparent 68%)',
          }}
        />
      </div>
      <div className="relative mx-auto max-w-[880px]">
        <div className="landing-glass relative flex flex-col items-center rounded-[var(--landing-glass-radius-sheet)] px-6 py-8 text-center text-[color:var(--landing-glass-text)] lg:px-16 lg:py-20">
          <h2 className="landing-display text-[40px] font-medium leading-[44px] text-[color:var(--landing-glass-text)] lg:text-[56px] lg:leading-[60px]">
            Open your café for free.
          </h2>
          <p className="mx-auto mt-4 max-w-[36rem] text-[17px] leading-[26px] text-[#c0bab6] lg:text-[20px] lg:leading-[30px]">
            You set up the menu yourself. All you need is a browser on a phone, tablet or computer.
          </p>
          <OpenCafeButton className="mt-8" />
          <StudentSignInLink className="mt-4" />
        </div>
      </div>
    </section>
  )
}

export function LaunchWaitlist() {
  return (
    <div data-landing-waitlist className="px-5 pb-20 lg:px-12 lg:pb-28">
      <div className="mx-auto max-w-[560px] text-center">
        <h2 className="font-sans text-[18px] font-semibold leading-7 text-[#fdf7f2]">
          Get notified when the app launches.
        </h2>
        <WaitlistForm />
      </div>
    </div>
  )
}
