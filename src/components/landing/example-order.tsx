import { PhosphorIcon } from '@/components/icons/phosphor'
import { formatMoney, formatReadyWindow, payAtCounterLine } from '@/lib/ordering'
import { pickupCode } from '@/lib/pickup-code'

/** Stable id whose real pickup code is 7E3D, the same digits the order screen tests use. */
const EXAMPLE_ORDER_ID = '00000000-0000-4000-8000-000000007e3d'
const READY_START = '2026-12-02T12:01:00.000Z'
const READY_END = '2026-12-02T12:06:00.000Z'

/**
 * Static picture of the order-received screen. Same type, sky code card and
 * status bar as the live page, with no shop name and no polling.
 */
export function ExampleOrder() {
  const code = pickupCode(EXAMPLE_ORDER_ID)
  const ready = formatReadyWindow(READY_START, READY_END, 'Europe/Madrid')
  const pay = payAtCounterLine(265, 'EUR', 'es-ES')

  return (
    <figure className="mx-auto w-[300px] max-w-full lg:w-[360px]">
      <div className="rounded-[36px] bg-[#100e0c] p-2" aria-hidden="true">
        <div className="overflow-hidden rounded-[28px] bg-background text-foreground">
          <div className="px-5 pb-6 pt-4">
            <p className="inline-flex min-h-12 items-center gap-2 text-body-sm font-medium text-foreground">
              <PhosphorIcon name="arrow-left" className="h-[18px] w-[18px]" />
              Back to menu
            </p>
            <p className="mt-4 text-h1s text-foreground">Order received</p>
            <div className="mt-5 rounded-code bg-sky-tint p-6">
              <p className="text-eyebrow text-muted-foreground">PICKUP CODE</p>
              <p className="mt-2 text-[64px] font-semibold leading-[64px] tabular-nums text-foreground">{code}</p>
              <p className="mt-3 w-full max-w-none text-wrap text-[15px] leading-[22px] text-foreground">{pay}</p>
            </div>
            <div className="mt-3 rounded-card border border-border bg-surface-elevated p-5">
              <p className="text-h3 text-foreground">Ordered</p>
              <p className="mt-1 text-[15px] leading-5 text-muted-foreground">{ready}</p>
              <div className="mt-4 grid grid-cols-3 gap-1">
                <span className="h-1.5 overflow-hidden rounded-full bg-pill">
                  <span className="status-fill block h-full w-full origin-left bg-sky" />
                </span>
                <span className="h-1.5 rounded-full bg-pill" />
                <span className="h-1.5 rounded-full bg-pill" />
              </div>
            </div>
            <div className="mt-8">
              <p className="text-eyebrow text-on-pill">Your order</p>
              <ul className="mt-3 divide-y divide-border border-y border-border">
                <li className="py-3.5">
                  <p className="font-medium text-foreground">1 × Latte</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">Oat</p>
                </li>
              </ul>
              <div className="mt-4 flex items-baseline justify-between text-sm">
                <span className="text-muted-foreground">Total</span>
                <span className="text-xl font-medium tabular-nums text-foreground">{formatMoney(265, 'EUR', 'es-ES')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      <figcaption className="mt-4 text-center text-sm text-[#c0bab6]">Example order</figcaption>
    </figure>
  )
}
