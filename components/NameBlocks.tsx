import type { CSSProperties } from 'react';

const FACES = ['front', 'back', 'right', 'left', 'top', 'bottom'] as const;

/** Front colour, darker side, letter colour. */
const PAINTS: Array<[string, string, string]> = [
  ['#a7243c', '#7f1a2d', '#ffffff'],
  ['#cfe8e4', '#9fcbc4', '#4d4d4d'],
  ['#f2c14e', '#cf9b26', '#4d4d4d'],
  ['#ffffff', '#e2d8d0', '#a7243c'],
  ['#8fb8d8', '#6493b8', '#33343a'],
];

/** The child's name in tumbling 3D toy blocks. Decorative: the heading says it too. */
export function NameBlocks({ name }: { name: string }) {
  return (
    <div className="name-blocks" aria-hidden>
      {[...name].map((letter, index) => {
        const [front, side, ink] = PAINTS[index % PAINTS.length];
        return (
          <span
            key={`${letter}-${index}`}
            className="block-seat"
            style={
              {
                '--delay': `${index * 90}ms`,
                '--lean': `${index % 2 === 0 ? -24 : 20}deg`,
                '--front': front,
                '--side': side,
                '--ink': ink,
              } as CSSProperties
            }
          >
            <span className="toy-block">
              {FACES.map((face) => (
                <span key={face} className={`block-face block-${face}`}>
                  {letter}
                </span>
              ))}
            </span>
          </span>
        );
      })}
    </div>
  );
}
