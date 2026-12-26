export default function Loading() {
  return (
    <main
      className="mx-auto grid min-h-[70vh] w-full max-w-6xl place-items-center px-4"
      aria-busy="true"
    >
      <div role="status" className="text-center">
        <span
          className="mx-auto block size-10 animate-spin rounded-full border-4 border-brand-tint border-t-brand"
          aria-hidden
        />
        <p className="mt-4 text-base font-semibold">טוענים מוצרים מחנות שילב…</p>
        <p className="mt-1 text-sm text-ink-muted">הטעינה הראשונה יכולה לקחת כמה שניות.</p>
      </div>
    </main>
  );
}
