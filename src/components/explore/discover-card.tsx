import Image from 'next/image'
import Link from 'next/link'
import { Send } from 'lucide-react'
import { PhosphorIcon } from '@/components/icons/phosphor'
import { distanceKm, formatDistance, hasCoordinates, type Coordinates } from '@/lib/distance'
import { rememberLastShop } from '@/lib/last-shop'
import { hoursConfigured } from '@/lib/ordering'
import type { PublicPlace } from '@/server/queries/places'
import type { DirectoryShop } from './shop-directory'

export function PartnerCard({ shop, origin }: { shop: DirectoryShop; origin?: Coordinates }) {
  const showHours = hoursConfigured(shop) && shop.today != null
  const distance = origin && hasCoordinates(shop) ? distanceKm(origin, shop) : null

  return (
    <article aria-label={shop.name}>
      <PartnerArt shop={shop} />
      <div className="mt-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-[20px] font-semibold leading-[26px] tracking-[-0.01em] text-foreground">{shop.name}</h2>
          {shop.address && (
            <p className="mt-1 flex items-center gap-1.5 text-body-sm text-muted-foreground">
              <PhosphorIcon name="map-pin" className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{shop.address}</span>
            </p>
          )}
        </div>
        <span className="inline-flex h-7 shrink-0 items-center rounded-full bg-pill px-3 text-[13px] font-semibold leading-4 text-on-pill">
          Pickup
        </span>
      </div>
      {(showHours || distance != null) && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-body-sm text-muted-foreground">
          {showHours && (
            <p className="flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${shop.open_now ? 'bg-success' : 'bg-muted-foreground'}`} />
              <span>{hoursLabel(shop)}</span>
            </p>
          )}
          {distance != null && <p className="tabular-nums">{formatDistance(distance)}</p>}
        </div>
      )}
      <Link
        href={`/${encodeURIComponent(shop.slug)}?from=discover`}
        onClick={() => rememberLastShop(shop.slug)}
        className="mt-4 flex h-12 w-full items-center justify-center rounded-full bg-foreground text-button text-background transition-colors hover:bg-primary-hover"
      >
        View menu
      </Link>
    </article>
  )
}

function hoursLabel(shop: DirectoryShop) {
  const open = shop.today?.open
  const close = shop.today?.close
  if (shop.open_now && open && close) return `Open · ${open} to ${close}`
  if (!shop.open_now && open) return `Closed · opens at ${open}`
  return shop.open_now ? 'Open' : 'Closed'
}

function PartnerArt({ shop }: { shop: DirectoryShop }) {
  const cutouts = (shop.cutouts ?? []).slice(0, 3)
  return (
    <div className="relative h-[120px] overflow-hidden rounded-2xl bg-surface" aria-hidden="true">
      {shop.hero_photo_url ? (
        <Image src={shop.hero_photo_url} alt="" fill sizes="(max-width: 480px) 100vw, 440px" className="object-cover" />
      ) : cutouts.length > 0 ? (
        <div className="absolute inset-0 mx-auto max-w-[350px]">
          {cutouts[1] && <Image src={cutouts[1]} alt="" width={96} height={96} className="absolute left-[5%] top-4 h-24 w-24" />}
          {cutouts[2] && <Image src={cutouts[2]} alt="" width={96} height={96} className="absolute right-[5%] top-5 h-24 w-24" />}
          <Image src={cutouts[0]} alt="" width={120} height={120} className="absolute left-1/2 top-0 z-[1] h-[120px] w-[120px] -translate-x-1/2" />
        </div>
      ) : (
        <div className="flex h-full items-center justify-center text-muted-foreground">
          <PhosphorIcon name="coffee" className="h-7 w-7" />
        </div>
      )}
    </div>
  )
}

export function ListedCard({ place, origin }: { place: PublicPlace; origin?: Coordinates }) {
  const hours = place.opening_hours?.trim()
  const distance = origin ? distanceKm(origin, place) : null

  return (
    <article aria-label={place.name}>
      <h2 className="text-[20px] font-semibold leading-[26px] tracking-[-0.01em] text-foreground">{place.name}</h2>
      {place.address && <p className="mt-1 text-body-sm text-muted-foreground">{place.address}</p>}
      {hours && hours.length <= 40 && <p className="mt-1 text-body-sm text-muted-foreground">{hours}</p>}
      {distance != null && <p className="mt-1 text-body-sm tabular-nums text-muted-foreground">{formatDistance(distance)}</p>}
      <a
        href={directionsUrl(place)}
        target="_blank"
        rel="noreferrer"
        className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-border text-button text-foreground"
      >
        <Send className="h-[18px] w-[18px]" aria-hidden="true" />
        Get directions
      </a>
    </article>
  )
}

export function directionsUrl(place: PublicPlace, userAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent) {
  const coordinates = `${place.lat},${place.lng}`
  if (/iPad|iPhone|iPod/.test(userAgent)) {
    return `https://maps.apple.com/?daddr=${coordinates}&q=${encodeURIComponent(place.name)}`
  }
  if (/Android/.test(userAgent)) {
    return `https://www.google.com/maps/dir/?api=1&destination=${coordinates}`
  }
  return `geo:${coordinates}?q=${encodeURIComponent(place.name)}`
}
