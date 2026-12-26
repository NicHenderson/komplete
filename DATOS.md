# Contrato de datos

Qué muestra y qué guarda cada pantalla, y de dónde sale.
**Existe** = ya está en la base. **Nuevo** = todavía hay que prepararlo. La migración 0005 se aplicó el 2026-12-24.
Las columnas exactas que pide cada vista están en `js/views.js`. Lo que falta por construir, en `PENDIENTE.md`.

Las filas de cada vista se recuerdan un minuto (`js/api/views.js`) para que cambiar de una a otra sea inmediato; cualquier escritura las olvida.

## Inicio de sesión

`signInWithPassword` de Supabase, con correo y contraseña. La sesión la guarda `supabase-js` en el navegador. `Cerrar sesión` llama a `signOut`. No hay registro.

## Navegación

| Dato | Origen | Estado |
|---|---|---|
| Contador de cada vista | `fetchCounts()` sobre `v_backlog`, `v_playing`, `v_abandoned` y `v_pending_reviews`; en Terminados, las partidas de `v_playthrough_details` con `status = finished` (en el título, la suma de `times_finished`) | Existe |

## Terminados

Origen: `v_finished_games`, una fila por juego con su última partida terminada.

| Dato en pantalla | Columna | Estado |
|---|---|---|
| Portada | `cover_url` (puede ser `null`) | Existe |
| Título | `title` | Existe |
| Nota final | `last_score` (puede ser `null`) | Existe |
| Inicio y fin de la última partida terminada | `last_started_at`, `last_ended_at` | Existe |
| Insignia `×N` | `times_finished` | Existe |
| Filtro por género y plataforma | `genres[]`, `platforms[]` | Existe |
| Filtro por año de término | `playthroughs.ended_at` de todas las partidas terminadas (`fetchFinishedDates()`) | Existe |
| Reseña en el panel destacado | `last_review` (puede ser `null`) | Existe |

No guarda nada. Búsqueda, filtros y orden viven en memoria mientras la página está abierta.

## Quiero jugar

Origen: `v_backlog`, una fila por partida por empezar, de la agregada más recientemente a la más antigua (`created_at`).

| Dato en pantalla | Columna | Estado |
|---|---|---|
| Portada, título | `cover_url` (puede ser `null`), `title` | Existe |
| «17 h» y «17 horas» | `time_to_beat_seconds` (puede ser `null`: no se muestra) | Existe |
| Estudio y año | `developers[]`, `release_year` | Existe |
| Etiqueta `Partida N` | `run_number`, solo si es 2 o más | Existe |
| Primer día que se puede elegir en una rejugada | `ended_at` de sus partidas anteriores: `fetchFinishedDates()` y `v_abandoned` | Existe |

| Acción | Qué guarda | Estado |
|---|---|---|
| Empezar | `startPlaythrough(id, fecha)`: `status = playing`, `started_at` hasta hoy | Existe |
| Deshacer | `undoStart(id)`: `status = want_to_play`, `started_at` a `null` | Existe |

## Jugando

Origen: `v_playing`, una fila por partida en curso.

| Dato en pantalla | Columna | Estado |
|---|---|---|
| Portada, título | `cover_url` (puede ser `null`), `title` | Existe |
| Día de juego y «Desde el…» | `started_at`, `paused_days` | Existen (la pausa se explica en Abandonados); el día se calcula en el navegador |
| Etiqueta `Partida N` | `run_number`, solo si es 2 o más | Existe |

| Acción | Qué guarda | Estado |
|---|---|---|
| Cambiar la fecha de inicio, también en la ficha | `changeStart(id, fecha)`: `started_at`, desde que acabó la partida anterior (`fetchLibrary()`) hasta hoy, menos los días de pausa. Deshacer guarda la de antes | Existe |
| Terminar | Pulsarlo no guarda nada: abre la evaluación. Guardar llama a `finishPlaythrough(id, fecha, { scores, review })`: `status = finished`, `ended_at`, las tres notas y `review` en una sola escritura | Existe |
| Abandonar | `abandonPlaythrough(id, día, motivo)`: `status = abandoned`, `ended_at` entre el inicio y hoy, `abandon_note` (opcional, hasta 2000 caracteres) | Existe |
| Deshacer | `resumePlaythrough(id)`: `status = playing`; `ended_at`, `abandon_note`, las tres notas y `review` a `null` (la base no los admite en una partida en curso) | Existe |

Si la evaluación se cierra sin guardar, la partida sigue en Jugando. Guardada sin notas o sin reseña, sale en Terminados y también en Por reseñar.

## Abandonados

Origen: `v_abandoned`, una fila por partida abandonada.

