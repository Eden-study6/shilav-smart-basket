import Image from 'next/image';
import type { CustomerProfile } from '@/lib/types';

interface Look {
  background: string;
  skin: string;
  blush: string;
  hair: string;
  clothes: string;
  trim: string;
  style: 'tuft' | 'bow' | 'short' | 'pigtails' | 'curls' | 'long';
  /** Teeth arrive with age: none, two or a full row. */
  teeth: 0 | 2 | 6;
}

/** One look per demo child, by profile id. */
const LOOKS: Record<string, Look> = {
  c001: {
    background: '#cfe8e4',
    skin: '#f8d9c0',
    blush: '#f2a895',
    hair: '#8a5a3b',
    clothes: '#6fa8b8',
    trim: '#ffffff',
    style: 'tuft',
    teeth: 0,
  },
  c002: {
    background: '#fff3d9',
    skin: '#f3c9a5',
    blush: '#ea9680',
    hair: '#5a3825',
    clothes: '#d9667c',
    trim: '#fbdfe3',
    style: 'bow',
    teeth: 0,
  },
  c003: {
    background: '#dfe6f5',
    skin: '#e3b088',
    blush: '#d98a6c',
    hair: '#33241c',
    clothes: '#e6b04a',
    trim: '#ffffff',
    style: 'short',
    teeth: 2,
  },
  c004: {
    background: '#e8dff2',
    skin: '#fae0cc',
    blush: '#f3a99c',
    hair: '#c98a4b',
    clothes: '#a7243c',
    trim: '#ffffff',
    style: 'pigtails',
    teeth: 2,
  },
  c005: {
    background: '#dcebd3',
    skin: '#c98f66',
    blush: '#b86f50',
    hair: '#2c1d17',
    clothes: '#4f8f7b',
    trim: '#f6ead2',
    style: 'curls',
    teeth: 6,
  },
  c006: {
    background: '#ffe3d3',
    skin: '#f6d2b3',
    blush: '#ee9c88',
    hair: '#6b3f26',
    clothes: '#7d6bb0',
    trim: '#ffffff',
    style: 'long',
    teeth: 6,
  },
};

/** A child's picture: the profile's own photo when it has one, else a drawing. */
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

  const look = LOOKS[customer.id] ?? LOOKS.c001;
  return (
    <svg
      viewBox="0 0 200 200"
      className="block size-full"
      role={isLabelled ? 'img' : undefined}
      aria-label={isLabelled ? `איור של ${customer.babyName}` : undefined}
      aria-hidden={isLabelled ? undefined : true}
    >
      <rect width="200" height="200" fill={look.background} />
      <HairBehind look={look} />
      {/* Shoulders and collar */}
      <path d="M34 200c2-34 28-48 66-48s64 14 66 48z" fill={look.clothes} />
      <path d="M78 152c4 12 12 17 22 17s18-5 22-17z" fill={look.trim} />
      <path d="M86 140h28v14a14 12 0 0 1-28 0z" fill={look.skin} />
      {/* Ears and head */}
      <circle cx="47" cy="104" r="11" fill={look.skin} />
      <circle cx="153" cy="104" r="11" fill={look.skin} />
      <path
        d="M100 40c33 0 54 23 54 57 0 32-23 53-54 53s-54-21-54-53c0-34 21-57 54-57z"
        fill={look.skin}
      />
      <HairFront look={look} />
      {/* Face */}
      <ellipse cx="66" cy="117" rx="10" ry="7" fill={look.blush} opacity="0.55" />
      <ellipse cx="134" cy="117" rx="10" ry="7" fill={look.blush} opacity="0.55" />
      <circle cx="78" cy="101" r="6.5" fill="#33241c" />
      <circle cx="122" cy="101" r="6.5" fill="#33241c" />
      <circle cx="80.500" cy="98.500" r="2.200" fill="#ffffff" />
      <circle cx="124.500" cy="98.500" r="2.200" fill="#ffffff" />
      <path
        d="M70 87q8-5 15-1M115 86q7-4 15 1"
        fill="none"
        stroke={look.hair}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M96 111q4 4 8 0"
        fill="none"
        stroke={look.blush}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M82 121q18 5 36 0c-1 13-8 19-18 19s-17-6-18-19z" fill="#8f2f3c" />
      <path d="M90 134q10-6 20 0-4 6-10 6t-10-6z" fill="#e8808a" />
      {look.teeth === 2 && (
        <rect x="94" y="122.500" width="12" height="6" rx="2" fill="#ffffff" />
      )}
      {look.teeth === 6 && <path d="M86 122q14 4 28 0l-2 6q-12 3-24 0z" fill="#ffffff" />}
    </svg>
  );
}

