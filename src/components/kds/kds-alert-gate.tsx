'use client'

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { KdsAlerts } from './kds-alerts'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'

const STORAGE_KEY = 'solo-kds-alerts-enabled'

function readAccepted() {
  if (typeof window === 'undefined') return false
  return window.localStorage.getItem(STORAGE_KEY) === 'true'
}

function subscribe(onChange: () => void) {
  const handler = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) onChange()
  }
  window.addEventListener('storage', handler)
  return () => window.removeEventListener('storage', handler)
}

function acceptAlerts() {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(STORAGE_KEY, 'true')
  window.dispatchEvent(
    new StorageEvent('storage', { key: STORAGE_KEY, newValue: 'true' })
  )
}

function findAlertsButton(): HTMLButtonElement | null {
  for (const button of document.querySelectorAll('button')) {
    if (button.getAttribute('aria-label') === 'Avisos apagados' || button.textContent?.includes('Avisos apagados')) {
      return button
    }
  }
  return null
}

/** Kitchen alerts need one tap (browsers block sound until then). Ask with a small banner; never hide the orders. */
export function KdsAlertGate({ children }: { children: ReactNode }) {
  const accepted = useSyncExternalStore(subscribe, readAccepted, () => false)
  const [dismissed, setDismissed] = useState(false)
  const autoEnabledRef = useRef(false)

  useEffect(() => {
    if (!accepted || autoEnabledRef.current) return
    autoEnabledRef.current = true
    const id = window.setTimeout(() => {
      const button = findAlertsButton()
      if (button) button.click()
    }, 0)
    return () => window.clearTimeout(id)
  }, [accepted])

  return (
    <>
      {!accepted && !dismissed && (
        <div
          role="status"
          data-testid="kds-alerts-banner"
          className="mb-4 flex items-center gap-3 rounded-2xl bg-surface py-2 pl-4 pr-2"
        >
          <Icon name="volume-2" className="h-5 w-5 shrink-0 text-foreground" />
          <p className="min-w-0 flex-1 text-sm text-foreground">Activa el sonido de pedidos nuevos.</p>
          <Button
            size="sm"
            variant="espresso"
            onClick={() => {
              void KdsAlerts.enable()
              acceptAlerts()
            }}
          >
            Activar avisos
          </Button>
          <Button size="icon" variant="ghost" aria-label="Ahora no" onClick={() => setDismissed(true)}>
            <Icon name="x" className="h-4 w-4" />
          </Button>
        </div>
      )}
      {children}
    </>
  )
}
