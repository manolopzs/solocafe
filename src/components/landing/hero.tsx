import { ExampleOrder } from './example-order'
import { OpenCafeButton, StudentSignInLink } from './links'

export function Hero() {
  return (
    <section className="px-5 pb-20 pt-[120px] lg:flex lg:min-h-[880px] lg:items-center lg:px-12 lg:pb-16 lg:pt-[196px]">
      <div className="mx-auto grid w-full max-w-[1200px] items-center gap-0 lg:grid-cols-12 lg:gap-8">
        <div className="flex min-w-0 flex-col items-start lg:col-span-7">
          <p className="text-eyebrow text-[#bcd5e3]">IE University pilot</p>
          <h1 className="landing-display mt-3 text-[44px] font-semibold leading-[46px] text-[#fdf7f2] lg:text-[80px] lg:leading-[82px]">
            Your café, without the queue.
          </h1>
          <p className="mt-5 max-w-[40rem] text-[18px] leading-[28px] text-[#c0bab6] lg:max-w-[30ch] lg:text-[22px] lg:leading-[34px]">
            Students order ahead on their phones. Your bar sees every order on one screen. Free during the pilot.
          </p>
          <OpenCafeButton className="mt-8 lg:mt-10" />
          <StudentSignInLink className="mt-4" />
        </div>
        <div className="mt-12 min-w-0 lg:col-span-5 lg:mt-0 lg:flex lg:justify-end">
          <ExampleOrder />
        </div>
      </div>
    </section>
  )
}
