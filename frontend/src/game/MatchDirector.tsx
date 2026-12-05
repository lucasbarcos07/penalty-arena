import { useFrame, useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import * as THREE from 'three';
import { AIM_U_LIMIT, AIM_V_MAX, GOAL_LINE_Z } from '@pa/game-engine';
import {
  goalPointToKeeperDir,
  goalPointToShooterAim,
  keyToDirection,
  moveAimWithKeys,
  powerFromHold,
  stepCurve,
} from '../input/controls';
import { soundTick } from '../audio/director';
import { cancelCharge, releaseShot, startCharge } from './actions';
import { live } from './live';
import { AUTO_DIVE_TIME, humanKeeps, NEXT_KICK_DELAY, RESULT_BANNER_DELAY, useGame } from './store';

const goalPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), GOAL_LINE_Z);
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const hit = new THREE.Vector3();

/** Avanza la línea de tiempo del penal y aplica los controles de teclado continuos. */
export function MatchDirector() {
  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const s = useGame.getState();
    soundTick(s);
    if (s.screen !== 'match') return;

    if (s.phase === 'aim') {
      live.aim = moveAimWithKeys(live.aim, live.keys, dt, { u: AIM_U_LIMIT, vMax: AIM_V_MAX });
    } else if (s.phase === 'live' && humanKeeps(s) && live.keeper.diveTime === null) {
      live.keeperDir = moveAimWithKeys(live.keeperDir, live.keys, dt, { u: 1, vMax: 1 });
    }

    if (live.charging) live.power = powerFromHold((performance.now() - live.chargeStart) / 1000);

    if (live.running) {
      live.t += dt;
      // Estirada automática en el remate hacia la dirección elegida.
      if (s.phase === 'live' && live.keeperChoice && live.keeper.diveTime === null && live.t >= AUTO_DIVE_TIME) {
        s.executeKeeperDive();
      }
      if (live.result) {
        const decided = live.result.decidedAt;
        if (s.phase === 'live' && live.t >= decided + RESULT_BANNER_DELAY) s.showResult();
        else if (s.phase === 'result' && live.t >= decided + NEXT_KICK_DELAY) s.finishKick();
      }
    }
  });
  return null;
}

/** Traduce mouse, toque y teclado a acciones del juego. */
export function InputBridge() {
  const gl = useThree((st) => st.gl);
  const camera = useThree((st) => st.camera);

  useEffect(() => {
    const el = gl.domElement;
    const pointersDown = new Set<number>();
    /** Última posición de cada dedo, para apuntar arrastrando (movimiento relativo, preciso). */
    const lastTouch = new Map<number, { x: number; y: number }>();
    /** Sensibilidad: cruzar todo el ancho de la pantalla mueve la mira ~2,6 unidades (casi palo a palo). */
    const TOUCH_SENS_X = 2.6;
    const TOUCH_SENS_Y = 2.0;

    const projectToGoal = (e: PointerEvent | WheelEvent): THREE.Vector3 | null => {
      const r = el.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      return raycaster.ray.intersectPlane(goalPlane, hit);
    };

    const keeperCanAim = () => {
      const s = useGame.getState();
      return s.phase === 'live' && humanKeeps(s) && live.keeper.diveTime === null && live.t < AUTO_DIVE_TIME;
    };

    const onMove = (e: PointerEvent) => {
      const s = useGame.getState();
      const active = e.pointerType === 'mouse' || pointersDown.has(e.pointerId);
      if (!active) return;
      if (e.pointerType !== 'mouse' && s.phase === 'aim') {
        const last = lastTouch.get(e.pointerId);
        lastTouch.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (!last) return;
        const r = el.getBoundingClientRect();
        // Dedo a la derecha ⇒ mira a la derecha de la pantalla (eje x del mundo invertido).
        const u = live.aim.u - ((e.clientX - last.x) / r.width) * TOUCH_SENS_X;
        const v = live.aim.v - ((e.clientY - last.y) / r.height) * TOUCH_SENS_Y;
        live.aim = { u: Math.max(-AIM_U_LIMIT, Math.min(AIM_U_LIMIT, u)), v: Math.max(0, Math.min(AIM_V_MAX, v)) };
        return;
      }
      const p = projectToGoal(e);
      if (!p) return;
      if (s.phase === 'aim') live.aim = goalPointToShooterAim(p.x, p.y);
      else if (keeperCanAim()) live.keeperDir = goalPointToKeeperDir(p.x, p.y);
    };

    const onDown = (e: PointerEvent) => {
      pointersDown.add(e.pointerId);
      const s = useGame.getState();
      const p = projectToGoal(e);
      if (s.phase === 'aim') {
        if (e.pointerType === 'mouse') {
          if (p) live.aim = goalPointToShooterAim(p.x, p.y);
          if (e.button === 0) startCharge();
        } else {
          // Tocar el arco salta a ese punto; tocar fuera no mueve la mira (se apunta arrastrando).
          lastTouch.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (p) {
            const a = goalPointToShooterAim(p.x, p.y);
            const onGoal = Math.abs(p.x) <= 3.9 && p.y >= -0.2 && p.y <= 2.7;
            if (onGoal) live.aim = a;
          }
        }
      } else if (keeperCanAim()) {
        if (p) live.keeperDir = goalPointToKeeperDir(p.x, p.y);
        s.keeperChoose();
      }
    };

    const onUp = (e: PointerEvent) => {
      pointersDown.delete(e.pointerId);
      lastTouch.delete(e.pointerId);
      if (e.pointerType === 'mouse' && e.button === 0) releaseShot();
    };

    const onWheel = (e: WheelEvent) => {
      const s = useGame.getState();
      if (s.phase !== 'aim') return;
      e.preventDefault();
      s.setCurve(stepCurve(s.curve, e.deltaY > 0 ? 1 : -1));
    };

    const typing = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      return !!t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA');
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (typing(e)) return;
      const s = useGame.getState();
      if (s.screen !== 'match') return;
      const dir = keyToDirection(e.code);
      if (dir) {
        live.keys[dir] = true;
        e.preventDefault();
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        if (e.repeat) return;
        if (s.phase === 'aim') startCharge();
        else if (keeperCanAim()) s.keeperChoose();
      } else if (e.code === 'KeyQ' && s.phase === 'aim') {
        s.setCurve(stepCurve(s.curve, -1));
      } else if (e.code === 'KeyE' && s.phase === 'aim') {
        s.setCurve(stepCurve(s.curve, 1));
      } else if (e.code === 'Enter') {
        if (s.phase === 'intro') s.confirmIntro();
        else if (s.phase === 'handoff') s.beginLive();
      } else if (e.code === 'Escape' && live.charging) {
        cancelCharge();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const dir = keyToDirection(e.code);
      if (dir) live.keys[dir] = false;
      if (e.code === 'Space') releaseShot();
    };

    const onBlur = () => {
      live.keys = { left: false, right: false, up: false, down: false };
      cancelCharge();
    };

    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    el.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      el.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [gl, camera]);

  return null;
}
