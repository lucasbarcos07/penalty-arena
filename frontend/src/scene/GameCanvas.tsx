import { Canvas, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { Suspense, useMemo } from 'react';
import * as THREE from 'three';
import { GOAL_LINE_Z } from '@pa/game-engine';
import { InputBridge, MatchDirector } from '../game/MatchDirector';
import { useGame } from '../game/store';
import { QUALITY_PRESETS } from '../quality/quality';
import { CameraRig } from './CameraRig';
import { AimMarkers, Ball, Keeper, Shooter } from './Players';
import { Stadium } from './Stadium';

const MENU_PALETTE = ['#59c3ff', '#ffffff', '#f5c84b', '#59c3ff', '#1d3f8f', '#ffffff'];

function Lights({ shadows }: { shadows: boolean }) {
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(0, 0, GOAL_LINE_Z - 4);
    return o;
  }, []);
  return (
    <>
      <hemisphereLight args={['#b8c8ff', '#1c3216', 0.9]} />
      <ambientLight intensity={0.25} />
      <primitive object={target} />
      <directionalLight
        position={[-14, 30, -12]}
        intensity={2.4}
        target={target}
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={12}
        shadow-camera-bottom={-12}
        shadow-camera-near={10}
        shadow-camera-far={70}
        shadow-bias={-0.0005}
        shadow-normalBias={0.03}
      />
      <directionalLight position={[16, 22, 30]} intensity={0.8} color="#cfe0ff" />
    </>
  );
}

/** Ajusta la resolución dentro del rango de la calidad elegida si los FPS caen o sobran. */
function DprGovernor({ range }: { range: [number, number] }) {
  const setDpr = useThree((s) => s.setDpr);
  return (
    <PerformanceMonitor
      bounds={() => [45, 58]}
      flipflops={4}
      onChange={({ factor }) => setDpr(range[0] + (range[1] - range[0]) * factor)}
    />
  );
}

export function GameCanvas() {
  const level = useGame((s) => s.quality);
  const sides = useGame((s) => s.sides);
  const screen = useGame((s) => s.screen);
  const quality = QUALITY_PRESETS[level];

  const palette = useMemo(() => {
    if (screen !== 'match') return MENU_PALETTE;
    const cols = sides.flatMap((s) => (s.club ? [s.kit.primary, s.kit.secondary] : []));
    return cols.length ? [...cols, '#ffffff'] : MENU_PALETTE;
  }, [screen, sides]);

  return (
    <Canvas
      key={`${level}`}
      className="game-canvas"
      shadows={quality.shadows}
      dpr={quality.dpr}
      gl={{ antialias: quality.antialias, powerPreference: 'high-performance' }}
      camera={{ position: [20, 9, -14], fov: 50, near: 0.1, far: 400 }}
      data-testid="game-canvas"
    >
      <color attach="background" args={['#060a14']} />
      <fog attach="fog" args={['#060a14', 60, 160]} />
      <Suspense fallback={null}>
        <Lights shadows={quality.shadows} />
        <Stadium quality={quality} palette={palette} />
        {screen === 'match' && (
          <>
            <Shooter shadows={quality.shadows} />
            <Keeper shadows={quality.shadows} />
            <AimMarkers />
          </>
        )}
        <Ball shadows={quality.shadows} />
      </Suspense>
      <CameraRig />
      <MatchDirector />
      <InputBridge />
      <DprGovernor range={quality.dpr} />
    </Canvas>
  );
}
