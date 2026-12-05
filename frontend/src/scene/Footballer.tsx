import { useMemo, type RefObject } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DEFAULT_LOOK, hairColor, hairStyle, skinColor, type KitDesign, type PlayerLook } from '@pa/shared';
import { kitTexture } from './textures';

export interface BodyRefs {
  root: RefObject<THREE.Group | null>;
  legL: RefObject<THREE.Group | null>;
  legR: RefObject<THREE.Group | null>;
  kneeL?: RefObject<THREE.Group | null>;
  kneeR?: RefObject<THREE.Group | null>;
  armL: RefObject<THREE.Group | null>;
  armR: RefObject<THREE.Group | null>;
  torso: RefObject<THREE.Group | null>;
  head?: RefObject<THREE.Group | null>;
}

interface Props {
  kit: KitDesign;
  number: number;
  code: string;
  /** Nombre en la espalda (vacío: sin nombre). */
  name?: string;
  look?: PlayerLook;
  /** Estrellas de campeón sobre el escudo de la camiseta. */
  stars?: number;
  /** Colores de botines de la tienda (si no, negros). */
  boots?: { color: string; accent: string } | null;
  refs: BodyRefs;
  keeper?: boolean;
  shadows: boolean;
}

export const HIP_Y = 0.92;
export const SHOULDER_Y = 1.5;
const THIGH = 0.44;
const SHIN = 0.44;
const HEAD_Y = 1.765;
const HEAD_R = 0.118;
const HEAD_SCALE = new THREE.Vector3(0.9, 1.08, 0.98);

