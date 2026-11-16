export function PageSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Memuat halaman"
      className="mx-auto w-full max-w-5xl px-4 py-10 space-y-5 animate-pulse"
    >
      <div className="h-8 w-56 rounded-[10px] bg-surface-elevated" />
      <div className="h-4 w-80 rounded-[10px] bg-surface" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="h-36 rounded-[12px] border border-border bg-surface" />
        <div className="h-36 rounded-[12px] border border-border bg-surface" />
      </div>
    </div>
  );
}

