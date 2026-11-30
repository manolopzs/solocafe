import { Skeleton } from '@/components/ui/skeleton'

export default function ExploreLoading() {
  return (
    <main className="fixed inset-0 overflow-hidden bg-background">
      <div className="phone-col flex gap-2 px-5 pt-[calc(env(safe-area-inset-top,0px)+8px)]">
        <span className="inline-flex h-9 items-center rounded-full bg-foreground px-4 text-body-sm font-semibold text-background">All</span>
        <span className="inline-flex h-9 items-center rounded-full border border-border bg-surface-elevated px-4 text-body-sm font-semibold text-foreground shadow-card">Order ahead</span>
      </div>
      <p className="phone-col fixed bottom-[calc(var(--tabbar-h)+var(--safe-bottom)+210px)] left-3 rounded-md bg-background/70 px-1.5 py-0.5 text-[10px] font-medium leading-[14px] text-muted-foreground">
        © OpenStreetMap contributors
      </p>
      <section className="phone-col fixed inset-x-0 bottom-[calc(var(--tabbar-h)+var(--safe-bottom))] rounded-t-[28px] bg-surface-elevated px-5 pb-4 shadow-[0_-8px_32px_-16px_rgb(61_43_31_/_0.28)]" aria-label="Cafés in Madrid">
        <div className="flex h-11 items-start justify-center pt-2"><span className="h-1 w-8 rounded bg-[#d9cbbd]" /></div>
        <div className="space-y-2" data-testid="discover-loading">
          <Skeleton className="h-16 w-full motion-reduce:animate-none" />
          <Skeleton className="h-16 w-full motion-reduce:animate-none" />
        </div>
      </section>
    </main>
  )
}
