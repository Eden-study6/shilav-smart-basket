import type { CSSProperties } from 'react';
import { Leaf, Snowflake } from 'lucide-react';
import type { Season } from '@/lib/types';

const COUNT = 14;

/** Weather drifting behind the season panel: snow, leaves, or a turning sun. */
export function SeasonScene({ season }: { season: Season }) {
  if (season === 'summer') return <span className="season-sun" aria-hidden />;
  const Icon = season === 'winter' ? Snowflake : Leaf;
  return (
    <span className="absolute inset-0 overflow-hidden" aria-hidden>
      {Array.from({ length: COUNT }, (_, index) => (
        <Icon
          key={index}
          className={
            season === 'winter'
              ? 'season-flake text-powder-line'
              : 'season-flake text-[#d9a273]'
          }
          style={
            {
              // Spread by fixed steps, so the server and the browser agree.
              insetInlineStart: `${(index * 37 + 5) % 100}%`,
              width: `${14 + ((index * 7) % 5) * 5}px`,
              animationDuration: `${9 + ((index * 5) % 7)}s`,
              animationDelay: `${-((index * 11) % 13)}s`,
              '--drift': `${(index % 2 ? 1 : -1) * (14 + ((index * 3) % 4) * 8)}px`,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}
