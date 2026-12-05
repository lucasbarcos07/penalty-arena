import { useFrame, useThree } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { GOAL_LINE_Z, KICK_TIME } from '@pa/game-engine';
import { live } from '../game/live';
import { useGame } from '../game/store';
import { sampleBall } from './sampling';

const SHOOTER_CAM = new THREE.Vector3(-0.35, 1.95, -6.2);
const SHOOTER_LOOK = new THREE.Vector3(0, 1.1, GOAL_LINE_Z);

/**
 * Cámara principal: detrás del pateador mirando al arco durante la partida;
 * órbita lenta alrededor del estadio en los menús. Transiciones suavizadas.
 */
export function CameraRig() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const look = useRef(new THREE.Vector3(0, 2, 8));
  const targetPos = new THREE.Vector3();
  const targetLook = new THREE.Vector3();

  useFrame(({ clock }, delta) => {
    const { screen, phase } = useGame.getState();
    const aspect = size.width / Math.max(1, size.height);
    const portrait = aspect < 1;
    const persp = camera as THREE.PerspectiveCamera;
    const wantFov = portrait ? 62 : 50;
    if (Math.abs(persp.fov - wantFov) > 0.01) {
      persp.fov = wantFov;
      persp.updateProjectionMatrix();
    }

    if (screen !== 'match') {
      const a = clock.elapsedTime * 0.05 + 0.6;
      targetPos.set(Math.sin(a) * 26, 8 + Math.sin(a * 0.7) * 1.5, 4 - Math.cos(a) * 26);
      targetLook.set(0, 1.5, 6);
    } else {
      targetPos.copy(SHOOTER_CAM);
      if (portrait) {
        // En vertical: acercar la cámara para que el arco (+ margen) ocupe el ancho de la pantalla.
        const halfH = Math.tan(THREE.MathUtils.degToRad(wantFov / 2)) * aspect;
        const dist = 5.2 / halfH;
        targetPos.set(-0.2, 1.7, Math.min(-2.2, GOAL_LINE_Z - dist));
      }
      targetLook.copy(SHOOTER_LOOK);
      if (live.running && live.t > KICK_TIME) {
        const b = sampleBall(live.result, live.t);
        targetPos.x += b.x * 0.18;
        targetLook.set(b.x * 0.35, 1.1 + (b.y - 1) * 0.25, GOAL_LINE_Z);
        if (phase === 'result') targetPos.z += 1.2;
      }
      if (phase === 'finished') {
        const a = clock.elapsedTime * 0.15;
        targetPos.set(Math.sin(a) * 6, 2.4, GOAL_LINE_Z - 9 - Math.cos(a) * 2);
        targetLook.set(0, 1.2, GOAL_LINE_Z);
      }
    }
    const k = 1 - Math.exp(-delta * (screen === 'match' ? 4 : 1.5));
    camera.position.lerp(targetPos, k);
    look.current.lerp(targetLook, k);
    camera.lookAt(look.current);
  });
  return null;
}
