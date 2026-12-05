import { useId } from 'react';
import type { Club } from '@pa/shared';
import { CREST_SHAPES, crestDesign, readableOn } from './crest';

interface Props {
  club: Pick<Club, 'id' | 'code' | 'home' | 'name'> & { crestUrl?: string | null };
  size?: number;
  className?: string;
}

/** Escudo del club: oficial si existe y tiene licencia; si no, diseño original generado. */
export function Crest({ club, size = 48, className }: Props) {
  const uid = useId().replace(/:/g, '');
  if (club.crestUrl) {
    return <img src={club.crestUrl} alt={`Escudo de ${club.name}`} width={size} height={size * 1.1} className={className} />;
  }
  const d = crestDesign(club);
  const { primary: p, secondary: s } = d.kit;
  const path = CREST_SHAPES[d.shape];
  const clip = `crest-clip-${uid}`;
  const shine = `crest-shine-${uid}`;
  const ribbonColor = d.kit.pattern === 'solid' ? s : '#0b1222';
  const ribbonText = d.kit.pattern === 'solid' ? readableOn(s) : '#ffffff';

  let pattern: React.ReactNode = null;
  switch (d.kit.pattern) {
    case 'stripes':
      pattern = [14, 38, 62, 86].map((x) => <rect key={x} x={x - 6} y={0} width={12} height={112} fill={s} />);
      break;
    case 'hoops':
      pattern = [18, 42, 66, 90].map((y) => <rect key={y} x={0} y={y - 6} width={100} height={12} fill={s} />);
      break;
    case 'halves':
      pattern = <rect x={50} y={0} width={50} height={112} fill={s} />;
      break;
    case 'sash':
      pattern = <polygon points="0,30 30,0 100,70 100,100 70,112" fill={s} />;
      break;
    case 'solid':
      pattern = <rect x={0} y={0} width={100} height={22} fill={s} />;
      break;
  }

  return (
    <svg
      width={size}
      height={size * 1.12}
      viewBox="0 0 100 112"
      className={`crest ${className ?? ''}`}
      role="img"
      aria-label={`Escudo de ${club.name}`}
    >
      <defs>
        <clipPath id={clip}>
          <path d={path} />
        </clipPath>
        <linearGradient id={shine} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.35" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.25" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <rect x={0} y={0} width={100} height={112} fill={p} />
        {pattern}
        <rect x={0} y={66} width={100} height={22} fill={ribbonColor} opacity={0.92} />
        <text
          x={50}
          y={82}
          textAnchor="middle"
          fontFamily="'Bebas Neue', Oswald, Impact, sans-serif"
          fontSize={21}
          letterSpacing={1.5}
          fill={ribbonText}
        >
          {d.label}
        </text>
        <rect x={0} y={0} width={100} height={112} fill={`url(#${shine})`} />
      </g>
      <path d={path} fill="none" stroke={d.border} strokeWidth={4} />
      <path d={path} fill="none" stroke="#0b1222" strokeWidth={1.2} transform="translate(50 56) scale(0.9) translate(-50 -56)" opacity={0.5} />
    </svg>
  );
}
