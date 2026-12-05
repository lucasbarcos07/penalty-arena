import { useEffect, useMemo } from 'react';
import { GOAL_LINE_Z, score } from '@pa/game-engine';
import { useGame } from '../game/store';
import { makeCanvasTexture } from './textures';

/** Pantalla gigante del estadio. Se redibuja solo cuando cambia el marcador. */
export function Scoreboard() {
  const { canvas, ctx, tex } = useMemo(() => makeCanvasTexture(1024, 384), []);
  const screen = useGame((s) => s.screen);
  const mode = useGame((s) => s.mode);
  const match = useGame((s) => s.match);
  const sides = useGame((s) => s.sides);
  const practice = useGame((s) => s.practice);
  const lastOutcome = useGame((s) => s.lastOutcome);

  useEffect(() => {
    const W = canvas.width;
    const H = canvas.height;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0b1426');
    g.addColorStop(1, '#050811');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#f5c84b';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, W - 8, H - 8);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (screen !== 'match') {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 150px "Bebas Neue", Oswald, Arial';
      ctx.fillText('PENALTY', W / 2, 140);
      ctx.fillStyle = '#59c3ff';
      ctx.font = 'bold 110px "Bebas Neue", Oswald, Arial';
      ctx.fillText('A R E N A', W / 2, 270);
    } else if (lastOutcome) {
      const text = { goal: '¡GOOOL!', save: '¡ATAJADA!', miss: 'AFUERA', post: '¡AL PALO!' }[lastOutcome];
      ctx.fillStyle = lastOutcome === 'goal' ? '#f5c84b' : '#ffffff';
      ctx.font = 'bold 190px "Bebas Neue", Oswald, Arial';
      ctx.fillText(text, W / 2, H / 2 + 10);
    } else if (mode === 'practice') {
      ctx.fillStyle = '#59c3ff';
      ctx.font = 'bold 70px "Bebas Neue", Oswald, Arial';
      ctx.fillText('ENTRENAMIENTO', W / 2, 90);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 130px "Bebas Neue", Oswald, Arial';
      ctx.fillText(`${practice.goals} / ${practice.kicks}`, W / 2, 230);
    } else {
      const [g0, g1] = score(match);
      const code = (i: 0 | 1) => sides[i].club?.code ?? `J${i + 1}`;
      ctx.font = 'bold 110px "Bebas Neue", Oswald, Arial';
      ctx.fillStyle = sides[0].kit.primary;
      ctx.fillText(code(0), 190, 150);
      ctx.fillStyle = sides[1].kit.primary;
      ctx.fillText(code(1), W - 190, 150);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 200px "Bebas Neue", Oswald, Arial';
      ctx.fillText(`${g0}-${g1}`, W / 2, 160);
      // Puntos de penales
      for (const p of [0, 1] as const) {
        const kicks = match.kicks.filter((k) => k.shooter === p);
        const total = Math.max(match.config.kicksEach, kicks.length);
        for (let i = 0; i < Math.min(total, 8); i++) {
          const k = kicks[i];
          const cx = (p === 0 ? 90 : W - 90 - 7 * 46) + i * 46;
          ctx.beginPath();
          ctx.arc(cx, 300, 16, 0, Math.PI * 2);
          ctx.fillStyle = !k ? '#26304a' : k.outcome === 'goal' ? '#3ddc84' : '#ff4d5e';
          ctx.fill();
        }
      }
    }
    tex.needsUpdate = true;
  }, [canvas, ctx, tex, screen, mode, match, sides, practice, lastOutcome]);

  return (
    <group position={[0, 15, GOAL_LINE_Z + 29]} rotation={[0, Math.PI, 0]}>
      <mesh position={[0, 0, -0.3]}>
        <boxGeometry args={[21, 8.2, 0.5]} />
        <meshStandardMaterial color="#0a0e18" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0, 0]}>
        <planeGeometry args={[20, 7.5]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      <mesh position={[0, -9, -0.3]}>
        <boxGeometry args={[1, 10, 1]} />
        <meshStandardMaterial color="#20283a" />
      </mesh>
    </group>
  );
}
