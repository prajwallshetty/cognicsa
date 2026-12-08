export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading keywords">
      <div className="mb-6 h-10 w-64 animate-pulse rounded bg-slate-100" />
      <div className="mb-4 h-28 animate-pulse rounded-[var(--radius-md)] bg-slate-100" />
      <div className="h-96 animate-pulse rounded-[var(--radius-md)] bg-slate-100" />
    </div>
  );
}