| Dato en pantalla | Columna | Estado |
|---|---|---|
| Portada, título | `cover_url` (puede ser `null`), `title` | Existe |
| «20 días» y «Abandonado el 20 feb 2026» | `started_at`, `ended_at` | Existe; los días se calculan en el navegador |
| Etiqueta `Partida N` | `run_number`, si es 2 o más o si el juego aparece varias veces en la lista | Existe |
| Motivo | `abandon_note` (puede ser `null`) | Existe |
| «Ya lo habías terminado…» y cuál es la última partida | `fetchFinishedDates()`: fechas de término y `run_number` del mismo juego | Existe |
| `Partida N en Jugando` / `en Quiero jugar` en vez de `Volver a jugar` | `game_id` y `run_number` de `v_playing` y `v_backlog` | Existe; son dos lecturas más al abrir la vista |

| Acción | Qué guarda | Estado |
|---|---|---|
| Cambiar la fecha en que se dejó, también en la ficha | `changeLeft(id, fecha)`: `ended_at`, desde que empezó (más los días de pausa) hasta que empezó la partida siguiente o hoy. Deshacer guarda la de antes | Existe |
| Cambiar el motivo, también en la ficha | `changeReason(id, texto)`: `abandon_note`, hasta 2000 caracteres; vacío, `null`. Deshacer guarda el de antes | Existe |
| Volver a jugar → Retomar | `retakePlaythrough(id, paused_days)`: `status = playing`, `ended_at` y `abandon_note` a `null`, y la pausa acumulada. Solo si es la partida con el `run_number` más alto y no hay otra activa | Existe |
| Volver a jugar → Empezar de cero; Rejugar en la ficha | `replay(game_id, fecha)`: partida nueva, `run_number` siguiente, `status = playing`, `started_at` entre el final de la anterior y hoy. La abandonada no cambia | Existe |
| Deshacer | Retomar: `undoRetake(id, { ended_at, abandon_note, paused_days })` la deja como estaba. De cero: `deletePlaythrough(id, game_id)` sobre la partida recién creada | Existe |

**La pausa:** `playthroughs.paused_days` (migración 0005) son los días que la partida estuvo abandonada antes de retomarse. Está en las vistas de partidas y en el respaldo. Los días de juego son `(fin u hoy) − started_at + 1 − paused_days`, nunca menos de 1.

## Evaluar una partida

La misma pantalla sirve para Terminar, para `Evaluar` y `Editar partida` en la ficha, y para Por reseñar. Recibe la fila que ya tiene quien la abre: no carga nada.

| Dato en pantalla | Columna | Estado |
|---|---|---|
| Portada, título, etiqueta `Partida N` | `cover_url`, `title`, `run_number` (solo si es 2 o más) | Existe |
| «Te llevó N días» | `started_at` y la fecha de término elegida; sin inicio no aparece | Existe |
| Fecha de término | `ended_at`, entre `started_at` y hoy. El calendario no deja elegir otra y la base rechaza una anterior al inicio | Existe |
| Las tres notas | `score_story`, `score_gameplay`, `score_graphics`: de 0.1 a 10.0, un decimal | Existe |
| Nota final en vivo | Se calcula con `js/lib/score.js`; la guardada es `final_score`, que genera la base | Existe |
| Reseña | `review`, texto sin límite | Existe |

| Acción | Qué guarda | Estado |
|---|---|---|
| Guardar | Al terminar, `finishPlaythrough` (ver Jugando). Desde la ficha, `saveEvaluation(id, { endedAt, scores, review })`. Notas y reseña son opcionales; las tres notas o ninguna, como exige la base | Existe |
| Cancelar, pulsar fuera, Escape o «atrás» | Nada, ni siquiera un borrador | — |

Lo escrito al deshacer, o si se cierra el navegador a medias, queda como borrador en el navegador (`localStorage`, `game-tracker.draft.<id>`), no en la base. Se borra al guardar o al descartarlo; cancelar lo deja como estaba al abrir.

Al editar una partida ya terminada (ficha y Por reseñar) también se puede corregir `started_at`, entre el final de la partida anterior y la fecha de término, dejando sitio a la pausa. Quien abre la carta pasa `runs`, las partidas del juego. Al terminar desde Jugando o al agregar solo se elige la de término.

## Por reseñar

Origen: `v_pending_reviews`, una fila por partida terminada sin las tres notas o sin reseña, de la terminada más recientemente a la más antigua.

| Dato en pantalla | Columna | Estado |
|---|---|---|
| Portada, título | `cover_url` (puede ser `null`), `title` | Existe |
| Fechas | `started_at`, `ended_at` | Existe |
| Nota final y las tres notas | `final_score`, `score_story`, `score_gameplay`, `score_graphics` (`null`: huecos) | Existe |
| Principio de la reseña | `review` (`null`: renglones vacíos) | Existe |
| Etiqueta `Partida N` | `run_number`, solo si es 2 o más | Existe |

