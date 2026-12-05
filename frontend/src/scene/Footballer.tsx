import { useMemo, type RefObject } from 'react';
import * as THREE from 'three';
import type { KitDesign } from '@pa/shared';
import { kitTexture } from './textures';

export interface BodyRefs {
  root: RefObject<THREE.Group | null>;
  legL: RefObject<THREE.Group | null>;
  legR: RefObject<THREE.Group | null>;
  armL: RefObject<THREE.Group | null>;
  armR: RefObject<THREE.Group | null>;
  torso: RefObject<THREE.Group | null>;
}

interface Props {
  kit: KitDesign;
  number: number;
  code: string;
  refs: BodyRefs;
  keeper?: boolean;
  shadows: boolean;
  skin?: string;
}

export const HIP_Y = 0.92;
export const SHOULDER_Y = 1.52;

/**
 * Jugador estilizado generado por código (low-poly).
 * Articulaciones: piernas y brazos con pivote en cadera/hombro, para animación procedural.
 * Mira hacia +z en su espacio local.
 */
export function Footballer({ kit, number, code, refs, keeper = false, shadows, skin = '#c99a76' }: Props) {
  const mats = useMemo(() => {
    const base = kitTexture(kit, number, code);
    const front = base.clone();
    front.repeat.set(0.5, 1);
    front.offset.set(0, 0);
    front.needsUpdate = true;
    const back = base.clone();
    back.repeat.set(0.5, 1);
    back.offset.set(0.5, 0);
    back.needsUpdate = true;
    const side = new THREE.MeshStandardMaterial({ color: kit.primary, roughness: 0.7 });
    const shirtFront = new THREE.MeshStandardMaterial({ map: front, roughness: 0.7 });
    const shirtBack = new THREE.MeshStandardMaterial({ map: back, roughness: 0.7 });
    return {
      // Orden de caras de BoxGeometry: +x, -x, +y, -y, +z, -z
      torso: [side, side, side, side, shirtFront, shirtBack],
      sleeve: new THREE.MeshStandardMaterial({ color: kit.pattern === 'solid' ? kit.primary : kit.secondary, roughness: 0.7 }),
      shorts: new THREE.MeshStandardMaterial({ color: kit.shorts, roughness: 0.7 }),
      socks: new THREE.MeshStandardMaterial({ color: kit.socks, roughness: 0.7 }),
      skin: new THREE.MeshStandardMaterial({ color: skin, roughness: 0.6 }),
      hair: new THREE.MeshStandardMaterial({ color: '#1d1611', roughness: 0.9 }),
      boot: new THREE.MeshStandardMaterial({ color: '#0e0e10', roughness: 0.4 }),
      glove: new THREE.MeshStandardMaterial({ color: '#f2f5f7', roughness: 0.5 }),
    };
  }, [kit, number, code, skin]);

  const leg = (ref: RefObject<THREE.Group | null>, x: number) => (
    <group ref={ref} position={[x, HIP_Y, 0]}>
      <mesh position={[0, -0.2, 0]} material={mats.shorts} castShadow={shadows}>
        <cylinderGeometry args={[0.085, 0.07, 0.4, 8]} />
      </mesh>
      <mesh position={[0, -0.62, 0]} material={mats.socks} castShadow={shadows}>
        <cylinderGeometry args={[0.065, 0.05, 0.46, 8]} />
      </mesh>
      <mesh position={[0, -0.88, 0.05]} material={mats.boot} castShadow={shadows}>
        <boxGeometry args={[0.1, 0.08, 0.26]} />
      </mesh>
    </group>
  );

  const arm = (ref: RefObject<THREE.Group | null>, x: number) => (
    <group ref={ref} position={[x, SHOULDER_Y, 0]}>
      <mesh position={[0, -0.13, 0]} material={mats.sleeve} castShadow={shadows}>
        <cylinderGeometry args={[0.065, 0.06, 0.26, 8]} />
      </mesh>
      <mesh position={[0, -0.42, 0]} material={mats.skin} castShadow={shadows}>
        <cylinderGeometry args={[0.05, 0.045, 0.34, 8]} />
      </mesh>
      <mesh position={[0, -0.63, 0]} material={keeper ? mats.glove : mats.skin} castShadow={shadows}>
        {keeper ? <boxGeometry args={[0.13, 0.16, 0.08]} /> : <sphereGeometry args={[0.05, 8, 8]} />}
      </mesh>
    </group>
  );

  return (
    <group ref={refs.root}>
      {leg(refs.legL, -0.1)}
      {leg(refs.legR, 0.1)}
      <group ref={refs.torso}>
        <mesh position={[0, HIP_Y + 0.02, 0]} material={mats.shorts} castShadow={shadows}>
          <boxGeometry args={[0.38, 0.22, 0.24]} />
        </mesh>
        <mesh position={[0, 1.3, 0]} material={mats.torso} castShadow={shadows}>
          <boxGeometry args={[0.44, 0.56, 0.25]} />
        </mesh>
        <mesh position={[0, 1.63, 0]} material={mats.skin}>
          <cylinderGeometry args={[0.05, 0.06, 0.1, 8]} />
        </mesh>
        <mesh position={[0, 1.75, 0]} material={mats.skin} castShadow={shadows}>
          <sphereGeometry args={[0.115, 14, 12]} />
        </mesh>
        <mesh position={[0, 1.79, -0.01]} material={mats.hair}>
          <sphereGeometry args={[0.12, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
        {arm(refs.armL, -0.29)}
        {arm(refs.armR, 0.29)}
      </group>
    </group>
  );
}
