import * as THREE from 'three';
import type { KitDesign } from '@pa/shared';
import {
  GOAL_HALF_WIDTH,
  GOAL_LINE_Z,
} from '@pa/game-engine';

const kitCache = new Map<string, THREE.CanvasTexture>();

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D no disponible');
  return [c, ctx];
}

/**
 * Textura de camiseta generada por código (diseño original, no oficial).
 * Mitad izquierda del canvas = frente, mitad derecha = espalda (con número).
 */
export function kitTexture(kit: KitDesign, number: number, code: string): THREE.CanvasTexture {
  const key = `${JSON.stringify(kit)}|${number}|${code}`;
  const cached = kitCache.get(key);
  if (cached) return cached;
  const W = 512;
  const H = 256;
  const [c, ctx] = makeCanvas(W, H);
  for (const half of [0, 1]) {
    const x0 = half * (W / 2);
    const w = W / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, 0, w, H);
    ctx.clip();
    ctx.fillStyle = kit.primary;
    ctx.fillRect(x0, 0, w, H);
    ctx.fillStyle = kit.secondary;
    switch (kit.pattern) {
      case 'stripes':
        for (let i = 0; i < 6; i++) if (i % 2 === 1) ctx.fillRect(x0 + (i * w) / 6, 0, w / 6, H);
        break;
      case 'hoops':
        for (let i = 0; i < 6; i++) if (i % 2 === 1) ctx.fillRect(x0, (i * H) / 6, w, H / 6);
        break;
      case 'halves':
        ctx.fillRect(half === 0 ? x0 + w / 2 : x0, 0, w / 2, H);
        break;
      case 'sash': {
        ctx.translate(x0 + w / 2, H / 2);
        ctx.rotate(half === 0 ? -Math.PI / 4 : Math.PI / 4);
        ctx.fillRect(-w, -22, w * 2, 44);
        break;
      }
      case 'solid':
        // vivos en cuello y mangas
        ctx.fillRect(x0, 0, w, 10);
        break;
    }
    ctx.restore();
  }
  // Frente: código del club pequeño. Espalda: número grande.
  const accentStroke = (fill: string) => {
    ctx.fillStyle = fill;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 4;
  };
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  accentStroke(kit.accent);
  ctx.font = 'bold 26px Oswald, Arial, sans-serif';
  ctx.strokeText(code, W * 0.25 + 40, 70);
  ctx.fillText(code, W * 0.25 + 40, 70);
  ctx.font = 'bold 130px Oswald, Arial, sans-serif';
  ctx.strokeText(String(number), W * 0.75, H * 0.52);
  ctx.fillText(String(number), W * 0.75, H * 0.52);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  kitCache.set(key, tex);
  return tex;
}

/** Área de la cancha cubierta por la textura (metros). */
export const PITCH_TEX_AREA = { minX: -36, maxX: 36, minZ: -45, maxZ: 17 };

