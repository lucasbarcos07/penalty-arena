/**
 * Sistema de coordenadas (metros, segundos):
 *  - x: lateral. Positivo = IZQUIERDA vista desde el pateador (convención de Three.js:
 *    con la cámara detrás del pateador mirando hacia +z, la derecha de la pantalla es -x).
 *  - y: altura. 0 = césped.
 *  - z: profundidad. 0 = punto penal, GOAL_LINE_Z = línea de gol.
 */

export const GRAVITY = 9.81;

export const BALL_RADIUS = 0.11;
/** Coeficiente de arrastre agregado: 0.5·ρ·Cd·A / m  (ρ=1.2, Cd≈0.25, A≈0.038 m², m=0.43 kg). */
export const BALL_DRAG = 0.0133;
/** Aceleración lateral por efecto Magnus por unidad de efecto y de velocidad. */
export const BALL_MAGNUS = 0.24;
export const BALL_GROUND_RESTITUTION = 0.55;
export const BALL_GROUND_FRICTION = 0.86;

export const PENALTY_DISTANCE = 11;
export const GOAL_LINE_Z = PENALTY_DISTANCE;
/** Medidas reglamentarias: 7,32 m × 2,44 m (bordes internos). */
export const GOAL_HALF_WIDTH = 3.66;
export const GOAL_HEIGHT = 2.44;
export const POST_RADIUS = 0.06;
export const POST_RESTITUTION = 0.6;
export const NET_DEPTH = 2.0;

/** Línea de tiempo de cada penal. t=0: comienza la carrera. */
export const RUNUP_DURATION = 1.0;
export const KICK_TIME = RUNUP_DURATION;
/** Duración máxima simulada tras el impacto. */
export const POST_KICK_SIM = 2.6;

export const SIM_HZ = 240;
export const SIM_DT = 1 / SIM_HZ;
/** Cada cuántos pasos se guarda un cuadro para el render (240/4 = 60 fps). */
export const FRAME_EVERY = 4;

/** Potencia → velocidad de salida (m/s). */
export const SHOT_MIN_SPEED = 14;
export const SHOT_MAX_SPEED = 30;
/** Por encima de este valor de potencia, la pelota se eleva (tiro pasado de fuerza). */
export const OVERPOWER_THRESHOLD = 0.85;
export const OVERPOWER_LIFT = 1.5;
/** Desvío aleatorio (desvío estándar, en metros sobre el arco) = base + escala·potencia². */
export const SHOT_SPREAD_BASE = 0.05;
export const SHOT_SPREAD_POWER = 0.32;
/** Rango del punto de mira normalizado (permite apuntar afuera). */
export const AIM_U_LIMIT = 1.35;
export const AIM_V_MIN = 0;
export const AIM_V_MAX = 1.35;

/** Arquero. */
export const KEEPER_START_Z = GOAL_LINE_Z - 0.25;
export const KEEPER_DIVE_DURATION = 0.5;
/** Tiempo que el arquero se mantiene en el aire al final de la estirada antes de caer. */
export const KEEPER_AIR_HOLD = 0.18;
export const KEEPER_FALL_DURATION = 0.3;
/** Desplazamiento máximo del centro del cuerpo. */
export const KEEPER_MAX_REACH_X = 2.5;
export const KEEPER_MAX_REACH_Y = 1.55;
export const KEEPER_STAND_CENTER_Y = 1.0;
export const KEEPER_BODY_RADIUS = 0.24;
/** Mitad del largo del cuerpo estirado (pies → manos). */
export const KEEPER_HALF_SPAN = 1.0;
/** Ventana válida para tirarse, relativa a la línea de tiempo. */
export const KEEPER_EARLIEST_DIVE = 0;
export const KEEPER_LATEST_DIVE = KICK_TIME + 1.5;

/** En ONLINE el arquero debe tirarse a más tardar en el remate (+ margen), porque el tiro
 * se revela recién después de su decisión: así nadie puede reaccionar leyendo la red. */
export const KEEPER_ONLINE_GRACE = 0.08;
export const KEEPER_ONLINE_LATEST_DIVE = KICK_TIME + KEEPER_ONLINE_GRACE;
