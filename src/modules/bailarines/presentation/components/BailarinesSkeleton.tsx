import { Skeleton } from "@/shared/components/ui/skeleton";

/** Esqueleto con la misma forma que el listado de bailarines (vista de tarjetas) */
export function BailarinesSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-live="polite">
      <span className="sr-only">Cargando bailarines…</span>

      {/* Header */}
      <div className="flex items-end justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-[170px]" />
          <Skeleton className="h-4 w-[140px]" />
        </div>
        <Skeleton className="h-[43px] w-[150px] rounded-[14px]" />
      </div>

      {/* Filtros */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-10 w-full sm:w-[260px]" />
          <Skeleton className="h-10 w-[180px]" />
          <Skeleton className="h-10 w-[140px]" />
          <Skeleton className="h-10 w-[190px]" />
        </div>
        <div className="flex gap-2">
          {[88, 96, 80, 104].map((w, i) => (
            <Skeleton
              key={i}
              className="h-[30px] rounded-full"
              style={{ width: w }}
            />
          ))}
        </div>
      </div>

      {/* Tarjetas */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="border border-border rounded-2xl p-[18px]">
            <div className="flex items-center gap-3 mb-3.5">
              <Skeleton className="w-11 h-11 rounded-[13px]" />
              <div className="space-y-1.5 flex-1">
                <Skeleton className="h-4 w-[60%]" />
                <Skeleton className="h-3 w-[30%]" />
              </div>
            </div>
            <div className="flex gap-1.5 mb-3">
              <Skeleton className="h-6 w-[70px] rounded-lg" />
              <Skeleton className="h-6 w-[60px] rounded-lg" />
              <Skeleton className="h-6 w-[80px] rounded-lg" />
            </div>
            <div className="border-t border-border pt-3">
              <Skeleton className="h-4 w-[80px]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
