# PROJECT_STATUS — PENALTY ARENA

Última actualización: 4 de diciembre de 2026 · **Etapa actual: 1 (terminada, esperando aprobación)**

## Resumen de etapas

| Etapa | Contenido | Estado |
|---|---|---|
| 1 | Estructura, diseño visual, menú, estadio 3D, mecánica de penales | ✅ Terminada |
| 2 | Registro, autenticación, perfiles, clubes, camisetas | ⏳ Pendiente de aprobación |
| 3 | Backend, Socket.IO, multijugador, búsqueda de rivales, reconexión | — |
| 4 | Bots adaptativos, entrenamiento completo | — |
| 5 | Rankings, hinchadas, puntuación colectiva | — |
| 6 | Ligas, ascensos y descensos, ciclos de 72 h | — |
| 7 | Torneos, temporadas, campeones | — |
| 8 | Monedas, inventario, personalización | — |
| 9 | Publicidad, panel de administración | — |
| 10 | Seguridad, optimización, pruebas, lanzamiento | — |

## Publicación
- En vivo: https://penalty-arena-coral.vercel.app (Vercel, plan gratuito)
- Repositorio: https://github.com/lucasbarcos07/penalty-arena (público). Cada push a `main` se publica solo.

## Etapa 1: qué funciona de verdad

### Estructura
- Monorepo pnpm: `frontend/`, `game-engine/`, `shared/`, `backend/` (vacío, Etapa 3), `database/` (vacío, Etapa 2), `documentation/`.
- TypeScript estricto, ESLint, Vitest (unitarias) y Playwright (end-to-end en escritorio y celular).

### Motor del juego (`game-engine/`, TypeScript puro y determinista)
- Física propia de la pelota a 240 Hz: gravedad, resistencia del aire y efecto Magnus.
- Colisiones con palos, travesaño, red y césped (rebote y fricción).
- Arquero modelado como cápsula, con fases listo → estirada → aire → caída → piso. El momento en que se tira importa: si se tira muy temprano cae antes de que llegue la pelota; si se tira tarde, no llega.
- Tiro = mira + potencia + efecto. El exceso de potencia eleva la pelota y la imprecisión crece con la potencia (aleatoriedad determinista por semilla).
- Reglas de la serie: 5 penales cada uno, final anticipado cuando el resultado ya no puede cambiar, muerte súbita, estadísticas (goles, fallos, atajadas).
- Validación de entradas (`sanitizeShot`, `sanitizeKeeper`), que reusará el servidor en la Etapa 3.
- Mismo tiro + misma decisión del arquero + misma semilla = mismo resultado. Esto permite que el servidor tenga la autoridad en online.

### Frontend
- Identidad visual: logo original en SVG, paleta oscura con celeste y dorado, tipografías Bebas Neue / Oswald / Inter (licencia libre, incluidas en el proyecto) e íconos propios.
- Menú principal con el estadio 3D de fondo y cámara en órbita. Todos los botones tienen función real o están deshabilitados con la leyenda "Disponible en Etapa X".
- Estadio procedural:
  - Césped con franjas y marcas reglamentarias.
  - Arco de 7,32 × 2,44 m con red que se deforma al recibir el gol.
  - 4 tribunas con hinchada de los colores de los clubes, que salta con los goles.
  - Torres de luz, carteles LED con la marca propia y pantalla gigante con el marcador.
- Jugadores estilizados armados por código, con la camiseta del club (diseño original), número y animaciones: carrera, preparación, golpe, acompañamiento, festejo, lamento, estirada del arquero y festejo de atajada.
- **Partida local 1 vs 1** en el mismo dispositivo: presentación de cada penal, el pateador apunta, pantalla de traspaso opaca (el arquero no ve la mira), el arquero se tira en tiempo real, cartel de resultado, marcador, muerte súbita, pantalla final con estadísticas, revancha.
- **Entrenamiento**: práctica de pateo contra un *arquero básico* que decide al azar sin conocer el tiro. No es la IA de la Etapa 4. Muestra estadísticas de la sesión.
- Selección de club en el armado de la partida (los 30 clubes agrupados por división y serie). Si las camisetas se parecen, el visitante usa automáticamente la alternativa.
- Controles:
  - Mouse: apuntar, mantener clic para cargar y soltar para patear; rueda para el efecto.
  - Teclado: flechas/WASD, Espacio, Q/E, Enter y Esc.
  - Táctil: arrastrar para apuntar, botón PATEAR, botones de efecto y tocar para tirarse.
- Calidad gráfica baja, media o alta: se detecta automáticamente, se puede cambiar en AJUSTES y queda guardada. La resolución además se ajusta según los FPS.
- Diseño adaptable: escritorio, celular vertical y celular horizontal.

### Pruebas (todas pasan)
- `game-engine`: 27 pruebas (determinismo, puntería, efecto, palo, red, atajadas por lado y momento, ángulos, validación, reglas de serie, muerte súbita).
- `shared`: 8 pruebas (30 clubes, 16/7/7, ids únicos, choque de camisetas).
- `frontend`: 14 pruebas unitarias (controles, calidad, flujo completo de partida local y entrenamiento).
- Playwright: 8 pruebas end-to-end en Chrome de escritorio (1366×768) y Pixel 7 (táctil). Cubren el menú y los botones, los ajustes guardados, el entrenamiento con teclado, una partida local con traspaso y atajada, el entrenamiento táctil y que nada desborde la pantalla en celular.

## Pendiente / limitaciones conocidas
- **Colores de clubes**: los marcados con `colorsNeedReview: true` en `shared/src/clubs.ts` (más de la mitad) deben confirmarse antes del lanzamiento. Son editables y en la Etapa 2 pasan a la base de datos.
- Escudos: no hay, por derechos. En la Etapa 2 se agregan escudos genéricos originales (iniciales y colores) y el sistema para cargar oficiales con licencia.
- Modelos humanos realistas y animaciones capturadas: se pueden incorporar luego (por ejemplo Mixamo, con licencia) sin tocar el motor.
- Sonido: no hay todavía.
- Paquete inicial: unos 1,1 MB sin comprimir (≈ 330 KB gzip). Se optimiza en la Etapa 10.
- La balanza de dificultad (alcance del arquero, desvío por potencia) quedó calibrada a ~80 % de goles contra el arquero básico. Se revisará con pruebas de jugadores reales.

## Próximo paso
Esperando aprobación para la **Etapa 2** (Supabase Auth, perfiles, clubes y camisetas en la base de datos). Para esa etapa vas a necesitar crear un proyecto gratuito en Supabase; te explico cómo cuando empecemos.
