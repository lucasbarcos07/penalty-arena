import {
  BALL_RADIUS,
  FRAME_EVERY,
  GOAL_HALF_WIDTH,
  GOAL_HEIGHT,
  GOAL_LINE_Z,
  KICK_TIME,
  NET_DEPTH,
  POST_KICK_SIM,
  SIM_DT,
} from './constants';
import { keeperStateAt } from './goalkeeper';
import { collideCapsule, collideGround, collideWoodwork, stepBall, type BallState } from './physics';
import { BALL_SPOT, computeLaunch } from './shot';
import type { BallFrame, KeeperInput, ShotInput, ShotOutcome, ShotResult, SimEvent } from './types';
import { sanitizeKeeper, sanitizeShot } from './validate';
import { closestOnSegment, len, sub, v3, type Vec3 } from './vec';

const KEEPER_RESTITUTION = 0.3;
/** Distancia a las manos considerada "punta de dedos". */
const FINGERTIP_ZONE = 0.12;
const FINGERTIP_MIN_SPEED = 25;
/** Tiempo que se sigue simulando después de decidirse el resultado (para animación). */
const AFTER_DECISION = 1.3;

/**
 * Simula un penal completo de forma determinista.
 * Mismo (shot, keeper, seed) ⇒ mismo resultado, en el navegador o en el servidor.
 */
/**
 * `keeperIn = null` simula un arco vacío (entrenamientos de puntería).
 */
export function simulatePenalty(shotIn: ShotInput, keeperIn: KeeperInput | null, seed: number): ShotResult {
  const shot = sanitizeShot(shotIn);
  const keeper = keeperIn === null ? null : sanitizeKeeper(keeperIn);
  const launch = computeLaunch(shot, seed >>> 0);

  const s: BallState = { p: { ...BALL_SPOT }, v: { ...launch.velocity } };
  const frames: BallFrame[] = [{ t: KICK_TIME, x: s.p.x, y: s.p.y, z: s.p.z }];
  const events: SimEvent[] = [{ type: 'kick', t: KICK_TIME, pos: { ...s.p } }];

  let outcome: ShotOutcome | null = null;
  let decidedAt = KICK_TIME + POST_KICK_SIM;
  let keeperTouched = false;
  let woodworkTouched = false;
  let insideGoal = false;
  let goalPlanePoint: Vec3 | null = null;
  let prevZ = s.p.z;

  const decide = (o: ShotOutcome, t: number) => {
    if (outcome) return;
    outcome = o;
    decidedAt = t;
  };

  const steps = Math.round(POST_KICK_SIM / SIM_DT);
  for (let i = 1; i <= steps; i++) {
    const t = KICK_TIME + i * SIM_DT;
    stepBall(s, shot.curve);

    // Arquero (solo puede tocar la pelota antes de que entre al arco).
    if (keeper && !insideGoal) {
      const k = keeperStateAt(keeper, t);
      const closest = closestOnSegment(s.p, k.feet, k.hands);
      if (!keeperTouched && collideCapsule(s, closest, k.radius, KEEPER_RESTITUTION)) {
        events.push({ type: 'keeper-touch', t, pos: { ...s.p } });
        keeperTouched = true;
        // Contacto firme: rechaza. Contacto con la punta de los dedos ante un tiro fuerte: solo desvía.
        const fingertip = len(sub(closest, k.hands)) < FINGERTIP_ZONE;
        if (fingertip && launch.speed >= FINGERTIP_MIN_SPEED) {
          s.v.z *= 0.55;
          s.v.y += 1.2;
        } else {
          s.v.z = -Math.abs(s.v.z) * 0.3;
          s.v.x *= 0.5;
        }
      }
    }

    const wood = collideWoodwork(s);
    if (wood) {
      woodworkTouched = true;
      events.push({ type: wood, t, pos: { ...s.p } });
    }

    collideGround(s);

    // Cruce del plano de la línea de gol (pelota completa).
    const lineZ = GOAL_LINE_Z + BALL_RADIUS;
    if (!outcome && prevZ < lineZ && s.p.z >= lineZ) {
      goalPlanePoint = { ...s.p };
      const inFrame = Math.abs(s.p.x) <= GOAL_HALF_WIDTH && s.p.y <= GOAL_HEIGHT;
      if (inFrame) {
        insideGoal = true;
        events.push({ type: 'goal-line', t, pos: { ...s.p } });
        decide('goal', t);
      } else {
        events.push({ type: 'out', t, pos: { ...s.p } });
        decide(keeperTouched ? 'save' : woodworkTouched ? 'post' : 'miss', t);
      }
    }
    prevZ = s.p.z;

    if (insideGoal) constrainToNet(s, events, t);

    // Pelota detenida o devuelta hacia la cancha sin cruzar la línea.
    if (!outcome) {
      const stopped = len(s.v) < 0.5 && s.p.y <= BALL_RADIUS + 1e-3;
      const goingBack = s.v.z < 0 && (keeperTouched || woodworkTouched);
      if (stopped || (goingBack && s.p.z < GOAL_LINE_Z - 0.5)) {
        decide(keeperTouched ? 'save' : woodworkTouched ? 'post' : 'miss', t);
      }
    }

    if (i % FRAME_EVERY === 0) frames.push({ t, x: s.p.x, y: s.p.y, z: s.p.z });
    if (outcome && t - decidedAt > AFTER_DECISION) break;
  }

  if (!outcome) decide(keeperTouched ? 'save' : woodworkTouched ? 'post' : 'miss', decidedAt);

  return {
    outcome: outcome ?? 'miss',
    decidedAt,
    frames,
    events,
    goalPlanePoint,
    launchSpeed: launch.speed,
    seed: seed >>> 0,
  };
}

/** La red frena la pelota dentro del arco. */
function constrainToNet(s: BallState, events: SimEvent[], t: number) {
  const back = GOAL_LINE_Z + NET_DEPTH - BALL_RADIUS;
  let touched = false;
  if (s.p.z > back) {
    s.p.z = back;
    s.v.z = -s.v.z * 0.08;
    s.v.x *= 0.5;
    s.v.y *= 0.5;
    touched = true;
  }
  const side = GOAL_HALF_WIDTH - BALL_RADIUS;
  if (Math.abs(s.p.x) > side) {
    s.p.x = Math.sign(s.p.x) * side;
    s.v.x = -s.v.x * 0.1;
    s.v.z *= 0.6;
    touched = true;
  }
  const top = GOAL_HEIGHT - BALL_RADIUS;
  if (s.p.y > top) {
    s.p.y = top;
    s.v.y = -Math.abs(s.v.y) * 0.1;
    touched = true;
  }
  if (touched && !events.some((e) => e.type === 'net')) {
    events.push({ type: 'net', t, pos: v3(s.p.x, s.p.y, s.p.z) });
  }
}
