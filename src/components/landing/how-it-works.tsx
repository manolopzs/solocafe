const steps = [
  {
    title: 'Discover',
    description: 'Find your café and see the menu.',
  },
  {
    title: 'Order',
    description: 'Choose your drink and a pickup time. The café gets it instantly.',
  },
  {
    title: 'Pick up',
    description: 'When it says Ready, show your code and pay at the counter.',
  },
]

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-24 px-5 py-20 lg:px-12 lg:py-32">
      <div className="mx-auto max-w-[1200px]">
        <p className="text-eyebrow text-[#bcd5e3]">How it works</p>
        <h2 className="landing-display mt-3 text-[32px] font-medium leading-[36px] text-[#fdf7f2] lg:text-[56px] lg:leading-[60px]">
          Three steps. No queue.
        </h2>
        <ol className="mt-8 grid gap-3 lg:mt-12 lg:grid-cols-3 lg:gap-6">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="rounded-card border border-[#fdf7f2]/10 bg-[#312a27] p-6 lg:p-8"
            >
              <p className="text-[48px] leading-none tabular-nums text-[#bcd5e3] lg:text-[64px]">
                0{index + 1}
              </p>
              <h3 className="mt-4 text-[22px] font-semibold leading-[28px] text-[#fdf7f2] lg:text-[24px] lg:leading-[30px]">
                {step.title}
              </h3>
              <p className="mt-2 text-[16px] leading-[24px] text-[#c0bab6] lg:text-[18px] lg:leading-[28px]">
                {step.description}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
