import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import {
  BALL_RADIUS,
  GOAL_HALF_WIDTH,
  GOAL_HEIGHT,
  GOAL_LINE_Z,
  KICK_TIME,
  keeperStateAt,
} from '@pa/game-engine';
import { live } from '../game/live';
import { humanKeeps, shooterIndex, useGame } from '../game/store';
import { aimToGoalPoint } from '@pa/game-engine';
import { shopItemOfKind } from '@pa/shared';
import { BALL_SKINS_DEFAULT, ballSkin } from './ballSkins';
import { applyCelebration } from './celebrations';
import { Footballer, type BodyRefs } from './Footballer';
import { sampleBall } from './sampling';
import { makeCanvasTexture } from './textures';

function useBodyRefs(): BodyRefs {
  return {
    root: useRef<THREE.Group>(null),
    legL: useRef<THREE.Group>(null),
    legR: useRef<THREE.Group>(null),
    armL: useRef<THREE.Group>(null),
    armR: useRef<THREE.Group>(null),
    torso: useRef<THREE.Group>(null),
    kneeL: useRef<THREE.Group>(null),
    kneeR: useRef<THREE.Group>(null),
    head: useRef<THREE.Group>(null),
  };
}

const smooth = (a: number, b: number, t: number) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

// Diestro: arranca desde su izquierda (+x) y apoya el pie de apoyo al costado de la pelota.
// En el modelo, la pierna en x local negativa es la DERECHA del jugador (mira hacia +z).
const RUN_START = new THREE.Vector3(1.45, 0, -2.9);
const PLANT = new THREE.Vector3(0.3, 0, -0.34);
const FOLLOW = new THREE.Vector3(1.5, 0, 0.1);

