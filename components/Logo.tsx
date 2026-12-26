/** Own mark: a round basket with a baby's smile. Deliberately not Shilav's logo. */
export function Logo() {
  return (
    <span className="flex items-center gap-1.5 sm:gap-3">
      <svg viewBox="0 0 48 48" className="size-11 shrink-0 sm:size-14" aria-hidden>
        <circle cx="24" cy="24" r="24" className="fill-brand" />
        <path
          d="M15 21a9 9 0 0 1 18 0"
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          className="stroke-brand-tint"
        />
        <path
          d="M10.5 21h27a1.5 1.5 0 0 1 1.500 1.700A15.200 15.200 0 0 1 24 36.500 15.200 15.200 0 0 1 9 22.700 1.500 1.500 0 0 1 10.500 21z"
          className="fill-white"
        />
        <circle cx="19" cy="26" r="1.7" className="fill-brand" />
        <circle cx="29" cy="26" r="1.7" className="fill-brand" />
        <path
          d="M20.5 30a4.500 4.500 0 0 0 7 0"
          fill="none"
          strokeWidth="2"
          strokeLinecap="round"
          className="stroke-brand"
        />
      </svg>
      <span className="font-display text-base font-bold min-[22.5rem]:text-lg leading-[1.05] text-brand sm:text-3xl sm:leading-none">
        <span className="max-sm:block">הסל החכם</span> שלי
      </span>
    </span>
  );
}
