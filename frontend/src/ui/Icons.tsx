/** Íconos SVG propios del menú (trazo simple, heredan el color del texto). */
const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const paths = {
  versus: <><path d="M4 4l7 8-7 8" {...P} /><path d="M20 4l-7 8 7 8" {...P} /></>,
  target: <><circle cx="12" cy="12" r="9" {...P} /><circle cx="12" cy="12" r="5" {...P} /><circle cx="12" cy="12" r="1.5" fill="currentColor" /></>,
  globe: <><circle cx="12" cy="12" r="9" {...P} /><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" {...P} /></>,
  bot: <><rect x="5" y="8" width="14" height="11" rx="3" {...P} /><path d="M12 4v4M9 13h.01M15 13h.01M9.5 16h5" {...P} /></>,
  trophy: <><path d="M8 4h8v5a4 4 0 0 1-8 0z" {...P} /><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8" {...P} /></>,
  updown: <><path d="M8 3v14M4 7l4-4 4 4M16 21V7M12 17l4 4 4-4" {...P} /></>,
  flag: <><path d="M5 21V4M5 4h11l-2 4 2 4H5" {...P} /></>,
  shirt: <><path d="M8 3l-5 3 2 4 2-1v12h10V9l2 1 2-4-5-3c-1 2-2 3-4 3s-3-1-4-3z" {...P} /></>,
  user: <><circle cx="12" cy="8" r="4" {...P} /><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6" {...P} /></>,
  gear: <><circle cx="12" cy="12" r="3" {...P} /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" {...P} /></>,
};

export type IconName = keyof typeof paths;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}
