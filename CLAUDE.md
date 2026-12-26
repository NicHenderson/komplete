# CLAUDE.md — Reglas del proyecto (Komplete, antes Game Tracker)

App personal single-user para registrar y reseñar videojuegos. Fuentes de verdad: `SPEC.md` (funcional) y `arquitectura_juegos.drawio` (arquitectura, ER, ciclo de vida). Si algo contradice a esos archivos, se pregunta antes de decidir.

## 1. Frontend 100% nativo

- **HTML5 semántico** (`header`, `nav`, `main`, `section`, `article`, `dialog`, `form`, `button`…). Accesible: labels, foco visible, teclado, `aria-*` donde haga falta.
- **CSS moderno con CSS Nesting nativo** (`&`). **Prohibido**: Tailwind, Sass/Less/PostCSS, CSS-in-JS. Variables con custom properties; soportar tema oscuro.
- **Vanilla JavaScript con ES Modules** (`<script type="module">`). **Prohibido**: React, Vue, Svelte, Vite, webpack, npm bundlers, TypeScript que requiera compilar, y cualquier paso de build.
- Debe poder servirse como **archivos estáticos puros** (`python3 -m http.server`, GitHub Pages, etc.). Sin `package.json` obligatorio para correr la app.
- Dependencias externas solo por ESM/CDN con **versión exacta fijada** (ej. `https://esm.sh/@supabase/supabase-js@2.x.y` o jsdelivr `+esm`). Ninguna otra librería salvo que se pida.
- Sin `innerHTML` con datos del usuario o de IGDB sin escapar (usar `textContent` / `createElement` / plantillas con escape). Nunca `eval`.

## 2. Backend: solo archivos locales, cero MCP/CLI de Supabase

- **Prohibido usar herramientas MCP de Supabase o el CLI `supabase`** en este proyecto: el proyecto de Supabase vive en **otra cuenta** distinta a la vinculada. No ejecutar migraciones, despliegues, `execute_sql`, `deploy_edge_function`, etc.
- Todo lo de Supabase se entrega como **archivos en el repo** + instrucciones para aplicarlo a mano:
  - `supabase/migrations/*.sql` (tablas, enum, checks, columnas generadas, índices, vistas, RLS).
  - `supabase/functions/igdb-search/index.ts` (Edge Function en Deno, proxy a IGDB).
  - `supabase/SETUP.md` (guía paso a paso manual).
- Cliente: `@supabase/supabase-js` cargado vía ESM/CDN.
- **Configuración desacoplada**: `config.js` (**gitignored**, con valores reales) y `config.example.js` (commiteado, con placeholders `SUPABASE_URL` y `SUPABASE_ANON_KEY`). El código importa solo `config.js`. Jamás commitear claves reales.
- **Secretos de Twitch/IGDB** (`TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`) solo como secrets de la Edge Function; nunca en el frontend ni en el repo. La función usa `verify_jwt = true`, cachea el token de Twitch hasta expirar y normaliza la respuesta (`igdb_id, title, year, cover_url, genres[], platforms[], summary, developers[], trailer_youtube_id, time_to_beat_seconds`). Modos: búsqueda (`query`) y detalle (`igdb_id`).
- Auth: login correo + contraseña, **sin Sign Up** (deshabilitado en Supabase y sin UI de registro). RLS en todas las tablas con `user_id = auth.uid()` (USING y WITH CHECK), `user_id DEFAULT auth.uid()`. Vistas con `security_invoker = on`.
- Las listas leen **solo la BD propia**. IGDB se llama al buscar para agregar un juego y, **una sola vez por juego**, para completar los datos de un juego guardado antes de que existieran (`details_fetched_at` NULL) al abrir su ficha. Portadas y metadatos (descripción, desarrolladores, tráiler, duración) se persisten en `games`.

## 3. Reglas de negocio críticas

**Juego vs. Partidas**
- `games` = ficha única del juego. `playthroughs` = cada partida (`run_number` = Partida N). Separación estricta: **cada partida tiene su propio estado, fechas, 3 notas, `final_score` y reseña**. Nunca se mezclan ni sobrescriben entre partidas.
- Estados: `want_to_play` (Quiero jugar), `playing` (Jugando), `finished` (Terminado), `abandoned` (Abandonado), con los CHECK de fechas del diagrama.
- Rejugar (o «Empezar de cero») = INSERT de una nueva partida con el mismo `game_id`, `run_number = MAX + 1`, `playing`, notas y reseña vacías. El usuario elige `started_at`: desde que acabó la partida anterior hasta hoy, y hoy por defecto. No se edita la partida anterior.
- Retomar = seguir la **última** partida del juego si está abandonada: vuelve a `playing` con su `started_at`, se borra `abandon_note` y los días de pausa se suman a `paused_days`, porque no cuentan como jugados. No crea otra partida.
- Eliminar: si el juego tiene varias partidas se elige entre solo la que se está viendo y el juego entero. Al borrar una, las posteriores bajan un número. Siempre se puede deshacer unos segundos.
- A lo sumo una partida activa (`want_to_play`/`playing`) por juego.

