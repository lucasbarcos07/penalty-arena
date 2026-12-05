import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { KitDesign, PlayerLook } from '@pa/shared';
import { BALL_RADIUS } from '@pa/game-engine';
import { applyCelebration } from './celebrations';
import { Footballer, type BodyRefs } from './Footballer';
import { ballTextureFor } from './Players';

function Model({ kit, look, name, number, code, keeper, stars, boots, celebration }: Props) {
  const refs: BodyRefs = {
    root: useRef<THREE.Group>(null),
    legL: useRef<THREE.Group>(null),
    legR: useRef<THREE.Group>(null),
    kneeL: useRef<THREE.Group>(null),
    kneeR: useRef<THREE.Group>(null),
    armL: useRef<THREE.Group>(null),
    armR: useRef<THREE.Group>(null),
    torso: useRef<THREE.Group>(null),
    head: useRef<THREE.Group>(null),
  };
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (refs.root.current) {
      refs.root.current.position.y = 0;
      refs.root.current.rotation.set(0, 0, 0);
    }
    if (celebration) {
      applyCelebration(refs, celebration, t, 0);
      return;
    }
    // Pose de espera: respiración y leve balanceo.
    if (refs.torso.current) refs.torso.current.rotation.x = 0.03 + Math.sin(t * 1.6) * 0.012;
    if (refs.head?.current) refs.head.current.rotation.y = Math.sin(t * 0.7) * 0.18;
    if (refs.armL.current) refs.armL.current.rotation.z = -0.14 - Math.sin(t * 1.6) * 0.02;
    if (refs.armR.current) refs.armR.current.rotation.z = 0.14 + Math.sin(t * 1.6) * 0.02;
    if (refs.kneeL?.current) refs.kneeL.current.rotation.x = 0.06;
    if (refs.kneeR?.current) refs.kneeR.current.rotation.x = 0.06;
  });
  return <Footballer kit={kit} look={look} name={name} number={number} code={code} refs={refs} shadows keeper={keeper} stars={stars} boots={boots} />;
}

interface Props {
  kit: KitDesign;
  look: PlayerLook;
  name: string;
  number: number;
  code: string;
  keeper?: boolean;
  stars?: number;
  boots?: { color: string; accent: string } | null;
  /** Festejo de la tienda para mostrar en bucle. */
  celebration?: string | null;
  /** Pelota de la tienda para mostrar a los pies (identificador, o 'base'). */
  ball?: string | null;
}

function PreviewBall({ id }: { id: string | null }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 1.2;
  });
  return (
    <mesh ref={ref} position={[0.32, BALL_RADIUS, 0.28]} castShadow>
      <sphereGeometry args={[BALL_RADIUS, 32, 20]} />
      <meshStandardMaterial map={ballTextureFor(id)} roughness={0.45} />
    </mesh>
  );
}

/** Coloca la cámara de frente o de espaldas cuando cambia la vista elegida. */
function ViewSetter({ front, dist, ty }: { front: boolean; dist: number; ty: number }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as { target: THREE.Vector3; update: () => void } | null;
  useEffect(() => {
    camera.position.set(0, ty + 0.2, front ? dist : -dist);
    camera.lookAt(0, ty, 0);
    controls?.target.set(0, ty, 0);
    controls?.update();
  }, [camera, controls, front, dist, ty]);
  return null;
}

/** Vista 3D del personaje: se puede girar arrastrando. */
export function CharacterPreview(props: Props & { view?: 'front' | 'back'; distance?: number; targetY?: number }) {
  const front = props.view !== 'back';
  const dist = props.distance ?? 3.7;
  const ty = props.targetY ?? 0.95;
  return (
    <Canvas
      className="character-preview__canvas"
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, ty + 0.2, front ? dist : -dist], fov: 34, near: 0.1, far: 30 }}
      gl={{ antialias: true }}
      data-testid="character-canvas"
    >
      <hemisphereLight args={['#c9d8ff', '#20301c', 0.8]} />
      <directionalLight position={[2.5, 4, 3]} intensity={2.2} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} shadow-normalBias={0.02} />
      <directionalLight position={[-3, 2.5, -2]} intensity={0.9} color="#9fd4ff" />
      <directionalLight position={[0, 2, -4]} intensity={0.6} color="#f5c84b" />
      <Model {...props} />
      {props.ball !== undefined && <PreviewBall id={props.ball === 'base' ? null : props.ball} />}
      <ContactShadows position={[0, 0.001, 0]} opacity={0.55} scale={3} blur={2.4} far={2} />
      <ViewSetter front={front} dist={dist} ty={ty} />
      <OrbitControls
        makeDefault
        target={[0, ty, 0]}
        enablePan={false}
        enableZoom={false}
        minPolarAngle={Math.PI * 0.32}
        maxPolarAngle={Math.PI * 0.55}
      />
    </Canvas>
  );
}
