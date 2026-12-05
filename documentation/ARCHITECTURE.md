# Arquitectura

## Capas
| Capa | Tecnología | Responsabilidad |
|---|---|---|
| Frontend | React, TypeScript, Vite, Three.js, React Three Fiber, Drei, Zustand | Interfaz, menús, render 3D, controles |
| Motor | TypeScript puro (`game-engine/`) | Física, arquero, reglas. Sin dependencias de render |
| Compartido | TypeScript (`shared/`) | Clubes, camisetas, tipos y (Etapa 3) esquemas de mensajes |
| Servidor (Etapa 3) | Node, Socket.IO, REST | Autoridad de partidas, emparejamiento, economía, tareas programadas |
| Datos (Etapa 2) | Supabase (Postgres, Auth, RLS) | Persistencia. El cliente solo lee; las escrituras importantes pasan por el servidor |

## Principio central: simulación determinista compartida
El resultado de un penal se calcula con `simulatePenalty(tiro, arquero, semilla)`.
- **Modo local / entrenamiento (Etapa 1)**: la ejecuta el navegador.
- **Online (Etapa 3)**: los dos jugadores mandan su decisión al servidor, que no revela nada hasta tener las dos. El servidor genera la semilla, simula y transmite el resultado. El cliente vuelve a simular solo para dibujar.

El momento en que se tira el arquero se mide sobre la **línea de tiempo del penal** (t = 0 empieza la carrera, `KICK_TIME` = impacto), no sobre el reloj. Por eso la latencia de red no altera el resultado.

## Frontend
- Un único `<Canvas>` persistente con el estadio. Las pantallas (menú, armado, partida) son capas HTML encima, de modo que las transiciones de cámara son continuas.
- Estado discreto (pantalla, fase, marcador) en Zustand (`game/store.ts`).
- Estado continuo (tiempo, mira, potencia, simulación actual) en `game/live.ts`, fuera de React, leído en `useFrame` y con `requestAnimationFrame`. Así la interfaz no se vuelve a dibujar 60 veces por segundo.
- `MatchDirector` avanza la línea de tiempo y `InputBridge` traduce mouse, toque y teclado a acciones, proyectando el puntero sobre el plano del arco.

## Fases de un penal (partida local)
`intro` → `aim` (patea) → `handoff` (pantalla opaca, se pasa el dispositivo) → `live` (carrera y vuelo; el arquero se tira) → `result` → siguiente penal o `finished`.

En entrenamiento: `aim` → `live` → `result` → `aim`.
