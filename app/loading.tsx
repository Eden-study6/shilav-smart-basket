/** The page's own shape while the products arrive, so nothing jumps when they do. */
export default function Loading() {
  return (
    <div className="ground flex flex-1 flex-col" aria-busy="true">
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-32">
        <div role="status">
          <p className="font-display text-3xl font-medium sm:text-5xl">
            טוענים מוצרים מחנות שילב…
          </p>
          <p className="mt-3 text-lg text-ink-muted">הטעינה הראשונה יכולה לקחת כמה שניות.</p>
        </div>
        <div
          className="mt-24 max-w-2xl animate-pulse space-y-10 motion-reduce:animate-none"
          aria-hidden
        >
          {[0, 1, 2].map((line) => (
            <div key={line} className="flex items-center gap-7">
              <div className="size-28 shrink-0 rounded-2xl bg-quiet-tint sm:size-40" />
              <div className="flex-1 space-y-3">
                <div className="h-5 w-3/5 rounded-full bg-quiet-tint" />
                <div className="h-5 w-1/4 rounded-full bg-quiet-tint" />
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