export function Shooter({ shadows }: { shadows: boolean }) {
  const refs = useBodyRefs();
  const sides = useGame((s) => s.sides);
  const idx = useGame(shooterIndex);
  const side = sides[idx];
  const number = idx === 0 ? 10 : 9;
  const isBot = useGame((s) => s.mode !== 'local' && idx === 1);

  useFrame(({ clock }) => {
    const root = refs.root.current;
    if (!root) return;
    const { phase, lastOutcome } = useGame.getState();
    const t = live.running ? live.t : phase === 'result' ? 3 : -1;
    const time = clock.elapsedTime;
    const pos = new THREE.Vector3();
    let yaw = Math.atan2(PLANT.x - RUN_START.x, PLANT.z - RUN_START.z);
    let legSwingL = 0;
    let legSwingR = 0;
    let armSwing = 0;
    let armsUp = 0;
    let handsOnHead = 0;
    let lift = 0;
    let kneeL = 0.08;
    let kneeR = 0.08;
    let lean = 0.04;
    let celebrating = false;

    if (t < 0) {
      pos.copy(RUN_START);
      legSwingL = Math.sin(time * 2) * 0.03;
      armSwing = Math.sin(time * 2) * 0.04;
    } else if (t < KICK_TIME) {
      const k = smooth(0, KICK_TIME * 0.92, t);
      pos.lerpVectors(RUN_START, PLANT, k);
      const cycle = Math.sin(t * 15);
      legSwingL = cycle * 0.7;
      legSwingR = -cycle * 0.7;
      armSwing = cycle * 0.6;
      // Rodillas: se doblan cuando la pierna va hacia atrás (fase de recogida).
      kneeL = 0.25 + Math.max(0, -cycle) * 1.15;
      kneeR = 0.25 + Math.max(0, cycle) * 1.15;
      lean = 0.16 * (1 - smooth(KICK_TIME - 0.25, KICK_TIME, t)) + 0.1;
      lift = Math.abs(Math.cos(t * 15)) * 0.05 * (1 - smooth(KICK_TIME - 0.3, KICK_TIME, t));
      // Preparación del disparo: pierna derecha atrás.
      const windup = smooth(KICK_TIME - 0.22, KICK_TIME - 0.06, t);
      legSwingL = THREE.MathUtils.lerp(legSwingL, 1.1, windup);
      legSwingR = THREE.MathUtils.lerp(legSwingR, -0.2, windup);
      kneeL = THREE.MathUtils.lerp(kneeL, 1.5, windup);
      kneeR = THREE.MathUtils.lerp(kneeR, 0.35, windup);
    } else {
      const after = t - KICK_TIME;
      const k = smooth(0, 0.9, after);
      pos.lerpVectors(PLANT, FOLLOW, k);
      yaw = THREE.MathUtils.lerp(yaw, 0, smooth(0, 0.3, after));
      // Golpe y acompañamiento
      const strike = smooth(-0.06, 0.12, after);
      legSwingL = THREE.MathUtils.lerp(1.1, -1.35, strike) * (1 - smooth(0.35, 0.8, after));
      kneeL = THREE.MathUtils.lerp(1.5, 0.05, smooth(-0.06, 0.06, after)) + 0.3 * smooth(0.35, 0.8, after);
      kneeR = 0.3 * (1 - smooth(0.2, 0.6, after)) + 0.08;
      lean = -0.12 * strike * (1 - smooth(0.3, 0.8, after)) + 0.04;
      armSwing = -0.4 * (1 - smooth(0.2, 0.7, after));
      if (phase === 'result' && lastOutcome) {
        if (lastOutcome === 'goal') {
          celebrating = true;
          armsUp = 1;
          lift = Math.abs(Math.sin(time * 6)) * 0.35;
          yaw = Math.PI; // gira hacia la cámara a festejar
        } else {
          handsOnHead = 1;
        }
      }
    }
    root.position.set(pos.x, lift, pos.z);
    root.rotation.y = yaw;
    refs.legL.current!.rotation.x = -legSwingL;
    refs.legR.current!.rotation.x = -legSwingR;
    if (refs.kneeL?.current) refs.kneeL.current.rotation.x = kneeL;
    if (refs.kneeR?.current) refs.kneeR.current.rotation.x = kneeR;
    if (refs.torso.current) refs.torso.current.rotation.x = lean;
    if (refs.head?.current) refs.head.current.rotation.x = -lean * 0.6 + (handsOnHead ? 0.25 : 0);
    const armL = refs.armL.current!;
    const armR = refs.armR.current!;
    armL.rotation.x = armSwing * (1 - armsUp) - handsOnHead * 2.5;
    armR.rotation.x = -armSwing * (1 - armsUp) - handsOnHead * 2.5;
    armL.rotation.z = -0.15 - armsUp * 2.6 + handsOnHead * 0.7;
    armR.rotation.z = 0.15 + armsUp * 2.6 - handsOnHead * 0.7;
    root.rotation.z = 0;
    armL.rotation.y = 0;
    armR.rotation.y = 0;
    refs.torso.current!.rotation.z = 0;
    if (refs.head?.current) refs.head.current.rotation.z = 0;
    const cel = celebrating ? useGame.getState().sides[shooterIndex(useGame.getState())].gear.celebration : null;
    if (cel) applyCelebration(refs, cel, time, 0);
  });

  const boots = shopItemOfKind(side.gear.boots, 'boots');

  return (
    <Footballer
      kit={side.kit}
      number={isBot ? 99 : number}
      code={side.club?.code ?? ''}
      name={side.shirtName}
      look={side.look}
      stars={side.titles}
      boots={boots ? { color: boots.color, accent: boots.accent } : null}
      refs={refs}
      shadows={shadows}
    />
  );
}

const tmpQ = new THREE.Quaternion();
const yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
const UP = new THREE.Vector3(0, 1, 0);
const axisV = new THREE.Vector3();

