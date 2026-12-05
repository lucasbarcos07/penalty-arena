# PROJECT_STATUS — PENALTY ARENA

Última actualización: 5 de diciembre de 2026 · **Etapas terminadas: 1, 2, 3, 4 y 5 · Etapa 7: temporadas y recompensas hechas (faltan torneos)**

## Resumen de etapas

| Etapa | Contenido | Estado |
|---|---|---|
| 1 | Estructura, diseño visual, menú, estadio 3D, mecánica de penales | ✅ Terminada |
| 2 | Registro, autenticación, perfiles, clubes, camisetas | ✅ Terminada (Google: falta cargar credenciales) |
| 3 | Backend, Socket.IO, multijugador, búsqueda de rivales, reconexión | ✅ Terminada |
| 4 | Bots adaptativos, entrenamiento completo | ✅ Terminada |
| 5 | Tabla general, hinchadas, puntuación colectiva, online sin cuenta | ✅ Terminada (recompensas: a definir) |
| 6 | Ligas, ascensos y descensos, ciclos de 72 h | — |
| 7 | Torneos, temporadas, campeones | 🟡 Temporadas y recompensas listas; torneos pendientes |
| 8 | Monedas, inventario, personalización | ✅ Tienda, monedas e inventario listos |
| 9 | Publicidad, panel de administración | — |
| 10 | Seguridad, optimización, pruebas, lanzamiento | — |

## Publicación
- Servidor de partidas: https://penalty-arena-server.onrender.com (Render, plan gratuito; se duerme tras 15 min sin uso y tarda ~1 min en despertar). Salud: `/health`.
- En vivo: https://penalty-arena-coral.vercel.app (Vercel, plan gratuito)
- Repositorio: https://github.com/lucasbarcos07/penalty-arena (público). Cada push a `main` se publica solo.

## Tienda y monedas (Etapa 8)
- **Monedas**: 10 por victoria y 4 por derrota en partidas online con puntos (tope 100 por día, hora de Uruguay), 20 por entrar cada día (aviso al entrar) y premios de temporada (2.º a 5.º). Cada movimiento queda en `coin_transactions`. Al final de cada partida online se muestran las monedas ganadas.
- **Tienda** (menú TIENDA): 24 artículos cosméticos con diseños originales: 6 camisetas especiales (reemplazan la del club en tus partidos y online; el escudo sigue siendo el de tu club), 5 botines, 4 festejos de gol (avioncito, de rodillas, saludo, bailecito), 4 pelotas (se usa la del que patea), 2 peinados y 3 colores de pelo. Vista 3D para probarse cada artículo antes de comprar, confirmación de compra y botón EQUIPAR / QUITAR. En "Tu jugador", los peinados y colores pagos aparecen con candado.
- **Seguridad**: comprar (`buy_item`) y cobrar el premio diario (`claim_daily_bonus`) son funciones de la base de datos que solo actúan sobre el usuario conectado y validan saldo y propiedad en una sola transacción (el aviso del asesor de Supabase sobre estas dos funciones es esperado). Un disparador impide equipar o usar algo que no compraste. Nadie puede editar sus monedas (probado).
- El rival online ve tu camiseta especial, botines, festejo y pelota.
- Catálogo en `shared/src/shop.ts` y tabla `shop_items` con los mismos identificadores; `inventory`, columnas `equipped_*` en `profiles`.
- Probado en la base de datos (transacción revertida): monedas por partida y límite por pareja, premio diario una sola vez, compra sin saldo rechazada, recompra rechazada, equipar sin comprar rechazado, compra y equipado correctos.

