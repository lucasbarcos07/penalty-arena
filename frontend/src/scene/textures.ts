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
 * Envuelve todo el torso: u 0→0,5 es el frente (de la derecha del jugador a su izquierda)
 * y u 0,5→1 la espalda, con nombre y número. v 0 = cintura, v 1 = cuello.
 */
export function kitTexture(kit: KitDesign, number: number, code: string, name = '', stars = 0): THREE.CanvasTexture {
  const key = `${JSON.stringify(kit)}|${number}|${code}|${name}|${stars}`;
  const cached = kitCache.get(key);
  if (cached) return cached;
  const W = 1024;
  const H = 512;
  const [c, ctx] = makeCanvas(W, H);
  const half = W / 2;
  ctx.fillStyle = kit.primary;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = kit.secondary;
  switch (kit.pattern) {
    case 'stripes': {
      // Bastones verticales continuos alrededor del cuerpo (8 por lado).
      const n = 16;
      for (let i = 0; i < n; i++) if (i % 2 === 1) ctx.fillRect((i * W) / n, 0, W / n, H);
      break;
    }
    case 'hoops':
      for (let i = 0; i < 7; i++) if (i % 2 === 1) ctx.fillRect(0, (i * H) / 7, W, H / 7);
      break;
    case 'halves':
      // Lado izquierdo del jugador (frente y espalda) en el color secundario.
      ctx.fillRect(W * 0.25, 0, W * 0.5, H);
      break;
    case 'sash':
      for (const x0 of [0, half]) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x0, 0, half, H);
        ctx.clip();
        ctx.translate(x0 + half / 2, H / 2);
        ctx.rotate(x0 === 0 ? Math.PI / 5 : -Math.PI / 5);
        ctx.fillRect(-half, -40, half * 2, 80);
        ctx.restore();
      }
      break;
    case 'solid':
      break;
  }
  // Vivos: cuello y ruedo con el color de detalle; costuras laterales.
  ctx.fillStyle = kit.accent;
  ctx.fillRect(0, 0, W, 14);
  ctx.fillRect(0, H - 10, W, 10);
  ctx.globalAlpha = 0.5;
  for (const x of [0, half, W]) ctx.fillRect(x - 5, 0, 10, H);
  ctx.globalAlpha = 1;

  // Sombreado de tela: más oscuro hacia los costados y la cintura, pliegues suaves.
  const sideShade = ctx.createLinearGradient(0, 0, W, 0);
  for (const [stop, a] of [[0, 0.22], [0.25, 0], [0.5, 0.22], [0.75, 0], [1, 0.22]] as const) sideShade.addColorStop(stop, `rgba(0,0,0,${a})`);
  ctx.fillStyle = sideShade;
  ctx.fillRect(0, 0, W, H);
  const vShade = ctx.createLinearGradient(0, 0, 0, H);
  vShade.addColorStop(0, 'rgba(255,255,255,0.06)');
  vShade.addColorStop(0.6, 'rgba(0,0,0,0)');
  vShade.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = vShade;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(0,0,0,0.07)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 14; i++) {
    const x = (i * 73.3) % W;
    ctx.beginPath();
    ctx.moveTo(x, H * 0.55);
    ctx.quadraticCurveTo(x + 18, H * 0.78, x - 6, H);
    ctx.stroke();
  }

  // Textos: el canvas se estira más en horizontal que en vertical sobre el torso.
  const STRETCH = 1.3;
  const lum = (hex: string) => {
    const c = new THREE.Color(hex);
    return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  };
  // Borde que contrasta con la tela (en camisetas a bastones el número se lee sobre los dos colores).
  const bodyLum = (lum(kit.primary) + lum(kit.secondary)) / 2;
  const outline = (fill: string) => (lum(fill) > 0.5 ? 'rgba(10,14,24,0.9)' : bodyLum > 0.45 && lum(fill) > 0.25 ? 'rgba(10,14,24,0.9)' : 'rgba(255,255,255,0.95)');
  const text = (str: string, cx: number, cy: number, size: number, fill: string, maxWidth = Infinity) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.font = `700 ${size}px Oswald, "Arial Narrow", Arial, sans-serif`;
    const natural = ctx.measureText(str).width * STRETCH;
    const fit = natural > maxWidth ? maxWidth / natural : 1;
    ctx.scale(STRETCH * fit, 1);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(5, size * 0.12);
    ctx.strokeStyle = outline(fill);
    ctx.strokeText(str, 0, 0);
    ctx.fillStyle = fill;
    ctx.fillText(str, 0, 0);
    ctx.restore();
  };
  const ink = kit.accent;
  // Frente: escudo genérico con el código del club (pecho izquierdo) y número chico (derecho).
  if (code) {
    const bx = W * 0.335;
    const by = H * 0.43;
    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(STRETCH, 1);
    ctx.beginPath();
    ctx.moveTo(-26, -30);
    ctx.lineTo(26, -30);
    ctx.lineTo(26, 6);
    ctx.quadraticCurveTo(26, 26, 0, 36);
    ctx.quadraticCurveTo(-26, 26, -26, 6);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.stroke();
    ctx.restore();
    text(code, bx, by + 2, 20, kit.primary === ink ? kit.secondary : kit.primary);
    // Estrellas de campeón sobre el escudo (hasta 5 dibujadas).
    const n = Math.min(5, stars);
    for (let i = 0; i < n; i++) {
      const sx = bx + (i - (n - 1) / 2) * 30;
      const sy = by - 52;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(STRETCH, 1);
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 === 0 ? 13 : 5.5;
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fillStyle = '#f5c84b';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(60,40,5,0.8)';
      ctx.stroke();
      ctx.restore();
    }
  }
  text(String(number), W * 0.165, H * 0.44, 46, ink);
  // Espalda: nombre arriba y número grande.
  const back = W * 0.75;
  if (name) {
    const label = name.toUpperCase();
    text(label, back, H * 0.36, 46, ink, half * 0.5);
  }
  text(String(number), back, H * 0.62, 150, ink);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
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