**Evaluación**
- Colores obligatorios: **Historia = Amarillo (50%)**, **Gameplay = Verde (35%)**, **Gráficos = Azul (15%)**. Los mismos colores en el modal de evaluación y en el modal de detalle.
- Cada nota: 0.1–10.0 con **máximo 1 decimal**.
- `final = 0.50·Historia + 0.35·Gameplay + 0.15·Gráficos`. **Máximo 2 decimales en toda la app**, redondeo half-up (8.975 → 8.98). Calcular con enteros (notas ×10) para evitar errores de coma flotante; la misma fórmula en JS (en vivo) y en SQL (`final_score` generado).
- En grillas/tarjetas se muestra **solo la puntuación final**; el desglose por colores va únicamente en los modales.
- Reseña: texto plano, sin límite estricto ni formato enriquecido.

**Vistas**
- **Terminados**: una tarjeta por juego, puntuación = **última partida terminada** (`MAX(ended_at)`), orden por defecto **de más reciente a más antiguo**, sin agrupar por año. Badge **`×N`** arriba a la derecha solo si N > 1.
- **Abandonados**: una tarjeta por partida. Marca notoria **`Partida N`** si `run_number ≥ 2`, y también en la 1 si el juego se repite en la lista o tiene otra partida activa. La Partida 1 terminada sigue intacta en Terminados.
- **Por reseñar**: partidas `finished` sin calificación **o** sin reseña (o ambas). Clic en la tarjeta abre directo el modal de evaluación; al guardar ambas cosas sale de la vista.
- Al pulsar Terminar se abre el modal (portada + fecha de término + 3 notas con cálculo en vivo + reseña). Las notas y la reseña son opcionales (las tres notas o ninguna). La partida solo pasa a `finished` al pulsar **Guardar**; si se cierra el modal, sigue en `playing`. Si queda `finished` sin notas o sin reseña, aparece en Terminados y también en Por reseñar.
- En Jugando, la fecha de inicio se puede corregir: desde que acabó la partida anterior hasta hoy, dejando sitio a los días de pausa.
- En Abandonados, la fecha en que se dejó se puede corregir: desde el inicio hasta que empezó la partida siguiente o, si no hay, hasta hoy. El motivo también se puede corregir, borrar o anotar después.
- En una partida terminada, las dos fechas se corrigen con `Editar partida`.
- La fecha de término se elige en un calendario propio, nunca antes de `started_at` ni después de hoy.
- En todos los modales, hacer clic fuera (o Escape) cierra y **no guarda** los cambios.
- Ficha del juego: **cada vista enseña solo sus partidas, nunca mezcladas**. Desde Terminados, todas las terminadas, en baraja, cada una con fechas, desglose y reseña. Desde Quiero jugar, Jugando y Abandonados, solo la partida que se abrió.
- Cada vista muestra su contador. El de Terminados cuenta **partidas**, no juegos: uno terminado 3 veces suma 3.

## 4. Convenciones de trabajo

- Sin etapas: lo que falta está en `PENDIENTE.md` y cada cosa se construye cuando el usuario la pide. `PLAN.md` es historia de la app anterior.
- `DESIGN.md` es el diseño vigente y `DATOS.md` dice qué lee y guarda cada pantalla. Se actualizan con cada cambio.
- Cada cambio se prueba localmente antes de darlo por hecho.
- Estructura: `index.html`, `config.example.js`, `css/` (una hoja por pantalla), `fonts/`, `img/`, `js/` (módulos por responsabilidad: `api/`, `ui/`, `views/`, `lib/`), `supabase/`, `tests/`.
- Textos de la UI en español. Código e identificadores en inglés. Fechas como `date` (`YYYY-MM-DD`), sin zona horaria.
- Sin comentarios que repitan el código; solo el porqué cuando no es obvio.
- No agregar funcionalidad fuera de `SPEC.md` salvo que el usuario la pida.