function HairBehind({ look }: { look: Look }) {
  if (look.style === 'long') {
    return (
      <path
        d="M100 26c44 0 66 28 66 70 0 26 2 44 8 60H26c6-16 8-34 8-60 0-42 22-70 66-70z"
        fill={look.hair}
      />
    );
  }
  if (look.style === 'pigtails') {
    return (
      <>
        <circle cx="38" cy="64" r="21" fill={look.hair} />
        <circle cx="162" cy="64" r="21" fill={look.hair} />
        <circle cx="51" cy="72" r="6" fill={look.clothes} />
        <circle cx="149" cy="72" r="6" fill={look.clothes} />
      </>
    );
  }
  if (look.style === 'curls') {
    return (
      <g fill={look.hair}>
        <circle cx="48" cy="84" r="17" />
        <circle cx="55" cy="60" r="19" />
        <circle cx="76" cy="43" r="20" />
        <circle cx="101" cy="37" r="20" />
        <circle cx="126" cy="43" r="20" />
        <circle cx="146" cy="60" r="19" />
        <circle cx="152" cy="84" r="17" />
      </g>
    );
  }
  return null;
}

function HairFront({ look }: { look: Look }) {
  switch (look.style) {
    case 'tuft':
      return (
        <path
          d="M100 47c-4-10-1-19 9-22-3 5-2 8 1 10 4-4 10-4 14 0-7 1-11 6-14 13zM92 47c-6-5-8-11-6-17 5 3 9 9 10 16z"
          fill={look.hair}
        />
      );
    case 'bow':
      return (
        <>
          <path
            d="M52 76c6-24 25-37 48-37s42 13 48 37c-14-14-30-20-48-20s-34 6-48 20z"
            fill={look.hair}
          />
          <path
            d="M100 40c-10-13-25-15-28-6s8 17 28 12c20 5 31-3 28-12s-18-7-28 6z"
            fill={look.clothes}
          />
          <circle cx="100" cy="42" r="6.5" fill={look.trim} />
        </>
      );
    case 'short':
      return (
        <path
          d="M47 92c-4-36 20-56 53-56s57 20 53 56c-5-9-9-16-12-23-14 4-26 1-35-6-14 9-32 10-46 7-4 6-8 13-13 22z"
          fill={look.hair}
        />
      );
    case 'pigtails':
      return (
        <path
          d="M48 88c0-32 22-50 52-50s52 18 52 50c-9-18-26-29-49-33-4 14-28 28-55 33z"
          fill={look.hair}
        />
      );
    case 'curls':
      return (
        <g fill={look.hair}>
          <circle cx="66" cy="60" r="13" />
          <circle cx="84" cy="52" r="13" />
          <circle cx="104" cy="50" r="13" />
          <circle cx="123" cy="54" r="13" />
          <circle cx="138" cy="64" r="11" />
        </g>
      );
    case 'long':
      return (
        <path
          d="M46 92c0-34 22-54 54-54s54 20 54 54c-5-6-9-12-11-18-26 6-60 6-86 0-2 6-6 12-11 18z"
          fill={look.hair}
        />
      );
  }
}
