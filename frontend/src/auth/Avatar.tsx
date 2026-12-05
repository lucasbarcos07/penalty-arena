/** Avatares originales (sin fotos ni recursos de terceros). Id: a01..a12. */
export const AVATARS = [
  { id: 'a01', bg: '#59c3ff', fg: '#0b1222', icon: 'ball' },
  { id: 'a02', bg: '#f5c84b', fg: '#1a1205', icon: 'star' },
  { id: 'a03', bg: '#3ddc84', fg: '#062312', icon: 'boot' },
  { id: 'a04', bg: '#ff6b6b', fg: '#2a0606', icon: 'glove' },
  { id: 'a05', bg: '#9b5cff', fg: '#ffffff', icon: 'bolt' },
  { id: 'a06', bg: '#ff9f43', fg: '#2a1400', icon: 'flame' },
  { id: 'a07', bg: '#1d3f8f', fg: '#ffffff', icon: 'sun' },
  { id: 'a08', bg: '#111317', fg: '#f5c84b', icon: 'crown' },
  { id: 'a09', bg: '#e8edf5', fg: '#0b1222', icon: 'whistle' },
  { id: 'a10', bg: '#118c4f', fg: '#ffffff', icon: 'goal' },
  { id: 'a11', bg: '#c8102e', fg: '#ffffff', icon: 'shield' },
  { id: 'a12', bg: '#00d5ff', fg: '#002a33', icon: 'target' },
] as const;

const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const ICONS: Record<string, React.ReactNode> = {
  ball: <><circle cx="12" cy="12" r="8" {...P} /><path d="M12 7.5l3.5 2.5-1.3 4h-4.4l-1.3-4z" fill="currentColor" stroke="none" /></>,
  star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" fill="currentColor" />,
  boot: <path d="M5 6h6v6l7 2c1.5.5 2 1.5 2 3v1H4V6z M4 18h16" {...P} />,
  glove: <path d="M7 20v-7L5 9.5c-.6-1 .8-2 1.6-1.2L8 10V4.5c0-1.4 2-1.4 2 0V9V3.5c0-1.4 2-1.4 2 0V9V4.5c0-1.4 2-1.4 2 0V10V6.5c0-1.4 2-1.4 2 0V14c0 3.3-2 6-5 6z" {...P} />,
  bolt: <path d="M13 2L4 14h7l-1 8 9-12h-7z" fill="currentColor" />,
  flame: <path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.5 2-5 .8 1.5 1.5 2 2.5 2 0-3-1-4.5.5-7z" fill="currentColor" />,
  sun: <><circle cx="12" cy="12" r="4" fill="currentColor" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" {...P} /></>,
  crown: <path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z" fill="currentColor" />,
  whistle: <><circle cx="9" cy="14" r="5" {...P} /><path d="M12 10h9v4h-5" {...P} /></>,
  goal: <><path d="M3 19V6h18v13" {...P} /><path d="M7 6v13M11 6v13M15 6v13M19 6v13M3 10h18M3 14h18" stroke="currentColor" strokeWidth={0.8} opacity={0.6} /></>,
  shield: <path d="M12 3l8 3v6c0 4.5-3.5 8-8 9-4.5-1-8-4.5-8-9V6z" fill="currentColor" />,
  target: <><circle cx="12" cy="12" r="8" {...P} /><circle cx="12" cy="12" r="4" {...P} /><circle cx="12" cy="12" r="1.2" fill="currentColor" /></>,
};

export function Avatar({ id, size = 44, selected = false }: { id: string | null | undefined; size?: number; selected?: boolean }) {
  const a = AVATARS.find((x) => x.id === id) ?? AVATARS[0];
  return (
    <span
      className={`avatar ${selected ? 'is-selected' : ''}`}
      style={{ width: size, height: size, background: `radial-gradient(circle at 30% 25%, ${a.bg}, ${a.bg}cc 60%, #0008 140%)`, color: a.fg }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" width={size * 0.58} height={size * 0.58}>
        {ICONS[a.icon]}
      </svg>
    </span>
  );
}
