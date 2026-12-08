'use client'

import { useState } from 'react'
import { updateShopControls } from '@/server/actions/shops'

const PREP_PRESETS = [5, 10, 15, 20] as const
const PREP_STEP = 5
const PREP_MAX = 120

export function OwnerControls({
  shopId,
  slug,
  acceptingPickup,
  prepMinutes,
}: {
  shopId: string
  slug: string
  acceptingPickup: boolean
  prepMinutes: number
}) {
  const [accepting, setAccepting] = useState(acceptingPickup)
  const [minutes, setMinutes] = useState(prepMinutes)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function persist(
    patch: { accepting_pickup?: boolean; prep_time_buffer_minutes?: number },
    rollback: () => void,
  ) {
    setError(null)
    setPending(true)
    try {
      await updateShopControls(shopId, slug, patch)
    } catch {
      rollback()
      setError("Couldn't save. Try again.")
    } finally {
      setPending(false)
    }
  }

  function toggleOrders() {
    const next = !accepting
    setAccepting(next)
    void persist({ accepting_pickup: next }, () => setAccepting(!next))
  }

  function chooseMinutes(next: number) {
    const clamped = Math.min(PREP_MAX, Math.max(0, next))
    if (clamped === minutes) return
    const previous = minutes
    setMinutes(clamped)
    void persist({ prep_time_buffer_minutes: clamped }, () => setMinutes(previous))
  }

  return (
    <section
      aria-label="Controls"
      data-state={accepting ? 'open' : 'paused'}
      className="glass rounded-glass-panel p-4 text-glass-text"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold">Controls</h2>
          <p className="mt-0.5 text-sm text-glass-text-secondary">
            {accepting ? 'Taking orders' : 'Not taking orders right now'}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={accepting}
          aria-label="Taking orders"
          disabled={pending}
          onClick={toggleOrders}
          className="inline-flex h-11 shrink-0 items-center touch-manipulation disabled:opacity-60"
        >
          <span
            className={[
              'relative h-7 w-12 rounded-full transition-colors',
              accepting ? 'bg-foreground' : 'bg-input-border',
            ].join(' ')}
          >
            <span
              className={[
                'absolute top-0.5 h-6 w-6 rounded-full bg-background shadow-sm transition-transform',
                accepting ? 'translate-x-5' : 'translate-x-0.5',
              ].join(' ')}
            />
          </span>
        </button>
      </div>

      <div className="mt-4 border-t border-border pt-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm font-medium">Prep time</p>
          <p className="text-sm tabular-nums text-glass-text-secondary">{minutes} min</p>
        </div>
        <p className="mt-1 text-sm text-glass-text-secondary">
          {accepting && minutes > 0
            ? `Students see "Ready in about ${minutes} min".`
            : accepting
              ? 'No prep time is shown on the menu.'
              : 'The menu shows a banner until you turn orders back on.'}
        </p>
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            aria-label="Decrease prep time"
            disabled={pending || minutes <= 0}
            onClick={() => chooseMinutes(minutes - PREP_STEP)}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-background/80 text-lg font-semibold text-glass-text touch-manipulation disabled:opacity-40"
          >
            −
          </button>
          <div className="grid flex-1 grid-cols-4 gap-2">
            {PREP_PRESETS.map((preset) => {
              const selected = minutes === preset
              return (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={selected}
                  aria-label={`Set prep time to ${preset} minutes`}
                  disabled={pending}
                  onClick={() => chooseMinutes(preset)}
                  className={[
                    'h-11 rounded-full text-sm font-semibold tabular-nums touch-manipulation disabled:opacity-60',
                    selected ? 'bg-foreground text-background' : 'bg-background/80 text-glass-text',
                  ].join(' ')}
                >
                  {preset}
                </button>
              )
            })}
          </div>
          <button
            type="button"
            aria-label="Increase prep time"
            disabled={pending || minutes >= PREP_MAX}
            onClick={() => chooseMinutes(minutes + PREP_STEP)}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-background/80 text-lg font-semibold text-glass-text touch-manipulation disabled:opacity-40"
          >
            +
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </section>
  )
}