## Temporadas y recompensas (Etapa 7, parte 1)
- **Temporadas de 3 días**, de 00:00 a 00:00 de Uruguay. La temporada 1 empezó el 5/12/2026 (las partidas con puntos de ese día cuentan). La tabla general es la de la temporada en curso: todos arrancan con 1000 puntos.
- **Premios al cerrar** (mínimo 3 partidas con puntos): 1.º → **estrella de campeón** sobre el escudo (se acumulan: menú, perfil, tabla, marcador del partido y en el escudo de la camiseta 3D); 2.º 300, 3.º 200, 4.º 150 y 5.º 100 **monedas** (se guardan para la tienda futura; se ven en el menú y el perfil).
- El cierre lo hace la base de datos: `ensure_current_season()` cierra la temporada vencida, reparte premios y abre la siguiente. La corre una tarea programada de `pg_cron` cada 5 minutos y también cada partida que se registra. Todo con funciones que solo puede ejecutar el servidor; los jugadores no pueden darse puntos, monedas ni estrellas.
- Al entrar después del cierre, el jugador premiado ve un aviso ("¡Sos campeón!" o las monedas ganadas) una sola vez.
- Tabla general: encabezado con número de temporada y cuenta regresiva, premios por puesto y pestaña **CAMPEONES** con el historial.
- Tablas nuevas: `seasons`, `season_stats`, `season_awards`; columnas `coins` y `season_titles` en `player_statistics`; vistas `ranking_players` (ahora por temporada), `current_season`, `season_champions`.
- Probado en la base de datos (dentro de una transacción revertida): cierre de temporada, campeón con estrella, 2.º con 300 monedas, apertura automática de la temporada siguiente y tarea programada activa.

## Sonido
- Todo sintetizado en el navegador con Web Audio (sin archivos ni licencias): murmullo de hinchada que sube de tensión durante la carrera, silbato antes de cada penal y triple silbato al final, pasos, remate (más fuerte con más potencia), red, palo y travesaño, atajada, grito de gol con aplausos, "uhh" cuando no entra (con aplausos si ataja) y un clic suave en los botones.
- Los golpes salen de los eventos de la física (`events` de la simulación), sincronizados con la animación. En online, si la resolución llega tarde, no suena un golpe atrasado.
- Ajustes → Sonido (encender/apagar y volumen, se guarda en el dispositivo) y botón de silencio en el partido. El audio arranca con el primer toque (regla de los navegadores) y se pausa al cambiar de pestaña. En iPhone, el interruptor de silencio del teléfono también lo apaga.

## Gráficos de jugadores y personaje
- **Modelo nuevo** (generado por código, original): torso con forma real y camiseta que lo envuelve (escudo genérico y número chico adelante; nombre y número grande atrás, con borde que contrasta para leerse sobre bastones), cuello con vivo, cabeza con ojos, cejas, nariz, boca y orejas, siete peinados, rodillas articuladas, botines con tapones, guantes de arquero y mangas largas para el arquero. Animación con flexión de rodillas, inclinación del cuerpo y movimiento de cabeza. Mejores sombras (sin "acné" de sombra).
- **Tu jugador** (menú TU JUGADOR o Perfil → PERSONALIZAR JUGADOR): color de piel (6), peinado (7), color de pelo (8) y nombre en la camiseta (2 a 12 letras; vacío = nombre de usuario). Vista 3D girable, frente y espalda. Requiere cuenta.
- Se guarda en `profiles` (`skin_tone`, `hair_style`, `hair_color`, `shirt_name`) con validación en la base de datos y permiso por columna. El servidor online lo manda al rival: en partidas online cada uno ve el jugador del otro. Bots, rivales locales e invitados reciben una apariencia variada y estable.
- `frontend/qa/character.html` es una página de control visual solo para desarrollo (no se publica).

## Etapa 5: tabla general, hinchadas y online sin cuenta
- **Tabla general (jugadores)**: puntos tipo Elo. Todos arrancan con 1000; ganarle a alguien con más puntos da más (máximo ±32 por partida) y nadie baja de 0. Solo aparecen quienes jugaron al menos una partida con puntos. Vista pública `ranking_players` (top 100 + "tu posición").
- **Hinchadas (clubes)**: cada partida con puntos suma al club elegido por cada jugador: 3 si gana, 1 si pierde. Tabla `club_statistics`, vista pública `ranking_clubs` con cantidad de hinchas.
- **Qué suma**: solo partidas online entre dos jugadores con cuenta. Antiabuso: entre la misma pareja, solo las 3 primeras partidas de cada 24 h dan puntos de ranking y de hinchada (la experiencia sí suma).
- Todo lo calcula `record_online_match` en la base de datos (solo el servidor puede ejecutarla); los jugadores no pueden modificar puntos.
- **Online sin cuenta**: al entrar a JUGAR ONLINE sin sesión aparece un aviso (no suma puntos a la tabla general; los primeros puestos reciben recompensas) con dos opciones: registrarse o jugar como invitado. El invitado se identifica con un código aleatorio guardado en el dispositivo (para reconectar), se llama "Invitado XXXX" y usa el club elegido en el dispositivo. Las partidas con un invitado se marcan como **amistosas**: no se registran ni suman nada para ninguno de los dos, y se avisa en pantalla.
- Límite de 4 conexiones de invitado por IP. Variables del servidor: `ALLOW_GUESTS` (por defecto `true`), `MAX_GUESTS_PER_IP` (por defecto 4).
- Menú: botones TABLA GENERAL y HINCHADAS. El perfil muestra los puntos de ranking y el final de cada partida online muestra los puntos ganados o perdidos.
- **Recompensas**: se anuncian en pantalla pero todavía no están definidas ni implementadas (se ven más adelante, junto con temporadas en la Etapa 7 y monedas en la Etapa 8).
- Pruebas: 5 nuevas del servidor (invitados, partida amistosa no registrada, límites), función SQL probada con 4 partidas reales dentro de una transacción revertida (Elo, límite por pareja, puntos de club) y 3 nuevas de navegador.

