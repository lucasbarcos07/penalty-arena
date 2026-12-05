/**
 * Logotipo original de PENALTY ARENA.
 * Marca: escudo facetado con el marco del arco, una pelota en movimiento y rayos de sol
 * (guiño a la identidad uruguaya, sin usar símbolos de clubes ni recursos de terceros).
 */
export function LogoMark({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="logo-mark">
      <defs>
        <linearGradient id="pa-shield" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#13213d" />
          <stop offset="1" stopColor="#070c18" />
        </linearGradient>
        <linearGradient id="pa-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe08a" />
          <stop offset="1" stopColor="#e0a526" />
        </linearGradient>
      </defs>
      <path d="M32 2 L58 12 L58 34 C58 48 46 57 32 62 C18 57 6 48 6 34 L6 12 Z" fill="url(#pa-shield)" stroke="url(#pa-gold)" strokeWidth="2.5" />
      {/* rayos */}
      <g stroke="#59c3ff" strokeWidth="1.6" strokeLinecap="round" opacity="0.85">
        <line x1="32" y1="9" x2="32" y2="14" />
        <line x1="21" y1="12" x2="23.5" y2="16.5" />
        <line x1="43" y1="12" x2="40.5" y2="16.5" />
        <line x1="13" y1="18.5" x2="17.5" y2="21" />
        <line x1="51" y1="18.5" x2="46.5" y2="21" />
      </g>
      {/* arco */}
      <path d="M14 46 L14 25 L50 25 L50 46" fill="none" stroke="url(#pa-gold)" strokeWidth="3" strokeLinejoin="round" />
      <g stroke="#ffffff" strokeOpacity="0.18" strokeWidth="0.8">
        <line x1="20" y1="25" x2="20" y2="46" />
        <line x1="26" y1="25" x2="26" y2="46" />
        <line x1="32" y1="25" x2="32" y2="46" />
        <line x1="38" y1="25" x2="38" y2="46" />
        <line x1="44" y1="25" x2="44" y2="46" />
        <line x1="14" y1="32" x2="50" y2="32" />
        <line x1="14" y1="39" x2="50" y2="39" />
      </g>
      {/* estela + pelota */}
      <path d="M9 50 Q24 47 34 38" fill="none" stroke="#59c3ff" strokeWidth="2.4" strokeLinecap="round" opacity="0.9" />
      <path d="M12 54 Q26 51 35 43" fill="none" stroke="#59c3ff" strokeWidth="1.4" strokeLinecap="round" opacity="0.5" />
      <circle cx="39" cy="35" r="7" fill="#ffffff" />
      <path d="M39 30.5 L42.6 33.1 L41.2 37.3 L36.8 37.3 L35.4 33.1 Z" fill="#0b1426" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`logo ${compact ? 'logo--compact' : ''}`} role="img" aria-label="PENALTY ARENA">
      <LogoMark size={compact ? 40 : 76} />
      <div className="logo-text">
        <span className="logo-penalty">PENALTY</span>
        <span className="logo-arena">ARENA</span>
      </div>
    </div>
  );
}
