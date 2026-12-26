/** The page's own shape while the products arrive, so nothing jumps when they do. */
export default function Loading() {
  return (
    <main
      className="mx-auto w-full max-w-6xl flex-1 overflow-x-clip px-4 pt-6"
      aria-busy="true"
    >
      <div
        role="status"
        className="grid min-h-64 place-content-center rounded-panel bg-hero text-center"
      >
        <p className="text-lg font-bold">טוענים מוצרים מחנות שילב…</p>
        <p className="mt-1 text-sm text-ink-muted">הטעינה הראשונה יכולה לקחת כמה שניות.</p>
      </div>
      <div className="band mt-6 bg-muted py-10" aria-hidden>
        <div className="h-9 w-48 rounded-full bg-quiet-tint" />
        <div className="mt-8 flex gap-4 overflow-hidden">
          {[0, 1, 2, 3].map((card) => (
            <div
              key={card}
              className="h-96 w-60 shrink-0 overflow-hidden rounded-card bg-white ring-1 ring-line"
            >
              <div className="h-60 animate-pulse bg-quiet-tint/60 motion-reduce:animate-none" />
              <div className="mx-4 mt-4 h-4 w-32 rounded-full bg-quiet-tint" />
              <div className="mx-4 mt-3 h-5 w-20 rounded-full bg-quiet-tint" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