## Etapa 3: multijugador online
- **Servidor** (`backend/`): Node + Fastify + Socket.IO, autoridad total. Cola de búsqueda (aviso a los 45 s con opción de bot), salas de 2, turnos alternados, 15 s para patear (si no, errado), resolución con la misma física determinista, una sesión por usuario, límite de mensajes por conexión.
- **Anti-trampa**: el tiro se guarda en el servidor y se revela recién cuando el arquero decide (o vence su plazo). En online el arquero debe tirarse hasta el remate (+80 ms). Las entradas se validan con el mismo código del motor.
- **Desconexiones**: pausa con 30 s de gracia; al volver se recupera el estado completo (si se cortó en plena carrera, se repite la carrera). Si no vuelve, gana el rival; abandono voluntario = derrota.
- **Registro**: `matches`, `match_events` y la función `record_online_match` (solo con la clave secreta del servidor, transacción única, idempotente). Experiencia: victoria 30, derrota 10, +2 gol, +3 atajada; nivel = 1 + XP/100. Historial de partidas en el perfil.
- **Probado en producción** el 5/12: partida completa entre dos cuentas reales (7-8 en muerte súbita), registrada con estadísticas y experiencia correctas.

## Celular
- En vertical la cámara se acerca para que el arco ocupe el ancho de la pantalla.
- Apuntar arrastrando el dedo en cualquier parte (movimiento relativo, preciso); tocar el arco salta a ese punto.
- Controles compactos al alcance del pulgar (potencia arriba, efecto y PATEAR abajo), botón de salir compacto, botón de pantalla completa (Android), sin zoom ni menús de pulsación larga.
- Horizontal en pantallas bajas: interfaz reducida.

## Etapa 2: cuentas, perfiles y clubes
- **Base de datos (Supabase, proyecto `penalty-arena`, São Paulo, plan gratuito)**: `divisions`, `clubs`, `club_kits`, `division_memberships` (con historial), `profiles`, `player_statistics`, vista `clubs_current`, función `username_available`. Migraciones en `database/supabase/migrations/`.
- **Seguridad**: RLS en todas las tablas; clubes/camisetas/divisiones solo lectura; cada usuario solo puede modificar `username`, `avatar_id`, `favorite_club_id` y `preferred_kit` de su propio perfil (permisos por columna). Estadísticas, nivel y experiencia no son editables desde el navegador. Probado con `database/tests/rls_profiles.sql`. Revisor de seguridad de Supabase: sin advertencias.
- **Cuenta** (cambiado a pedido el 5/12): registro e inicio de sesión con **nombre de usuario y contraseña**, sin correo ni Google. Internamente Supabase usa un correo derivado del usuario (`<usuario>@jugadores.penalty-arena-coral.vercel.app`, nunca recibe mensajes); la confirmación por correo está desactivada. El usuario es único (sin distinguir mayúsculas) y queda fijo. Desde el perfil se cambia el avatar y la contraseña. **No hay recuperación automática**: el administrador puede reiniciar una contraseña (ver `documentation/ADMIN.md`). Probado en el sitio publicado: crear cuenta → elegir club → cerrar sesión → volver a entrar.
- **Perfil**: nombre de usuario único (verificación en vivo al registrarse), 12 avatares originales, club y camiseta, nivel/experiencia, estadísticas competitivas (en 0 hasta la Etapa 3), nivel del bot adaptativo.
- **SELECCIONAR CLUB** rediseñada: buscador sin tildes, pestañas Primera/Segunda (Serie A y B), grilla con **escudos originales generados** por club, ficha con escudo grande, paleta y camisetas titular/alternativa (frente y espalda). En celular la ficha aparece como hoja inferior. Los invitados pueden elegir club (se guarda en el dispositivo y pasa a la cuenta al registrarse).
- Los clubes se leen de la base de datos (configurables por temporada) con respaldo local si no hay conexión.

