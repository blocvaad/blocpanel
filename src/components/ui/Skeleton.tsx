export function SkeletonCard({ height = 80 }: { height?: number }) {
  return (
    <div className="card" style={{ padding: "18px", height, overflow: "hidden", position: "relative" }}>
      <div className="skeleton-shimmer" />
    </div>
  );
}

export function SkeletonStatGrid() {
  return (
    <div className="stat-grid">
      {Array.from({ length: 8 }).map((_, i) => (
        <SkeletonCard key={i} height={90} />
      ))}
    </div>
  );
}

export function SkeletonList({ rows = 5 }: { rows?: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
      {Array.from({ length: rows }).map((_, i) => (
        <SkeletonCard key={i} height={72} />
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 6 }: { rows?: number }) {
  return (
    <div className="table-wrap">
      <div style={{ display: "flex", flexDirection: "column", gap: "1px" }}>
        <div className="card" style={{ padding: "12px 18px", height: 44, position: "relative", overflow: "hidden", borderRadius: "10px 10px 0 0" }}>
          <div className="skeleton-shimmer" />
        </div>
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} style={{ padding: "12px 18px", height: 52, background: "var(--card)", position: "relative", overflow: "hidden", borderBottom: "1px solid var(--border)" }}>
            <div className="skeleton-shimmer" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** panel 66: שלד של מסך במבנה החדש: הדופק (בסגול רך) ושורות על קווים דקים. */
export function PageSkeleton({ rows = 5, pulse = true }: { rows?: number; pulse?: boolean }) {
  return (
    <div className="stack" aria-busy="true" aria-label="טוען" data-page-skeleton="">
      {pulse && (
        <div style={{ height: "164px", borderRadius: "28px", position: "relative", overflow: "hidden", background: "var(--brand-soft)" }}>
          <div className="skeleton-shimmer" style={{ opacity: 0.55 }} />
        </div>
      )}
      <RowsSkeleton rows={rows} />
    </div>
  );
}

/** שורות ריקות שמהבהבות, בגובה של שורה אמיתית. */
export function RowsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="rows" aria-hidden>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="row" style={{ position: "relative", overflow: "hidden" }}>
          <div className="skeleton-shimmer" style={{ inset: "20px 6px", borderRadius: "10px" }} />
        </div>
      ))}
    </div>
  );
}