export function Keeper({ shadows }: { shadows: boolean }) {
  const refs = useBodyRefs();
  const sides = useGame((s) => s.sides);
  const idx = useGame(shooterIndex);
  const keeperSide = sides[idx === 0 ? 1 : 0];

  useFrame(({ clock }) => {
    const root = refs.root.current;
    if (!root) return;
    const gs = useGame.getState();
    const { phase, lastOutcome } = gs;
    const empty = gs.mode === 'practice' && (gs.drill === 'aim' || gs.drill === 'power' || gs.drill === 'curve');
    root.visible = !empty;
    if (empty) return;
    const t = live.running ? live.t : -1;
    const st = keeperStateAt(live.keeper, t);
    const time = clock.elapsedTime;

    axisV.set(st.hands.x - st.feet.x, st.hands.y - st.feet.y, st.hands.z - st.feet.z).normalize();
    // El modelo mide ~2.1 m pies→manos con brazos arriba; su centro está a 1.05 m.
    tmpQ.setFromUnitVectors(UP, axisV);
    root.quaternion.copy(tmpQ).multiply(yawQ);
    const centerOffset = new THREE.Vector3(0, 1.05, 0).applyQuaternion(root.quaternion);
    root.position.set(st.center.x - centerOffset.x, st.center.y - centerOffset.y, st.center.z - centerOffset.z);

    const dive = st.diveProgress;
    let armsUp = dive;
    let crouch = 0;
    if (st.phase === 'ready') {
      // Balanceo visual mínimo (el motor lo considera quieto en el centro).
      crouch = 0.12 + Math.sin(time * 3) * 0.03;
      root.position.x += Math.sin(time * 1.7) * 0.03;
      armsUp = 0;
    }
    if (phase === 'result' && lastOutcome === 'save' && st.phase === 'ground') armsUp = 1;
    const armL = refs.armL.current!;
    const armR = refs.armR.current!;
    armL.rotation.z = -0.55 - armsUp * 2.45;
    armR.rotation.z = 0.55 + armsUp * 2.45;
    armL.rotation.x = -0.25 * (1 - armsUp);
    armR.rotation.x = -0.25 * (1 - armsUp);
    refs.legL.current!.rotation.z = -0.12 - dive * 0.1;
    refs.legR.current!.rotation.z = 0.12 + dive * 0.1;
    refs.legL.current!.rotation.x = -crouch * 2;
    refs.legR.current!.rotation.x = -crouch * 2;
    refs.torso.current!.position.y = -crouch * 0.4;
    refs.torso.current!.rotation.x = crouch * 1.2;
    if (refs.kneeL?.current) refs.kneeL.current.rotation.x = crouch * 3.2 + dive * 0.25;
    if (refs.kneeR?.current) refs.kneeR.current.rotation.x = crouch * 3.2 + dive * 0.1;
    if (refs.head?.current) refs.head.current.rotation.x = -crouch * 0.9;
  });

  const keeperBoots = shopItemOfKind(keeperSide.gear.boots, 'boots');
  return (
    <Footballer
      kit={keeperSide.keeperKit}
      number={1}
      code=""
      name={keeperSide.shirtName}
      look={keeperSide.look}
      boots={keeperBoots ? { color: keeperBoots.color, accent: keeperBoots.accent } : null}
      refs={refs}
      shadows={shadows}
      keeper
    />
  );
}

function ballTexture(skin: { base: string; panels: string; stripe: string } = BALL_SKINS_DEFAULT) {
  const { ctx, tex, canvas } = makeCanvasTexture(256, 128);
  ctx.fillStyle = skin.base;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = skin.panels;
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 3; j++) {
      const cx = i * 44 + (j % 2) * 22 + 10;
      const cy = 20 + j * 44;
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.lineTo(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.fillStyle = skin.stripe;
  ctx.fillRect(0, 62, canvas.width, 4);
  tex.needsUpdate = true;
  return tex;
}

const ballTexCache = new Map<string, THREE.CanvasTexture>();
export function ballTextureFor(id: string | null) {
  const key = id ?? 'base';
  let t = ballTexCache.get(key);
  if (!t) {
    t = ballTexture(ballSkin(id));
    ballTexCache.set(key, t);
  }
  return t;
}

export function Ball({ shadows }: { shadows: boolean }) {
  const ref = useRef<THREE.Mesh>(null);
  const shadowRef = useRef<THREE.Mesh>(null);
  const ballId = useGame((s) => s.sides[shooterIndex(s)]?.gear.ball ?? null);
  const tex = useMemo(() => ballTextureFor(ballId), [ballId]);
  const blob = useMemo(() => {
    const { ctx, tex: t, canvas } = makeCanvasTexture(64, 64);
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(0,0,0,0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    t.needsUpdate = true;
    return t;
  }, []);
  const prev = useRef(new THREE.Vector3(0, BALL_RADIUS, 0));

  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const p = live.running || useGame.getState().phase === 'result' ? sampleBall(live.result, live.t) : sampleBall(null, 0);
    m.position.set(p.x, p.y, p.z);
    const d = new THREE.Vector3(p.x, p.y, p.z).sub(prev.current);
    const dist = d.length();
    if (dist > 1e-4) {
      // Rotación por rodadura/vuelo + efecto
      const axis = new THREE.Vector3(d.z, 0, -d.x).normalize();
      m.rotateOnWorldAxis(axis, dist / BALL_RADIUS);
      const curve = live.shot?.curve ?? 0;
      m.rotateOnWorldAxis(UP, curve * dist * 3);
    }
    prev.current.set(p.x, p.y, p.z);
    const s = shadowRef.current;
    if (s) {
      s.position.set(p.x, 0.012, p.z);
      const h = Math.max(0, p.y - BALL_RADIUS);
      const k = 1 / (1 + h * 0.6);
      s.scale.setScalar(0.5 * (1 + h * 0.3));
      (s.material as THREE.MeshBasicMaterial).opacity = 0.8 * k;
    }
  });

  return (
    <group>
      <mesh ref={ref} castShadow={shadows}>
        <sphereGeometry args={[BALL_RADIUS, 24, 16]} />
        <meshStandardMaterial map={tex} roughness={0.45} />
      </mesh>
      <mesh ref={shadowRef} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={blob} transparent depthWrite={false} />
      </mesh>
    </group>
  );
}