## Etapa 4: bots adaptativos y entrenamiento
- **Bot** (`game-engine/src/bot.ts`): niveles Principiante, Intermedio, Avanzado y Experto, o **Adaptativo** (sube o baja según tus resultados, por penal y por partido). Aprende de tus zonas de tiro, potencia, precisión, lado y momento de tus estiradas y resultados recientes. **Nunca recibe tu decisión actual**: solo el historial de penales ya terminados (garantizado por la firma de las funciones y probado). Techo de habilidad: siempre se le puede ganar.
- **JUGAR CONTRA BOT**: partido completo (patear y atajar), sin pantalla de traspaso. No suma a rankings. Lo aprendido se guarda en el dispositivo.
- **ENTRENAMIENTO**: Penales libres, Dirección (arco vacío + objetivo), Potencia (franja pedida), Efecto (objetivo con al menos 50 % de efecto) y Atajadas (patea el bot del nivel elegido). Series de 10 con puntaje.

## Configuración de Supabase Auth
- ✅ Site URL y Redirect URL apuntando a `https://penalty-arena-coral.vercel.app`.
- ✅ Confirmación por correo desactivada (cuentas con usuario y contraseña).
- Google y correo: no se usan.
- A futuro (Etapa 10): agregar CAPTCHA al registro y límites anti-abuso, porque crear cuentas es instantáneo y eso podría usarse para inflar rankings de clubes.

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
- `frontend`: 23 pruebas unitarias (controles, calidad, partida local, partido contra bot, entrenamientos, búsqueda de clubes, escudos).
- `game-engine`: +12 pruebas del bot (no conoce la decisión, explota patrones según nivel, nunca imposible, adaptación).
- `backend`: 13 pruebas de integración con clientes Socket.IO reales (emparejamiento, tiro oculto, turnos, plazos, reconexión, desconexión, abandono, sesión única).
- Playwright: 17 pruebas end-to-end (se suman selección de club, pantalla de cuenta, partido contra bot y entrenamientos). Antes eran 8 en Chrome de escritorio (1366×768) y Pixel 7 (táctil). Cubren el menú y los botones, los ajustes guardados, el entrenamiento con teclado, una partida local con traspaso y atajada, el entrenamiento táctil y que nada desborde la pantalla en celular.

## Arquero humano: estirada en el remate
- Tocar, hacer clic o apretar Espacio durante la carrera **elige** hacia dónde se tira el arquero (marcador dorado) y se puede cambiar hasta el remate. El arquero se tira solo en `AUTO_DIVE_TIME = KICK_TIME − 0,05 s`, así llega a la pelota. Vale para local, contra el bot, entrenamiento de atajadas y online (la estirada se envía al servidor dentro del plazo `latestDive`).
- Si no se elige dirección, el arquero se queda parado.
- Con la dirección correcta se atajan alrededor del 60 % de los tiros de potencia media y un tercio de los tiros a máxima potencia.

## Pendiente / limitaciones conocidas
- **Colores de clubes**: los marcados con `colorsNeedReview: true` en `shared/src/clubs.ts` (más de la mitad) deben confirmarse antes del lanzamiento. Son editables y en la Etapa 2 pasan a la base de datos.
- Escudos: no hay, por derechos. En la Etapa 2 se agregan escudos genéricos originales (iniciales y colores) y el sistema para cargar oficiales con licencia.
- Modelos humanos realistas y animaciones capturadas: se pueden incorporar luego (por ejemplo Mixamo, con licencia) sin tocar el motor.
- Sonido: no hay todavía.
- Paquete inicial: unos 1,1 MB sin comprimir (≈ 330 KB gzip). Se optimiza en la Etapa 10.
- La balanza de dificultad (alcance del arquero, desvío por potencia) quedó calibrada a ~80 % de goles contra el arquero básico. Se revisará con pruebas de jugadores reales.

## Próximo paso
**Siguiente**: torneos (resto de la Etapa 7), ligas (Etapa 6), o publicidad y panel de administración (Etapa 9).
