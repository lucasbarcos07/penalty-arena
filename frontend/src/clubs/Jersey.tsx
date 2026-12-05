import { useId } from 'react';
import type { KitDesign } from '@pa/shared';

const SHIRT =
  'M38 6 C42 12 58 12 62 6 L84 14 L98 38 L84 48 L80 42 L80 108 L20 108 L20 42 L16 48 L2 38 L16 14 Z';

/** Camiseta vectorial (frente o espalda con número). Mismo diseño que la textura 3D. */
export function Jersey({
  kit,
  number,
  back = false,
  size = 120,
}: {
  kit: KitDesign;
  number?: number;
  back?: boolean;
  size?: number;
}) {
  const uid = useId().replace(/:/g, '');
  const clip = `shirt-${uid}`;
  const { primary: p, secondary: s } = kit;
  let pattern: React.ReactNode = null;
  switch (kit.pattern) {
    case 'stripes':
      pattern = [15, 35, 55, 75, 95].map((x) => <rect key={x} x={x - 5} y={0} width={10} height={112} fill={s} />);
      break;
    case 'hoops':
      pattern = [24, 48, 72, 96].map((y) => <rect key={y} x={0} y={y - 6} width={100} height={12} fill={s} />);
      break;
    case 'halves':
      pattern = <rect x={back ? 0 : 50} y={0} width={50} height={112} fill={s} />;
      break;
    case 'sash':
      pattern = (
        <polygon points={back ? '100,24 76,10 0,96 0,112 18,112' : '0,24 24,10 100,96 100,112 82,112'} fill={s} />
      );
      break;
    case 'solid':
      pattern = (
        <>
          <path d="M38 6 C42 12 58 12 62 6 L60 4 C56 9 44 9 40 4 Z" fill={s} />
          <rect x={0} y={34} width={18} height={8} fill={s} transform="rotate(-38 8 38)" />
          <rect x={82} y={34} width={18} height={8} fill={s} transform="rotate(38 92 38)" />
        </>
      );
      break;
  }
  return (
    <svg width={size} height={size * 1.12} viewBox="0 0 100 112" className="jersey" aria-hidden="true">
      <defs>
        <clipPath id={clip}>
          <path d={SHIRT} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <rect width={100} height={112} fill={p} />
        {pattern}
        {back && number !== undefined && (
          <text
            x={50}
            y={80}
            textAnchor="middle"
            fontFamily="Oswald, 'Arial Narrow', sans-serif"
            fontWeight={700}
            fontSize={40}
            fill={kit.accent}
            stroke="rgba(0,0,0,0.35)"
            strokeWidth={1.5}
          >
            {number}
          </text>
        )}
        <path d="M20 42 L20 108 L30 108 L30 44 Z" fill="#000" opacity={0.08} />
        <path d="M70 44 L70 108 L80 108 L80 42 Z" fill="#000" opacity={0.12} />
      </g>
      <path d={SHIRT} fill="none" stroke="rgba(0,0,0,0.45)" strokeWidth={1.5} />
    </svg>
  );
}