/** Césped con franjas, ruido y marcas reglamentarias. */
export function pitchTexture(size: number): THREE.CanvasTexture {
  const { minX, maxX, minZ, maxZ } = PITCH_TEX_AREA;
  const wM = maxX - minX;
  const hM = maxZ - minZ;
  const W = size;
  const H = Math.round((size * hM) / wM);
  const [c, ctx] = makeCanvas(W, H);
  const px = W / wM;
  // Conversión mundo → píxeles. El plano rotado -90° en X mapea la fila superior del canvas
  // (v = 1 con flipY) a -z, así que la Y del canvas crece con z.
  const X = (x: number) => (x - minX) * px;
  const Y = (z: number) => (z - minZ) * px;

  // Franjas (cada 5,5 m desde la línea de gol)
  for (let z = GOAL_LINE_Z; z > minZ - 6; z -= 5.5) {
    const even = Math.round((GOAL_LINE_Z - z) / 5.5) % 2 === 0;
    ctx.fillStyle = even ? '#2f7d32' : '#28702b';
    ctx.fillRect(0, Y(z - 5.5), W, 5.5 * px);
  }
  ctx.fillStyle = '#2b742e';
  ctx.fillRect(0, Y(GOAL_LINE_Z), W, H - Y(GOAL_LINE_Z));

  // Ruido de césped
  const img = ctx.getImageData(0, 0, W, H);
  let seed = 1234567;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * 18;
    img.data[i] = Math.max(0, Math.min(255, img.data[i]! + n * 0.4));
    img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1]! + n));
    img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2]! + n * 0.3));
  }
  ctx.putImageData(img, 0, 0);

  // Marcas (12 cm)
  ctx.strokeStyle = 'rgba(245,248,245,0.92)';
  ctx.fillStyle = 'rgba(245,248,245,0.92)';
  ctx.lineWidth = Math.max(2, 0.12 * px);
  const line = (x1: number, z1: number, x2: number, z2: number) => {
    ctx.beginPath();
    ctx.moveTo(X(x1), Y(z1));
    ctx.lineTo(X(x2), Y(z2));
    ctx.stroke();
  };
  const halfW = 34;
  const halfwayZ = GOAL_LINE_Z - 52.5;
  line(-halfW, GOAL_LINE_Z, halfW, GOAL_LINE_Z); // línea de gol
  line(-halfW, GOAL_LINE_Z, -halfW, halfwayZ); // laterales
  line(halfW, GOAL_LINE_Z, halfW, halfwayZ);
  // Área grande 40,32 × 16,5
  const pa = 20.16;
  line(-pa, GOAL_LINE_Z, -pa, GOAL_LINE_Z - 16.5);
  line(pa, GOAL_LINE_Z, pa, GOAL_LINE_Z - 16.5);
  line(-pa, GOAL_LINE_Z - 16.5, pa, GOAL_LINE_Z - 16.5);
  // Área chica 18,32 × 5,5
  const ga = 9.16;
  line(-ga, GOAL_LINE_Z, -ga, GOAL_LINE_Z - 5.5);
  line(ga, GOAL_LINE_Z, ga, GOAL_LINE_Z - 5.5);
  line(-ga, GOAL_LINE_Z - 5.5, ga, GOAL_LINE_Z - 5.5);
  // Punto penal
  ctx.beginPath();
  ctx.arc(X(0), Y(0), 0.16 * px, 0, Math.PI * 2);
  ctx.fill();
  // Medialuna (radio 9,15 desde el punto penal, fuera del área)
  const arcZ = GOAL_LINE_Z - 16.5;
  const dz = 0 - arcZ; // distancia del punto penal al borde del área (negativa si está dentro)
  const angle = Math.acos(Math.min(1, Math.abs(dz) / 9.15));
  ctx.beginPath();
  ctx.arc(X(0), Y(0), 9.15 * px, -Math.PI / 2 - angle, -Math.PI / 2 + angle);
  ctx.stroke();
  // Arcos de esquina
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(X(sx * halfW), Y(GOAL_LINE_Z), 1 * px, sx < 0 ? -Math.PI / 2 : Math.PI, sx < 0 ? 0 : (3 * Math.PI) / 2);
    ctx.stroke();
  }
  // Mitad de cancha y círculo central (parcial, se ve a lo lejos)
  line(-halfW, halfwayZ, halfW, halfwayZ);
  ctx.beginPath();
  ctx.arc(X(0), Y(halfwayZ), 9.15 * px, 0, Math.PI * 2);
  ctx.stroke();
  // Postes en el piso (sombra de la base del arco)
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(X(-GOAL_HALF_WIDTH - 0.1), Y(GOAL_LINE_Z), (GOAL_HALF_WIDTH * 2 + 0.2) * px, 2 * px);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Textura de red (cuadrícula blanca con transparencia). */
export function netTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  ctx.clearRect(0, 0, 64, 64);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeCanvasTexture(w: number, h: number) {
  const [c, ctx] = makeCanvas(w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { canvas: c, ctx, tex };
}
