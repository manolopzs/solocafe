import Link from 'next/link'
import { BarScreen } from './bar-screen'

const ticks = [
  'Orders land on your bar screen instantly',
  'You set the menu and how many orders per slot',
  'Customers pay at the counter',
]

export function ForCafes() {
  return (
    <section id="for-cafes" className="scroll-mt-24 px-5 py-20 lg:px-12 lg:py-32">
      <div className="mx-auto grid max-w-[1200px] items-center gap-10 lg:grid-cols-12 lg:gap-8">
        <div className="min-w-0 lg:col-span-5">
          <p className="text-eyebrow text-[#bcd5e3]">For cafés</p>
          <h2 className="landing-display mt-3 text-[32px] font-medium leading-[36px] text-[#fdf7f2] lg:text-[56px] lg:leading-[60px]">
            More orders. Less chaos.
          </h2>
          <p className="mt-4 text-[17px] leading-[26px] text-[#c0bab6] lg:text-[20px] lg:leading-[30px]">
            Customers order ahead. Your bar sees every order on one screen, in real time.
          </p>
          <ul className="mt-8 space-y-3">
            {ticks.map((text) => (
              <li key={text} className="flex items-start gap-3">
                <Tick />
                <span className="text-[16px] leading-[24px] text-[#fdf7f2]">{text}</span>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-[16px] leading-[24px] text-[#c0bab6]">
            Free during the pilot. No monthly fee, no commission.
          </p>
          <Link
            href="/demo/kds"
            className="mt-4 inline-flex min-h-11 items-center text-base font-medium text-[#fdf7f2] underline-offset-4 hover:underline"
          >
            See the bar screen →
          </Link>
        </div>
        <div className="min-w-0 lg:col-span-7 lg:flex lg:justify-end">
          <BarScreen />
        </div>
      </div>
    </section>
  )
}

function Tick() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" className="mt-0.5 shrink-0 text-[#bcd5e3]">
      <path
        d="M4 10.5 8.2 14.5 16 5.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
