import { useFrame } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { GOAL_LINE_Z } from '@pa/game-engine';
import { live } from '../game/live';
import type { QualitySettings } from '../quality/quality';
import { Goal } from './Goal';
import { makeCanvasTexture, PITCH_TEX_AREA, pitchTexture } from './textures';
import { Scoreboard } from './Scoreboard';

function Pitch({ quality }: { quality: QualitySettings }) {
  const tex = useMemo(() => pitchTexture(quality.pitchTextureSize), [quality.pitchTextureSize]);
  useEffect(() => () => tex.dispose(), [tex]);
  const { minX, maxX, minZ, maxZ } = PITCH_TEX_AREA;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(minX + maxX) / 2, 0, (minZ + maxZ) / 2]} receiveShadow={quality.shadows}>
        <planeGeometry args={[maxX - minX, maxZ - minZ]} />
        <meshStandardMaterial map={tex} roughness={0.95} />
      </mesh>
      {/* Pasto exterior */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, -10]}>
        <planeGeometry args={[140, 140]} />
        <meshStandardMaterial color="#1f5422" roughness={1} />
      </mesh>
    </group>
  );
}

const rnd = (() => {
  let s = 99991;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
})();

interface StandProps {
  position: [number, number, number];
  rotationY: number;
  width: number;
  tiers: number;
  crowd: number;
  palette: string[];
  phase: number;
  roof?: boolean;
}

