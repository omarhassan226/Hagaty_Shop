export default function StorefrontLuxuryLoading() {
  return (
    <div className="flex-1 flex flex-col min-h-screen bg-surface-muted">
      {/* Header Skeleton */}
      <div className="h-20 bg-surface border-b border-slate-200 px-4 flex items-center">
        <div className="hagaty-container flex items-center justify-between gap-4">
          <div className="h-9 w-32 rounded-xl hagaty-shimmer" />
          <div className="hidden md:block h-10 flex-1 max-w-md rounded-full hagaty-shimmer" />
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-full hagaty-shimmer" />
            <div className="h-9 w-9 rounded-full hagaty-shimmer" />
            <div className="h-9 w-24 rounded-full hagaty-shimmer" />
          </div>
        </div>
      </div>

      {/* Hero Skeleton */}
      <div className="bg-gradient-to-b from-brand-soft to-surface-muted py-12 px-4">
        <div className="max-w-3xl mx-auto flex flex-col items-center gap-4">
          <div className="h-6 w-44 rounded-full hagaty-shimmer" />
          <div className="h-10 w-3/4 rounded-2xl hagaty-shimmer" />
          <div className="h-5 w-2/3 rounded-xl hagaty-shimmer" />
        </div>
      </div>

      {/* Cards Grid Skeleton */}
      <div className="hagaty-container py-8 space-y-8">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="bg-surface border border-slate-200 rounded-2xl p-4 space-y-3"
            >
              <div className="h-24 w-full rounded-xl hagaty-shimmer" />
              <div className="h-4 w-3/4 rounded-lg hagaty-shimmer" />
              <div className="h-3 w-1/2 rounded-lg hagaty-shimmer" />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="bg-surface border border-slate-200 rounded-2xl overflow-hidden flex flex-col"
            >
              <div className="aspect-square w-full hagaty-shimmer" />
              <div className="p-3 sm:p-4 space-y-2.5">
                <div className="h-4 w-4/5 rounded-lg hagaty-shimmer" />
                <div className="h-4 w-1/2 rounded-lg hagaty-shimmer" />
                <div className="h-9 w-full rounded-xl hagaty-shimmer mt-2" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
