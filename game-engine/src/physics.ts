import {
  BALL_DRAG,
  BALL_GROUND_FRICTION,
  BALL_GROUND_RESTITUTION,
  BALL_MAGNUS,
  BALL_RADIUS,
  GOAL_HALF_WIDTH,
  GOAL_HEIGHT,
  GOAL_LINE_Z,
  GRAVITY,
  POST_RADIUS,
  POST_RESTITUTION,
  SIM_DT,
} from './constants';
import { dot, len, normalize, scale, sub, v3, type Vec3 } from './vec';

export interface BallState {
  p: Vec3;
  v: Vec3;
}

/** Aceleración de la pelota: gravedad + arrastre cuadrático + Magnus (efecto lateral). */
export function ballAcceleration(v: Vec3, curve: number): Vec3 {
  const speed = len(v);
  const drag = -BALL_DRAG * speed;
  // -(ŷ × v) = (-v.z, 0, v.x): curva lateral perpendicular al avance.
  // curve > 0 ⇒ la pelota se curva hacia -x, que es la DERECHA del pateador.
  const m = BALL_MAGNUS * curve;
  return v3(drag * v.x - m * v.z, -GRAVITY + drag * v.y, drag * v.z + m * v.x);
}

/** Un paso de integración semi-implícita de Euler (determinista, paso fijo). */
export function stepBall(s: BallState, curve: number, dt = SIM_DT): void {
  const a = ballAcceleration(s.v, curve);
  s.v.x += a.x * dt;
  s.v.y += a.y * dt;
  s.v.z += a.z * dt;
  s.p.x += s.v.x * dt;
  s.p.y += s.v.y * dt;
  s.p.z += s.v.z * dt;
}

/** Rebote contra el césped. Devuelve true si hubo contacto. */
export function collideGround(s: BallState): boolean {
  if (s.p.y >= BALL_RADIUS) return false;
  s.p.y = BALL_RADIUS;
  if (s.v.y < 0) {
    s.v.y = -s.v.y * BALL_GROUND_RESTITUTION;
    if (Math.abs(s.v.y) < 0.4) s.v.y = 0;
    s.v.x *= BALL_GROUND_FRICTION;
    s.v.z *= BALL_GROUND_FRICTION;
  } else {
    // rodando
    s.v.x *= 0.995;
    s.v.z *= 0.995;
  }
  return true;
}

/** Refleja la velocidad sobre una normal con restitución. */
function reflect(s: BallState, n: Vec3, restitution: number): void {
  const vn = dot(s.v, n);
  if (vn >= 0) return;
  s.v.x -= (1 + restitution) * vn * n.x;
  s.v.y -= (1 + restitution) * vn * n.y;
  s.v.z -= (1 + restitution) * vn * n.z;
}

export type WoodworkHit = 'post' | 'crossbar' | null;

/**
 * Colisión contra palos (cilindros verticales) y travesaño (cilindro horizontal).
 * Los ejes de los cilindros están en el borde interno + radio.
 */
export function collideWoodwork(s: BallState): WoodworkHit {
  const minDist = BALL_RADIUS + POST_RADIUS;
  const postZ = GOAL_LINE_Z + POST_RADIUS;
  const barY = GOAL_HEIGHT + POST_RADIUS;
  for (const side of [-1, 1]) {
    const postX = side * (GOAL_HALF_WIDTH + POST_RADIUS);
    if (s.p.y <= barY + POST_RADIUS) {
      const d = v3(s.p.x - postX, 0, s.p.z - postZ);
      const dist = len(d);
      if (dist < minDist && dist > 1e-6) {
        const n = scale(d, 1 / dist);
        s.p.x = postX + n.x * minDist;
        s.p.z = postZ + n.z * minDist;
        reflect(s, n, POST_RESTITUTION);
        return 'post';
      }
    }
  }
  if (Math.abs(s.p.x) <= GOAL_HALF_WIDTH + POST_RADIUS) {
    const d = v3(0, s.p.y - barY, s.p.z - postZ);
    const dist = len(d);
    if (dist < minDist && dist > 1e-6) {
      const n = scale(d, 1 / dist);
      s.p.y = barY + n.y * minDist;
      s.p.z = postZ + n.z * minDist;
      reflect(s, n, POST_RESTITUTION);
      return 'crossbar';
    }
  }
  return null;
}

/** Colisión esfera–cápsula (pelota contra el cuerpo del arquero). */
export function collideCapsule(
  s: BallState,
  closest: Vec3,
  capsuleRadius: number,
  restitution: number,
): boolean {
  const d = sub(s.p, closest);
  const dist = len(d);
  const minDist = BALL_RADIUS + capsuleRadius;
  if (dist >= minDist) return false;
  const n = dist > 1e-6 ? scale(d, 1 / dist) : normalize(v3(0, 0, -1));
  s.p.x = closest.x + n.x * minDist;
  s.p.y = closest.y + n.y * minDist;
  s.p.z = closest.z + n.z * minDist;
  reflect(s, n, restitution);
  return true;
}
