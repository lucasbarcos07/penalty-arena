# Motor del juego (`game-engine/`)

## Ejes
- `x` lateral: positivo = **izquierda** del pateador (convención de Three.js con la cámara mirando a +z).
- `y` altura, `z` profundidad. Punto penal en `z = 0`, línea de gol en `z = 11`.
- Arco: 7,32 × 2,44 m (bordes internos), palos de 12 cm de diámetro.

## Tiro (`ShotInput`)
| Campo | Rango | Efecto |
|---|---|---|
| `aimU` | −1,35 … 1,35 | ±1 = palos; fuera de ese rango apunta afuera |
| `aimV` | 0 … 1,35 | 0 = ras del piso, 1 = bajo el travesaño |
| `power` | 0 … 1 | 14–30 m/s. Más de 0,85 eleva la pelota. El desvío crece con la potencia² |
| `curve` | −1 … 1 | Efecto Magnus. > 0 curva hacia la derecha del pateador. **No se compensa**: lo tiene que calcular el jugador |

La dirección de salida se resuelve iterativamente para compensar la gravedad y el arrastre (sin efecto).

## Arquero (`KeeperInput`)
- `diveTime`: instante de la línea de tiempo en que se tira (`null` = se queda parado en el centro).
- `dirU`, `dirV`: hacia dónde se tira.
- Cuerpo: cápsula de 2 m (pies → manos) y 24 cm de radio. Estirada de 0,5 s, 0,18 s en el aire y 0,3 s de caída.
- Contacto firme: rechaza. Punta de los dedos contra un tiro de 25 m/s o más: solo desvía (puede ser gol igual).

## Resultados
`goal` | `save` | `miss` | `post` (pegó en la madera y salió). Es gol cuando la pelota cruza **entera** la línea, entre los palos y bajo el travesaño.

## Reglas (`match.ts`)
- 5 penales por jugador (configurable). Final anticipado cuando el resultado ya no puede cambiar (configurable).
- Empate: muerte súbita por rondas completas.
- Estado inmutable: `applyKick(estado, resultado)` devuelve un estado nuevo.

## Calibración
`npx tsx game-engine/scripts/probe.ts` imprime resultados de tiros típicos y el porcentaje de goles contra el arquero básico (actualmente ~80 %). Las constantes están en `constants.ts`.

## Bots (`bot.ts`, Etapa 4)
- `botKeeperDecision(modelo, habilidad, semilla)` y `botShotDecision(modelo, habilidad, semilla)`: no reciben la decisión actual del jugador.
- `PlayerModel`: zonas de tiro (6), potencia media, precisión, goles, lado/momento de estiradas, atajadas y últimos 10 resultados. Se actualiza con `recordPlayerShot` / `recordPlayerKeeping` **después** de cada penal.
- Habilidad 0,05–0,95: más habilidad = más explotación del historial, mejor momento de estirada, tiros más precisos y uso de efecto compensado. Niveles: Principiante 0,15 · Intermedio 0,40 · Avanzado 0,65 · Experto 0,88.
- Adaptación: ±0,01 por penal y +0,06/−0,05 por partido.

## Arco vacío
`simulatePenalty(tiro, null, semilla)` simula sin arquero (entrenamientos de puntería).
