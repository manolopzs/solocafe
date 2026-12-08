import { Skeleton } from '@/components/ui/skeleton'

// Same shape as the menu: header, title, category chips, typographic rows.
export default function ShopLoading() {
  return (
    <div className="min-h-screen bg-background pb-bag">
      <div className="flex h-14 items-center justify-between px-5">
        <Skeleton className="h-10 w-10 rounded-full" />
        <Skeleton className="h-5 w-24" />
        <span className="h-10 w-10" />
      </div>
      <header className="px-5 pt-2">
        <Skeleton className="h-8 w-48" />
      </header>
      <div className="mt-4 flex gap-2 px-5">
        <Skeleton className="h-9 w-20 rounded-full" />
        <Skeleton className="h-9 w-24 rounded-full" />
      </div>
      <main className="px-5 pt-8">
        <Skeleton className="mb-3 h-7 w-32" />
        <div className="divide-y divide-border">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="flex min-h-[72px] items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <Skeleton className="h-5 w-28" />
                <Skeleton className="mt-1.5 h-4 w-40" />
              </div>
              <Skeleton className="h-9 w-9 rounded-full" />
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}
