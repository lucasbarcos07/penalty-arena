// Página de control visual (solo desarrollo, no se publica).
import { createRoot } from 'react-dom/client';
import { getClub, type PlayerLook } from '@pa/shared';
import { CharacterPreview } from '../src/scene/CharacterPreview';
const params = new URLSearchParams(location.search);
const view = (params.get('view') ?? 'front') as 'front' | 'back';
const looks: [string, PlayerLook, string][] = [
  ['penarol', { skin: 's1', hairStyle: 'corto', hairColor: 'castano', shirtName: 'Recoba' }, 'home'],
  ['nacional', { skin: 's5', hairStyle: 'rulos', hairColor: 'negro', shirtName: 'Suárez' }, 'home'],
  ['danubio', { skin: 's3', hairStyle: 'largo', hairColor: 'rubio', shirtName: 'De Arrascaeta' }, 'home'],
  ['defensor-sporting', { skin: 's2', hairStyle: 'cresta', hairColor: 'colorado', shirtName: 'El Loco' }, 'home'],
  ['mvd-wanderers', { skin: 's6', hairStyle: 'rodete', hairColor: 'canoso', shirtName: 'Cavani' }, 'home'],
  ['liverpool', { skin: 's4', hairStyle: 'rapado', hairColor: 'negro', shirtName: 'Valverde' }, 'home'],
  ['cerro', { skin: 's2', hairStyle: 'pelado', hairColor: 'negro', shirtName: 'Godín' }, 'home'],
  ['river-plate', { skin: 's3', hairStyle: 'corto', hairColor: 'celeste', shirtName: 'Forlán' }, 'home'],
];
function App() {
  return <>{looks.map(([club, look, kind], i) => {
    const c = getClub(club);
    return <div className="c" key={i}><CharacterPreview kit={kind === 'home' ? c.home : c.away} look={look} name={look.shirtName!} number={i + 2} code={c.code} view={view} {...(params.get('close') ? { distance: 0.9, targetY: 1.62 } : {})} keeper={params.get('keeper') === '1' && i === 0} /></div>;
  })}</>;
}
createRoot(document.getElementById('root')!).render(<App />);
