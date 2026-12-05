import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { GOAL_HALF_WIDTH, GOAL_HEIGHT, GOAL_LINE_Z, NET_DEPTH, POST_RADIUS } from '@pa/game-engine';
import { live } from '../game/live';
import { netTexture } from './textures';
import { sampleBall } from './sampling';

const POST_Z = GOAL_LINE_Z + POST_RADIUS;
const W = GOAL_HALF_WIDTH + POST_RADIUS;
const H = GOAL_HEIGHT + POST_RADIUS;
const BACK_Z = GOAL_LINE_Z + NET_DEPTH;

/** Arco con medidas reglamentarias (coincide exactamente con el motor de física). */
export function Goal({ shadows }: { shadows: boolean }) {
  const net = useMemo(() => netTexture(), []);
  const backRef = useRef<THREE.Mesh>(null);
  const backGeo = useMemo(() => new THREE.PlaneGeometry(GOAL_HALF_WIDTH * 2, GOAL_HEIGHT, 36, 12), []);
  const basePositions = useMemo(() => Float32Array.from(backGeo.attributes.position!.array), [backGeo]);
  const bulge = useRef({ x: 0, y: 0, amount: 0 });

  const netMat = useMemo(() => {
    const t = net.clone();
    t.needsUpdate = true;
    t.repeat.set(GOAL_HALF_WIDTH * 2 * 6, GOAL_HEIGHT * 6);
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false, alphaTest: 0.1 });
  }, [net]);
  const sideMat = useMemo(() => {
    const t = net.clone();
    t.needsUpdate = true;
    t.repeat.set(NET_DEPTH * 6, GOAL_HEIGHT * 6);
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false, alphaTest: 0.1 });
  }, [net]);
  const topMat = useMemo(() => {
    const t = net.clone();
    t.needsUpdate = true;
    t.repeat.set(GOAL_HALF_WIDTH * 2 * 6, NET_DEPTH * 6);
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false, alphaTest: 0.1 });
  }, [net]);

  // Deformación de la red de atrás cuando entra la pelota.
  useFrame((_, delta) => {
    const mesh = backRef.current;
    if (!mesh) return;
    const b = bulge.current;
    const ball = live.result && live.running ? sampleBall(live.result, live.t) : null;
    if (ball && ball.z > BACK_Z - 0.6 && Math.abs(ball.x) < GOAL_HALF_WIDTH && ball.y < GOAL_HEIGHT) {
      b.x = ball.x;
      b.y = ball.y;
      b.amount = Math.min(0.7, b.amount + delta * 6);
    } else {
      b.amount = Math.max(0, b.amount - delta * 1.2);
    }
    const pos = backGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = basePositions[i * 3]!;
      const y = basePositions[i * 3 + 1]! + GOAL_HEIGHT / 2;
      const d2 = (x - b.x) ** 2 + (y - b.y) ** 2;
      pos.setZ(i, b.amount * Math.exp(-d2 / 0.6));
    }
    pos.needsUpdate = true;
  });

  const white = useMemo(() => new THREE.MeshStandardMaterial({ color: '#f5f7fa', roughness: 0.35, metalness: 0.1 }), []);
  const support = useMemo(() => new THREE.MeshStandardMaterial({ color: '#c9ced6', roughness: 0.5 }), []);

  return (
    <group>
      {/* Palos y travesaño */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * W, H / 2, POST_Z]} material={white} castShadow={shadows}>
          <cylinderGeometry args={[POST_RADIUS, POST_RADIUS, H + POST_RADIUS, 16]} />
        </mesh>
      ))}
      <mesh position={[0, H, POST_Z]} rotation={[0, 0, Math.PI / 2]} material={white} castShadow={shadows}>
        <cylinderGeometry args={[POST_RADIUS, POST_RADIUS, W * 2 + POST_RADIUS * 2, 16]} />
      </mesh>
      {/* Soportes traseros */}
      {[-1, 1].map((s) => (
        <group key={`sup${s}`}>
          <mesh position={[s * W, 0.03, (POST_Z + BACK_Z) / 2]} rotation={[Math.PI / 2, 0, 0]} material={support}>
            <cylinderGeometry args={[0.03, 0.03, NET_DEPTH, 8]} />
          </mesh>
          <mesh
            position={[s * W, H / 2, (POST_Z + BACK_Z) / 2]}
            rotation={[-Math.atan2(NET_DEPTH, H), 0, 0]}
            material={support}
          >
            <cylinderGeometry args={[0.025, 0.025, Math.hypot(NET_DEPTH, H), 8]} />
          </mesh>
        </group>
      ))}
      {/* Red */}
      <mesh ref={backRef} geometry={backGeo} position={[0, GOAL_HEIGHT / 2, BACK_Z]} material={netMat} />
      {[-1, 1].map((s) => (
        <mesh key={`side${s}`} position={[s * GOAL_HALF_WIDTH, GOAL_HEIGHT / 2, GOAL_LINE_Z + NET_DEPTH / 2]} rotation={[0, Math.PI / 2, 0]} material={sideMat}>
          <planeGeometry args={[NET_DEPTH, GOAL_HEIGHT]} />
        </mesh>
      ))}
      <mesh position={[0, GOAL_HEIGHT, GOAL_LINE_Z + NET_DEPTH / 2]} rotation={[Math.PI / 2, 0, 0]} material={topMat}>
        <planeGeometry args={[GOAL_HALF_WIDTH * 2, NET_DEPTH]} />
      </mesh>
    </group>
  );
}