/** Mira del pateador, indicador del arquero y dirección elegida (se tira solo en el remate). */
export function AimMarkers() {
  const shooterRef = useRef<THREE.Group>(null);
  const keeperRef = useRef<THREE.Group>(null);
  const targetRef = useRef<THREE.Group>(null);
  const choiceRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const gs = useGame.getState();
    const { phase } = gs;
    const s = shooterRef.current;
    const k = keeperRef.current;
    const tg = targetRef.current;
    if (tg) {
      tg.visible = !!live.target && (phase === 'aim' || phase === 'live' || phase === 'result');
      if (live.target) {
        const tp = aimToGoalPoint(live.target.u, live.target.v);
        tg.position.set(tp.x, tp.y, GOAL_LINE_Z - 0.05);
        tg.scale.setScalar(live.target.r);
        tg.rotation.z = clock.elapsedTime * 0.6;
      }
    }
    if (s) {
      s.visible = phase === 'aim';
      const p = aimToGoalPoint(live.aim.u, live.aim.v);
      s.position.set(p.x, p.y, GOAL_LINE_Z - 0.15);
      const pulse = 1 + Math.sin(clock.elapsedTime * 6) * 0.06 + (live.charging ? live.power * 0.4 : 0);
      s.scale.setScalar(pulse);
    }
    if (k) {
      k.visible = phase === 'live' && humanKeeps(gs) && live.keeper.diveTime === null && live.t < KICK_TIME + 0.8;
      k.position.set(live.keeperDir.u * GOAL_HALF_WIDTH, live.keeperDir.v * GOAL_HEIGHT, GOAL_LINE_Z - 0.3);
    }
    const c = choiceRef.current;
    if (c) {
      // Dirección elegida: se ve hasta que el arquero se tira en el remate.
      const ch = live.keeperChoice;
      c.visible = phase === 'live' && humanKeeps(gs) && !!ch && live.keeper.diveTime === null;
      if (ch) {
        c.position.set(ch.u * GOAL_HALF_WIDTH, ch.v * GOAL_HEIGHT, GOAL_LINE_Z - 0.32);
        c.scale.setScalar(1 + Math.sin(clock.elapsedTime * 8) * 0.08);
      }
    }
  });
  return (
    <>
      <group ref={shooterRef}>
        <mesh>
          <ringGeometry args={[0.2, 0.26, 40]} />
          <meshBasicMaterial color="#f5c84b" toneMapped={false} transparent opacity={0.95} depthTest={false} side={THREE.DoubleSide} />
        </mesh>
        <mesh>
          <circleGeometry args={[0.05, 20]} />
          <meshBasicMaterial color="#ffffff" toneMapped={false} depthTest={false} side={THREE.DoubleSide} />
        </mesh>
      </group>
      <group ref={targetRef}>
        <mesh>
          <ringGeometry args={[0.86, 1, 48]} />
          <meshBasicMaterial color="#3ddc84" toneMapped={false} transparent opacity={0.95} depthTest={false} side={THREE.DoubleSide} />
        </mesh>
        <mesh>
          <ringGeometry args={[0.42, 0.5, 40]} />
          <meshBasicMaterial color="#3ddc84" toneMapped={false} transparent opacity={0.8} depthTest={false} side={THREE.DoubleSide} />
        </mesh>
        <mesh>
          <circleGeometry args={[1, 48]} />
          <meshBasicMaterial color="#3ddc84" toneMapped={false} transparent opacity={0.12} depthTest={false} side={THREE.DoubleSide} />
        </mesh>
      </group>
      <group ref={keeperRef}>
        <mesh>
          <ringGeometry args={[0.32, 0.38, 6]} />
          <meshBasicMaterial color="#59c3ff" toneMapped={false} transparent opacity={0.9} depthTest={false} side={THREE.DoubleSide} />
        </mesh>
      </group>
      <group ref={choiceRef}>
        <mesh>
          <ringGeometry args={[0.36, 0.46, 6]} />
          <meshBasicMaterial color="#f5c84b" toneMapped={false} transparent opacity={0.95} depthTest={false} side={THREE.DoubleSide} />
        </mesh>
        <mesh>
          <circleGeometry args={[0.36, 6]} />
          <meshBasicMaterial color="#f5c84b" toneMapped={false} transparent opacity={0.25} depthTest={false} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </>
  );
}