// ------------------------------------------------------------------ geometrías compartidas
// Se crean una sola vez: todos los jugadores las reutilizan (solo cambian los materiales).
const G = (() => {
  // Tronco: perfil de revolución (cintura → pecho → hombros → cuello).
  const profile = [
    [0.158, 0.98], [0.162, 1.06], [0.172, 1.16], [0.186, 1.26], [0.2, 1.36],
    [0.212, 1.44], [0.208, 1.5], [0.18, 1.56], [0.12, 1.6], [0.07, 1.625],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const torso = new THREE.LatheGeometry(profile, 32, -Math.PI / 2, Math.PI * 2);
  const waist = new THREE.CylinderGeometry(0.168, 0.176, 0.2, 28, 1, true);
  const waistCap = new THREE.CircleGeometry(0.176, 28).rotateX(Math.PI / 2);
  const collar = new THREE.TorusGeometry(0.072, 0.017, 10, 28).rotateX(Math.PI / 2);
  const neck = new THREE.CylinderGeometry(0.052, 0.058, 0.12, 16);

  const head = new THREE.SphereGeometry(HEAD_R, 32, 24);
  const ear = new THREE.SphereGeometry(0.026, 12, 10);
  const nose = new THREE.ConeGeometry(0.018, 0.045, 10).rotateX(Math.PI / 2 + 0.35);
  const eyeWhite = new THREE.SphereGeometry(0.016, 12, 10);
  const eye = new THREE.SphereGeometry(0.0085, 10, 8);
  const brow = new THREE.BoxGeometry(0.038, 0.009, 0.012);
  const mouth = new THREE.CapsuleGeometry(0.005, 0.03, 2, 6).rotateZ(Math.PI / 2);

  const shorts = new THREE.CylinderGeometry(0.086, 0.096, 0.25, 18);
  const thigh = new THREE.CapsuleGeometry(0.07, 0.2, 6, 14);
  const knee = new THREE.SphereGeometry(0.06, 14, 10);
  const shin = new THREE.CylinderGeometry(0.064, 0.05, 0.34, 16).translate(0, 0.01, 0);
  const ankle = new THREE.CylinderGeometry(0.045, 0.05, 0.06, 12);
  const boot = (() => {
    const sole = new THREE.BoxGeometry(0.1, 0.03, 0.27).translate(0, -0.035, 0.045);
    const upper = new THREE.CapsuleGeometry(0.048, 0.15, 6, 12).rotateX(Math.PI / 2).scale(1, 0.85, 1).translate(0, 0, 0.05);
    return mergeGeometries([sole.toNonIndexed(), upper.toNonIndexed()])!;
  })();
  const studs = (() => {
    const parts: THREE.BufferGeometry[] = [];
    for (const [x, z] of [[-0.03, 0.14], [0.03, 0.14], [-0.03, 0.06], [0.03, 0.06], [0, -0.05]] as const) {
      parts.push(new THREE.CylinderGeometry(0.009, 0.009, 0.014, 6).translate(x, -0.057, z));
    }
    return mergeGeometries(parts)!;
  })();

  const shoulder = new THREE.SphereGeometry(0.064, 16, 12);
  const sleeve = new THREE.CylinderGeometry(0.066, 0.058, 0.22, 16);
  const sleeveCuff = new THREE.TorusGeometry(0.058, 0.008, 6, 16).rotateX(Math.PI / 2);
  const upperArm = new THREE.CapsuleGeometry(0.047, 0.12, 6, 12);
  const forearm = new THREE.CapsuleGeometry(0.045, 0.2, 6, 12);
  const hand = new THREE.SphereGeometry(0.045, 14, 10).scale(0.8, 1.15, 0.6);
  const glove = (() => {
    const palm = new THREE.BoxGeometry(0.1, 0.11, 0.05, 2, 2, 2);
    const fingers = new THREE.CapsuleGeometry(0.045, 0.04, 4, 10).scale(1.15, 1, 0.55).translate(0, -0.07, 0);
    const cuff = new THREE.CylinderGeometry(0.05, 0.05, 0.05, 12).translate(0, 0.07, 0);
    return mergeGeometries([palm.toNonIndexed(), fingers.toNonIndexed(), cuff.toNonIndexed()])!;
  })();
  return { torso, waist, waistCap, collar, neck, head, ear, nose, eyeWhite, eye, brow, mouth, shorts, thigh, knee, shin, ankle, boot, studs, shoulder, sleeve, sleeveCuff, upperArm, forearm, hand, glove };
})();

/** Casquete de pelo: parte de una esfera algo mayor que la cabeza, inclinada hacia atrás. */
function cap(radius: number, thetaLen: number, tilt = -0.42) {
  return new THREE.SphereGeometry(radius, 28, 16, 0, Math.PI * 2, 0, thetaLen).rotateX(tilt);
}

const hairCache = new Map<string, THREE.BufferGeometry | null>();
function hairGeometry(style: string): THREE.BufferGeometry | null {
  if (hairCache.has(style)) return hairCache.get(style)!;
  const R = HEAD_R;
  let g: THREE.BufferGeometry | null = null;
  const parts: THREE.BufferGeometry[] = [];
  switch (style) {
    case 'rapado':
      parts.push(cap(R * 1.012, 1.32, -0.5));
      break;
    case 'corto': {
      parts.push(cap(R * 1.045, 1.5, -0.55));
      // Volumen arriba y flequillo corto peinado hacia un costado.
      parts.push(new THREE.SphereGeometry(R * 0.86, 20, 12, 0, Math.PI * 2, 0, 1.1).scale(1.12, 0.62, 1.12).translate(0, R * 0.5, -R * 0.04));
      parts.push(new THREE.SphereGeometry(R * 0.5, 16, 10).scale(1.5, 0.32, 0.7).rotateZ(-0.12).translate(R * 0.08, R * 0.74, R * 0.52));
      break;
    }
    case 'rulos': {
      parts.push(cap(R * 1.05, 1.4, -0.45));
      // Rulos repartidos en la parte de arriba y atrás (determinístico).
      const n = 46;
      for (let i = 0; i < n; i++) {
        const y = 1 - (i / (n - 1)) * 1.15; // de arriba hacia la nuca
        const rr = Math.sqrt(Math.max(0, 1 - y * y));
        const a = i * 2.39996;
        const x = Math.cos(a) * rr;
        const z = Math.sin(a) * rr;
        if (z > 0.55 && y < 0.55) continue; // deja libre la cara
        const s = 0.034 + ((i * 37) % 7) * 0.002;
        parts.push(new THREE.SphereGeometry(s, 8, 6).translate(x * R * 1.12, y * R * 1.12 + 0.01, z * R * 1.12 - 0.008));
      }
      break;
    }
    case 'largo': {
      parts.push(cap(R * 1.07, 1.45, -0.4));
      parts.push(new THREE.SphereGeometry(R * 0.7, 18, 12).scale(1.25, 0.45, 1.05).translate(0, R * 0.86, 0));
      // Melena atrás hasta los hombros y mechones a los costados.
      parts.push(new THREE.SphereGeometry(R, 20, 14).scale(1.02, 1.55, 0.55).translate(0, -R * 0.55, -R * 0.62));
      for (const sx of [-1, 1]) {
        parts.push(new THREE.CapsuleGeometry(0.03, 0.13, 4, 8).rotateZ(sx * 0.12).translate(sx * R * 0.86, -R * 0.35, -R * 0.12));
      }
      break;
    }
    case 'cresta': {
      parts.push(cap(R * 1.008, 1.3, -0.5));
      // Cresta: piezas que siguen la línea media de la cabeza, del frente a la nuca.
      for (let i = 0; i < 14; i++) {
        const a = -0.62 + (i / 13) * 2.0;
        const h = 0.065 - Math.abs(i - 4) * 0.0028;
        parts.push(new THREE.BoxGeometry(0.046, h, 0.05).translate(0, h / 2, 0).rotateX(-a).translate(0, Math.cos(a) * R * 0.98, -Math.sin(a) * R * 0.98));
      }
      break;
    }
    case 'rodete': {
      parts.push(cap(R * 1.04, 1.36, -0.45));
      parts.push(new THREE.SphereGeometry(R * 0.66, 16, 10).scale(1.2, 0.45, 1.1).translate(0, R * 0.86, 0));
      parts.push(new THREE.SphereGeometry(0.048, 14, 10).translate(0, R * 0.95, -R * 0.62));
      parts.push(new THREE.TorusGeometry(0.03, 0.01, 6, 12).rotateX(0.9).translate(0, R * 0.86, -R * 0.55));
      break;
    }
    case 'afro': {
      parts.push(cap(R * 1.06, 1.5, -0.45));
      parts.push(new THREE.SphereGeometry(R * 1.55, 28, 20).scale(1.08, 0.92, 1.04).translate(0, R * 0.62, -R * 0.12));
      break;
    }
    case 'trenzas': {
      parts.push(cap(R * 1.02, 1.42, -0.5));
      // Trenzas pegadas (del frente a la nuca) y colita atrás.
      for (let i = -3; i <= 3; i++) {
        const x = i * R * 0.24;
        const len = Math.sqrt(Math.max(0, 1 - (x / R) ** 2)) * R * 1.75;
        parts.push(
          new THREE.CapsuleGeometry(0.012, len, 3, 6)
            .rotateX(Math.PI / 2 - 0.25)
            .translate(x, R * 0.78 * Math.sqrt(Math.max(0.15, 1 - (x / R) ** 2)), -R * 0.12),
        );
      }
      parts.push(new THREE.SphereGeometry(0.03, 10, 8).translate(0, R * 0.1, -R * 1.02));
      for (let j = 0; j < 4; j++) parts.push(new THREE.SphereGeometry(0.022 - j * 0.002, 8, 6).translate(0, -R * 0.08 - j * 0.04, -R * 1.06 - j * 0.004));
      break;
    }
    case 'pelado':
    default:
      g = null;
  }
  if (parts.length) g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)))!;
  hairCache.set(style, g);
  return g;
}