/** Tribuna escalonada con hinchada instanciada (una sola llamada de dibujo para la hinchada). */
function Stand({ position, rotationY, width, tiers, crowd, palette, phase, roof = true }: StandProps) {
  const crowdRef = useRef<THREE.InstancedMesh>(null);
  const groupRef = useRef<THREE.Group>(null);
  const tierDepth = 1.1;
  const tierRise = 0.55;

  useLayoutEffect(() => {
    const mesh = crowdRef.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    for (let i = 0; i < crowd; i++) {
      const tier = Math.floor(rnd() * tiers);
      const x = (rnd() - 0.5) * (width - 1);
      const z = tier * tierDepth + 0.4 + rnd() * 0.3;
      const y = tier * tierRise + tierRise + 0.45 + rnd() * 0.12;
      m.makeScale(0.45, 0.8 + rnd() * 0.25, 0.35);
      m.setPosition(x, y, z);
      mesh.setMatrixAt(i, m);
      c.set(palette[Math.floor(rnd() * palette.length)] ?? '#ffffff');
      c.multiplyScalar(0.55 + rnd() * 0.45);
      mesh.setColorAt(i, c);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [crowd, palette, tiers, width]);

  useFrame(({ clock }) => {
    const g = crowdRef.current;
    if (!g) return;
    const sinceGoal = (performance.now() - live.lastGoalAt) / 1000;
    const t = clock.elapsedTime;
    const excite = sinceGoal < 3.5 ? 1 - sinceGoal / 3.5 : 0;
    g.position.y = Math.abs(Math.sin(t * 9 + phase)) * 0.28 * excite + Math.sin(t * 1.3 + phase) * 0.02;
  });

  return (
    <group ref={groupRef} position={position} rotation={[0, rotationY, 0]}>
      {Array.from({ length: tiers }, (_, i) => (
        <mesh key={i} position={[0, (i * tierRise + tierRise) / 2, i * tierDepth + tierDepth / 2]}>
          <boxGeometry args={[width, i * tierRise + tierRise, tierDepth]} />
          <meshStandardMaterial color={i % 2 ? '#1a2133' : '#20283c'} roughness={0.9} />
        </mesh>
      ))}
      {/* Techo */}
      {roof && <mesh position={[0, tiers * tierRise + 6, tiers * tierDepth * 0.55]} rotation={[-0.12, 0, 0]}>
        <boxGeometry args={[width + 2, 0.3, tiers * tierDepth * 0.9]} />
        <meshStandardMaterial color="#0d1220" roughness={0.6} metalness={0.3} />
      </mesh>}
      <instancedMesh ref={crowdRef} args={[undefined, undefined, crowd]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.8} />
      </instancedMesh>
    </group>
  );
}

function LightTower({ position }: { position: [number, number, number] }) {
  const glow = useMemo(() => {
    const { ctx, tex, canvas } = makeCanvasTexture(128, 128);
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,240,1)');
    g.addColorStop(0.25, 'rgba(255,250,220,0.55)');
    g.addColorStop(1, 'rgba(255,250,220,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    tex.needsUpdate = true;
    return tex;
  }, []);
  const [x, , z] = position;
  const lookAngle = Math.atan2(-x, -z);
  return (
    <group position={position}>
      <mesh position={[0, 16, 0]}>
        <cylinderGeometry args={[0.35, 0.6, 32, 8]} />
        <meshStandardMaterial color="#2a3142" metalness={0.6} roughness={0.4} />
      </mesh>
      <group position={[0, 33, 0]} rotation={[0.35, lookAngle, 0]}>
        <mesh>
          <boxGeometry args={[6, 3, 0.4]} />
          <meshStandardMaterial color="#1b2030" />
        </mesh>
        <mesh position={[0, 0, 0.21]}>
          <planeGeometry args={[5.6, 2.6]} />
          <meshBasicMaterial color="#fffbe8" toneMapped={false} />
        </mesh>
        <sprite position={[0, 0, 1]} scale={[16, 16, 1]}>
          <spriteMaterial map={glow} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.75} />
        </sprite>
      </group>
    </group>
  );
}

/** Carteles LED con la marca propia del juego (sin marcas de terceros). */
function LedBoards() {
  const tex = useMemo(() => {
    const { ctx, tex, canvas } = makeCanvasTexture(1024, 64);
    ctx.fillStyle = '#060a14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = 'bold 40px "Bebas Neue", Oswald, Arial';
    ctx.textBaseline = 'middle';
    const items = ['PENALTY ARENA', '★', 'FÚTBOL URUGUAYO', '★', 'JUGÁ DESDE EL NAVEGADOR', '★'];
    let x = 20;
    items.forEach((t, i) => {
      ctx.fillStyle = i % 2 ? '#f5c84b' : i % 4 === 0 ? '#59c3ff' : '#ffffff';
      ctx.fillText(t, x, 34);
      x += ctx.measureText(t).width + 30;
    });
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(4, 1);
    tex.needsUpdate = true;
    return tex;
  }, []);
  useFrame((_, d) => {
    tex.offset.x = (tex.offset.x + d * 0.05) % 1;
  });
  const z = GOAL_LINE_Z + 4.5;
  return (
    <group>
      <mesh position={[0, 0.5, z]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[56, 0.9]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.5, z + 0.05]}>
        <boxGeometry args={[56.2, 1, 0.05]} />
        <meshStandardMaterial color="#0a0f1a" />
      </mesh>
    </group>
  );
}

export function Stadium({ quality, palette }: { quality: QualitySettings; palette: string[] }) {
  const n = quality.crowdPerStand;
  return (
    <group>
      <Pitch quality={quality} />
      <Goal shadows={quality.shadows} />
      <LedBoards />
      {/* Tribuna detrás del arco */}
      <Stand position={[0, 0, GOAL_LINE_Z + 9]} rotationY={0} width={78} tiers={14} crowd={n} palette={palette} phase={0} roof={false} />
      {/* Laterales */}
      <Stand position={[40, 0, -14]} rotationY={Math.PI / 2} width={64} tiers={12} crowd={Math.round(n * 0.8)} palette={palette} phase={1.3} />
      <Stand position={[-40, 0, -14]} rotationY={-Math.PI / 2} width={64} tiers={12} crowd={Math.round(n * 0.8)} palette={palette} phase={2.1} />
      {/* Cabecera opuesta (se ve en el menú) */}
      <Stand position={[0, 0, -50]} rotationY={Math.PI} width={78} tiers={12} crowd={Math.round(n * 0.5)} palette={palette} phase={0.7} />
      <LightTower position={[34, 0, 26]} />
      <LightTower position={[-34, 0, 26]} />
      <LightTower position={[34, 0, -48]} />
      <LightTower position={[-34, 0, -48]} />
      <Scoreboard />
    </group>
  );
}
