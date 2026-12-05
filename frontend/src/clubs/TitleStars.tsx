import type { ReactNode } from 'react';

/** Estrella dorada (una por cada temporada ganada). */
export function Star({ size = 12 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className="title-star">
      <path
        d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"
        fill="#f5c84b"
        stroke="#7a5a12"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Fila de estrellas; con muchas títulos muestra "★ ×N". */
export function TitleStars({ count, size = 12 }: { count: number; size?: number }) {
  if (!count) return null;
  const label = `${count} ${count === 1 ? 'temporada ganada' : 'temporadas ganadas'}`;
  return (
    <span className="title-stars" title={label} aria-label={label} data-testid="title-stars">
      {count <= 4 ? Array.from({ length: count }, (_, i) => <Star key={i} size={size} />) : (
        <>
          <Star size={size} />
          <span className="title-stars__count">×{count}</span>
        </>
      )}
    </span>
  );
}

/** Escudo (o lo que sea) con las estrellas de campeón arriba. */
export function WithStars({ count, size = 12, children }: { count: number; size?: number; children: ReactNode }) {
  if (!count) return <>{children}</>;
  return (
    <span className="with-stars">
      <TitleStars count={count} size={size} />
      {children}
    </span>
  );
}