| Acción | Qué guarda | Estado |
|---|---|---|
| Guardar la evaluación | `saveEvaluation(id, { endedAt, scores, review })`. Con las dos cosas, sale de la vista; con una, se queda | Existe |
| Deshacer | `saveEvaluation` con lo que había antes; lo escrito queda como borrador en el navegador | Existe |

## Agregar juego

Se abre desde Terminados, Jugando y Quiero jugar, y agrega a esa vista. Buscar llama a IGDB (`searchIgdb`); una misma búsqueda no se repite mientras el modal está abierto.

| Dato en pantalla | Origen | Estado |
|---|---|---|
| Portada, título, estudio, año, géneros, plataformas, duración | Respuesta de `igdb-search` | Existe |
| «Ya lo tienes», «sería la Partida N», primer día que se puede elegir en Jugando | `fetchLibrary()`: `v_playthrough_details`, por `igdb_id` o, en los juegos a mano, por título | Existe |

| Acción | Qué guarda | Estado |
|---|---|---|
| Quiero jugar: Agregar | `addGame(juego, { status: "want_to_play" })` | Existe |
| Jugando: Empezar | Lo mismo con `playing` y `startedAt` | Existe |
| Terminados: Solo agregar | Lo mismo con `finished`, `startedAt` y `endedAt`. Queda en Por reseñar | Existe |
| Terminados: Agregar y evaluar | No guarda nada hasta Guardar; entonces va todo junto, con `scores` y `review` | Existe |
| Lo escribo a mano | Título, enlace de portada (`http` o `https`) y año, con `source = manual` | Existe |
| Deshacer | `deletePlaythrough(id, gameId)`: borra la partida y, si era la única, también el juego | Existe |

Si el juego ya existe no se duplica: se le agrega otra partida. Con una partida activa no se puede agregar a Jugando ni a Quiero jugar.

## Ficha del juego

Se abre en `#/juego/<game_id>`, encima de la vista; desde Abandonados, en `#/juego/<game_id>/<run_number>`. Origen: `fetchGameDetail(id)`, el juego y todas sus partidas. Portada y título salen de la fila que ya tiene la lista, para no esperar.

| Dato en pantalla | Columna | Estado |
|---|---|---|
| Portada, título, año | `games.cover_url`, `title`, `release_year` | Existe |
| Géneros y plataformas | `games.genres[]`, `platforms[]` | Existe |
| Estudio | `games.developers[]` | Existe |
| Duración | `games.time_to_beat_seconds` (puede ser `null`) | Existe |
| Tráiler | `games.trailer_youtube_id` (puede ser `null`: sin botón) | Existe |
| «Día N» y «Desde el…», si la única partida está en curso | `playthroughs.started_at` | Existe; el día se calcula en el navegador |
| «8 días», si la partida se abandonó | `playthroughs.started_at`, `ended_at` | Existe; se calcula en el navegador |
| Una carta por partida, en los demás casos | `playthroughs`: `run_number`, `status`, `started_at`, `ended_at` | Existe |
| Qué partidas se ven | `playthroughs.status`: desde Terminados, solo `finished`; desde Abandonados, solo la partida pulsada (`#/juego/<game_id>/<run_number>`); desde Jugando, solo la partida en curso | Existe; se filtra en el navegador |
| Nota final y las tres notas | `final_score`, `score_story`, `score_gameplay`, `score_graphics` (pueden ser `null`) | Existe |
| Reseña, o motivo si se abandonó | `review`, `abandon_note` (pueden ser `null`) | Existe |

La descripción (`games.summary`) no se muestra: IGDB solo la da en inglés.

Si `details_fetched_at` es `null`, la ficha pide una sola vez los datos a IGDB y los guarda (`completeGameDetails`). Evaluar, Terminar y Abandonar guardan igual que en Jugando (ver arriba) y la lista de debajo se actualiza; Rejugar guarda igual que en Abandonados; Ver tráiler muestra un aviso. `Rejugar` no aparece si hay una partida activa.

**Eliminar**, desde la ficha:

| Acción | Qué guarda | Estado |
|---|---|---|
| Solo la Partida N (si el juego tiene varias) | `removeRun(partida)`: la borra y las posteriores bajan un número | Existe |
| El juego entero, o su única partida | `removeGame(id)`: borra el juego y, en cascada, todas sus partidas | Existe |
| Deshacer | `restoreRun` o `restoreGame`: vuelve a crear lo borrado con sus mismos identificadores, fechas, notas y reseñas | Existe |

Lo borrado se guarda solo en memoria mientras el aviso está a la vista: después, o al recargar, no se puede recuperar.

Que ya se aprendió a deslizar las cartas se guarda en el navegador (`localStorage`), no en la base.

**Pendiente en la base:** nada para las pantallas construidas.

## Pendiente de construir

Respaldo y Ver tráiler. Ver `PENDIENTE.md`.
