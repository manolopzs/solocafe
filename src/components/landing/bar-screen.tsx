import { formatMoney } from '@/lib/ordering'
import { pickupCode } from '@/lib/pickup-code'

const tickets = [
  {
    id: '00000000-0000-4000-8000-000000007e3d',
    item: 'Latte',
    detail: 'Oat',
    cents: 265,
  },
  {
    id: '00000000-0000-4000-8000-00000000a41c',
    item: 'Cortado',
    detail: null,
    cents: 180,
  },
]

/** Static picture of the bar screen. No café name, no clock, no live updates. */
export function BarScreen() {
  return (
    <figure className="w-full lg:w-[640px]">
      <div
        aria-hidden="true"
        className="overflow-hidden rounded-card border border-[#fdf7f2]/10 bg-background text-foreground"
      >
        <div className="flex items-center justify-between gap-3 px-4 py-4 sm:px-5">
          <p className="text-[1.35rem] font-semibold leading-tight tracking-tight">Cocina</p>
          <p className="inline-flex h-11 items-center gap-2 rounded-full bg-surface px-3 text-sm font-medium">
            <span className="h-2 w-2 rounded-full bg-success" />
            En directo
          </p>
        </div>
        <div className="grid grid-cols-2 gap-1 px-4 sm:px-5">
          <p className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-foreground text-base font-semibold text-background">
            Pendientes <span className="tabular-nums">2</span>
          </p>
          <p className="flex min-h-12 items-center justify-center gap-2 rounded-full text-base font-semibold">
            Listos <span className="tabular-nums">0</span>
          </p>
        </div>
        <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
          {tickets.map((ticket) => (
            <article key={ticket.id} className="rounded-card border border-border bg-surface-elevated p-4">
              <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">Código</p>
              <p className="mt-1 font-sans text-5xl font-semibold leading-none tracking-[0.06em] text-foreground tabular-nums">
                {pickupCode(ticket.id)}
              </p>
              <p className="mt-3 text-lg font-semibold">Cliente</p>
              <p className="mt-2 inline-flex rounded-full bg-warning px-3 py-1 text-sm font-semibold text-warning-foreground">
                Pagar en barra · {formatMoney(ticket.cents, 'EUR', 'es-ES')}
              </p>
              <p className="mt-3 text-base font-semibold">
                1× {ticket.item}
              </p>
              {ticket.detail && <p className="text-sm text-foreground/75">{ticket.detail}</p>}
            </article>
          ))}
        </div>
      </div>
      <figcaption className="mt-3 text-sm text-[#c0bab6]">Example orders</figcaption>
    </figure>
  )
}