/** Ajusta el brillo de un color hexadecimal (k > 1 aclara, k < 1 oscurece). */
function shade(hex: string, k: number) {
  return new THREE.Color(hex).multiplyScalar(k);
}

/**
 * Jugador generado por código, con proporciones realistas y articulaciones
 * (cadera, rodilla, hombro) para la animación procedural. Mira hacia +z.
 */
export function Footballer({ kit, number, code, name = '', look = DEFAULT_LOOK, stars = 0, boots = null, refs, keeper = false, shadows }: Props) {
  const skinHex = skinColor(look.skin);
  const hairHex = hairColor(look.hairColor);
  const style = hairStyle(look.hairStyle);
  const hair = hairGeometry(style);

  const mats = useMemo(() => {
    const shirtTex = kitTexture(kit, number, code, name, stars);
    const sleeveColor = kit.pattern === 'solid' || kit.pattern === 'sash' ? kit.primary : kit.secondary;
    return {
      shirt: new THREE.MeshStandardMaterial({ map: shirtTex, roughness: 0.78, metalness: 0 }),
      sleeve: new THREE.MeshStandardMaterial({ color: sleeveColor, roughness: 0.78 }),
      trim: new THREE.MeshStandardMaterial({ color: kit.accent, roughness: 0.6 }),
      shorts: new THREE.MeshStandardMaterial({ color: kit.shorts, roughness: 0.8 }),
      socks: new THREE.MeshStandardMaterial({ color: kit.socks, roughness: 0.85 }),
      skin: new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.58 }),
      lips: new THREE.MeshStandardMaterial({ color: shade(skinHex, 0.62), roughness: 0.6 }),
      hair: new THREE.MeshStandardMaterial({ color: hairHex, roughness: style === 'rapado' ? 1 : 0.82 }),
      eye: new THREE.MeshStandardMaterial({ color: '#2a1a10', roughness: 0.2 }),
      eyeWhite: new THREE.MeshStandardMaterial({ color: '#f4efe8', roughness: 0.4 }),
      boot: new THREE.MeshStandardMaterial({ color: boots?.color ?? '#111216', roughness: 0.35, metalness: boots?.color === '#d9a520' ? 0.6 : 0.1 }),
      bootAccent: new THREE.MeshStandardMaterial({ color: boots?.accent ?? (kit.accent === '#ffffff' ? '#f5c84b' : kit.accent), roughness: 0.4 }),
      glove: new THREE.MeshStandardMaterial({ color: '#f1f4f7', roughness: 0.55 }),
    };
  }, [kit, number, code, name, stars, skinHex, hairHex, style, boots?.color, boots?.accent]);

  const leg = (ref: RefObject<THREE.Group | null>, kneeRef: RefObject<THREE.Group | null> | undefined, x: number) => (
    <group ref={ref} position={[x, HIP_Y, 0]}>
      <mesh geometry={G.shorts} position={[0, -0.09, 0]} material={mats.shorts} castShadow={shadows} />
      <mesh geometry={G.thigh} position={[0, -0.27, 0]} material={mats.skin} castShadow={shadows} />
      <group ref={kneeRef} position={[0, -THIGH, 0]}>
        <mesh geometry={G.knee} position={[0, 0, 0.008]} material={mats.skin} castShadow={shadows} />
        <mesh geometry={G.shin} position={[0, -0.2, 0]} material={mats.socks} castShadow={shadows} />
        <mesh geometry={G.ankle} position={[0, -SHIN + 0.075, 0]} material={mats.socks} />
        <group position={[0, -SHIN + 0.035, 0]}>
          <mesh geometry={G.boot} material={mats.boot} castShadow={shadows} />
          <mesh geometry={G.studs} material={mats.bootAccent} />
        </group>
      </group>
    </group>
  );

  const arm = (ref: RefObject<THREE.Group | null>, x: number) => {
    const longSleeve = keeper;
    return (
      <group ref={ref} position={[x, SHOULDER_Y, 0]}>
        <mesh geometry={G.shoulder} material={mats.sleeve} castShadow={shadows} />
        <mesh geometry={G.sleeve} position={[0, -0.11, 0]} material={mats.sleeve} castShadow={shadows} />
        <mesh geometry={G.sleeveCuff} position={[0, -0.215, 0]} material={mats.trim} />
        <mesh geometry={G.upperArm} position={[0, -0.25, 0]} material={longSleeve ? mats.sleeve : mats.skin} castShadow={shadows} />
        <group position={[0, -0.33, 0]} rotation={[-0.18, 0, 0]}>
          <mesh geometry={G.forearm} position={[0, -0.13, 0]} material={longSleeve ? mats.sleeve : mats.skin} castShadow={shadows} />
          {keeper ? (
            <mesh geometry={G.glove} position={[0, -0.32, 0]} material={mats.glove} castShadow={shadows} />
          ) : (
            <mesh geometry={G.hand} position={[0, -0.3, 0.005]} material={mats.skin} castShadow={shadows} />
          )}
        </group>
      </group>
    );
  };

  return (
    <group ref={refs.root}>
      {leg(refs.legL, refs.kneeL, -0.088)}
      {leg(refs.legR, refs.kneeR, 0.088)}
      <group ref={refs.torso}>
        {/* Cintura del short */}
        <mesh geometry={G.waist} position={[0, HIP_Y + 0.02, 0]} scale={[1, 1, 0.68]} material={mats.shorts} castShadow={shadows} />
        <mesh geometry={G.waistCap} position={[0, HIP_Y - 0.08, 0]} scale={[1, 1, 0.68]} material={mats.shorts} />
        {/* Camiseta */}
        <mesh geometry={G.torso} scale={[1, 1, 0.64]} material={mats.shirt} castShadow={shadows} receiveShadow={shadows} />
        <mesh geometry={G.collar} position={[0, 1.605, 0.004]} scale={[1, 1, 0.82]} material={mats.trim} />
        <mesh geometry={G.neck} position={[0, 1.655, 0]} material={mats.skin} castShadow={shadows} />
        {/* Cabeza */}
        <group ref={refs.head} position={[0, HEAD_Y, 0]}>
          <mesh geometry={G.head} scale={HEAD_SCALE} material={mats.skin} castShadow={shadows} />
          <mesh geometry={G.ear} position={[-0.106, -0.005, -0.005]} scale={[0.5, 1, 0.8]} material={mats.skin} />
          <mesh geometry={G.ear} position={[0.106, -0.005, -0.005]} scale={[0.5, 1, 0.8]} material={mats.skin} />
          <mesh geometry={G.nose} position={[0, -0.012, 0.112]} material={mats.skin} />
          <mesh geometry={G.eyeWhite} position={[-0.037, 0.016, 0.097]} scale={[1.25, 0.85, 0.5]} material={mats.eyeWhite} />
          <mesh geometry={G.eyeWhite} position={[0.037, 0.016, 0.097]} scale={[1.25, 0.85, 0.5]} material={mats.eyeWhite} />
          <mesh geometry={G.eye} position={[-0.037, 0.015, 0.103]} material={mats.eye} />
          <mesh geometry={G.eye} position={[0.037, 0.015, 0.103]} material={mats.eye} />
          <mesh geometry={G.brow} position={[-0.039, 0.042, 0.103]} rotation={[0, 0, -0.08]} material={mats.hair} />
          <mesh geometry={G.brow} position={[0.039, 0.042, 0.103]} rotation={[0, 0, 0.08]} material={mats.hair} />
          <mesh geometry={G.mouth} position={[0, -0.055, 0.1]} material={mats.lips} />
          {hair && <mesh geometry={hair} position={[0, 0.006, -0.004]} scale={[HEAD_SCALE.x, HEAD_SCALE.y * 0.98, HEAD_SCALE.z]} material={mats.hair} castShadow={shadows} />}
        </group>
        {arm(refs.armL, -0.232)}
        {arm(refs.armR, 0.232)}
      </group>
    </group>
  );
}
