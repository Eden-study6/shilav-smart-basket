import Image from 'next/image';
import type { ReactNode } from 'react';
import type { CustomerProfile } from '@/lib/types';

/** What makes each demo child themselves, in a few pen strokes. By profile id. */
const HAIR: Record<string, ReactNode> = {
  // A single curl on a nearly bald head.
  c001: <path d="M23 12.400c-2.2-3.4.2-7.2 3.6-6.6 2.9.6 2.7 4.3-.2 4.3" />,
  // A little bow on top.
  c002: (
    <>
      <path d="M15 17.500c2.5-2.3 5.6-3.2 9-3.200s6.5.9 9 3.2" />
      <path
        className="stroke-brand"
        d="M24 9.800c-2.4-3.6-7-4.2-7.3-1.4-.3 2.9 4.3 3.9 7.3 1.400zm0 0c2.4-3.6 7-4.2 7.3-1.4.3 2.9-4.3 3.9-7.3 1.400z"
      />
    </>
  ),
  // Short hair combed to the side.
  c003: (
    <path d="M11.6 23.500c-1.4-8.3 4.3-14.4 12.6-14.4 8 0 13.6 5.8 12.2 14.4-2.1-1.4-3.5-3.5-4.2-6-5 2.2-10.8 1.8-14.6-.7-1.2 2.9-3.3 5.3-6 6.700z" />
  ),
  // Parted in the middle, with two pigtails.
  c004: (
    <>
      <path d="M12 21.500c5.6-.9 10-4 12-9 2 5 6.4 8.1 12 9" />
      <path d="M12.3 17.800c-2.3-4-8.3-3.6-8.9.6-.4 3.3 2.3 5.7 5.2 5M35.7 17.800c2.3-4 8.3-3.6 8.9.6.4 3.3-2.3 5.7-5.2 5" />
      <path className="stroke-brand" d="M11 16.200l2.6 2.600M37 16.200l-2.6 2.6" />
    </>
  ),
  // A cloud of curls.
  c005: (
    <path d="M11.5 26c-3.6-.6-4.5-5-1.7-6.9-2-3 .5-6.7 3.8-6 .2-3.7 4.7-5.3 7-2.6 1.6-3.3 6.4-3.3 7.7.2 2.7-2.2 6.7-.2 6.4 3.4 3.4-.3 5.3 3.6 3 6.2 2.3 2.2 1 5.6-2 5.700M15 19c1.8.8 3.7.2 4.5-1.4 1.4 1.8 4 1.9 5.3.1 1.2 1.8 3.7 1.9 5 .2.8 1 2 1.4 3.2 1.1" />
  ),
  // Long hair with a fringe.
  c006: (
    <>
      <path d="M14.5 36.500c-3.5 2-7.3.8-6.8-2.6.9-3.8 1.4-6.8 1.4-11C9.1 13.7 15.3 8 24 8s14.9 5.7 14.9 14.900c0 4.2.5 7.2 1.4 11 .5 3.4-3.3 4.6-6.8 2.6" />
      <path d="M12.2 21.500c3.7-.2 6.4-1.8 7.8-4.5 3.6 3 9.8 4.6 15.8 4.5" />
    </>
  ),
};

/** The hair is drawn on the head itself, so the top of the head shows. */
const HAS_BARE_CROWN: ReadonlySet<string> = new Set(['c001', 'c002', 'c004']);
const HAIR_OVER_EARS: ReadonlySet<string> = new Set(['c005', 'c006']);

/**
 * A child's picture: the profile's own photo when it has one, else a plain line
 * drawing. No fills, so it stays quiet beside the clothes.
 */
export function KidPortrait({
  customer,
  isLabelled = false,
}: {
  customer: CustomerProfile;
  /** Set where the picture stands alone; beside the name it stays decorative. */
  isLabelled?: boolean;
}) {
  if (customer.photo) {
    return (
      <span className="relative block size-full">
        <Image
          src={customer.photo}
          alt={isLabelled ? customer.babyName : ''}
          fill
          sizes="320px"
          className="object-cover"
        />
      </span>
    );
  }

  return (
    <svg
      viewBox="1.5 0.5 45 45"
      className="block size-full bg-white text-ink"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      role={isLabelled ? 'img' : undefined}
      aria-label={isLabelled ? `איור של ${customer.babyName}` : undefined}
      aria-hidden={isLabelled ? undefined : true}
    >
      {/* Face and ears */}
      <path d="M11.8 24.500c0 7.8 5 13.3 12.2 13.300s12.2-5.5 12.2-13.3" />
      {HAS_BARE_CROWN.has(customer.id) ? (
        <path d="M11.8 24.500c0-7.3 5-12.2 12.2-12.200s12.2 4.9 12.2 12.2" />
      ) : null}
      {!HAIR_OVER_EARS.has(customer.id) && (
        <path d="M11.6 24c-3.2-.9-4 4.3-.5 4.700M36.4 24c3.2-.9 4 4.3.5 4.7" />
      )}
      {/* Eyes and a smile */}
      <path strokeWidth="2.4" d="M19.3 25.600v.1M28.7 25.600v.1" />
      <path d="M20.5 30.800c1.8 2.2 5.2 2.2 7 0" />
      {HAIR[customer.id] ?? HAIR.c001}
    </svg>
  );
}
