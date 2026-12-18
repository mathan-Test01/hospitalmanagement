export function SkeletonCards({ count = 4 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card-elevated p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="h-3.5 w-24 rounded-full skeleton-shimmer" />
            <div className="h-9 w-9 rounded-xl skeleton-shimmer" />
          </div>
          <div className="h-8 w-20 rounded-lg skeleton-shimmer" />
          <div className="h-3 w-32 rounded-full skeleton-shimmer" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 5, cols = 5 }) {
  return (
    <div className="card-elevated overflow-hidden">
      <div className="h-10 bg-slate-50 border-b border-slate-100 px-4 flex items-center gap-4">
        {Array.from({ length: cols }).map((_, c) => (
          <div key={c} className="h-3 flex-1 rounded-full skeleton-shimmer" />
        ))}
      </div>
      <div className="divide-y divide-slate-100 p-4 space-y-3">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="flex items-center gap-4 pt-2 first:pt-0">
            {Array.from({ length: cols }).map((_, c) => (
              <div key={c} className="h-4 flex-1 rounded-lg skeleton-shimmer" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
