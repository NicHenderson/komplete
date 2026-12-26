# SPEC.md — Aplicación Personal de Registro y Reseña de Videojuegos

## 1. Visión y Contexto
Aplicación web personal (uso estrictamente individual / single-user) para reemplazar un Excel de seguimiento de videojuegos. Permite registrar juegos por jugar, partidas en curso, historial de juegos terminados (incluyendo rejugadas independientes), juegos abandonados y una bandeja de pendientes para asegurar que ningún juego terminado quede sin calificación ni reseña escrita.

- **Stack preferido:** HTML5, CSS moderno (con CSS Nesting nativo), Vanilla JavaScript y Supabase (Auth + Base de Datos + Edge Functions).
- **Seguridad:** Sin registro público ("Sign Up" deshabilitado). Solo inicio de sesión con correo y contraseña para el único usuario dueño de la cuenta. Políticas RLS estrictas en Supabase vinculadas al `auth.uid()` del usuario.
- **Libertad de arquitectura:** Tú (Claude) defines el esquema óptimo de base de datos, relaciones, índices y endpoints para cumplir con todas las reglas funcionales descritas a continuación.

---

## 2. Integración de Metadatos (IGDB API)
- Al agregar un nuevo juego, la app debe permitir buscarlo mediante la API de **IGDB** (de Twitch) para autocompletar portada (`cover`), título, año de lanzamiento, géneros y plataformas.
- Se debe resolver de forma segura sin exponer credenciales en el frontend (por ejemplo, mediante una Supabase Edge Function como proxy hacia Twitch/IGDB) y persistir los metadatos elegidos en la base de datos propia para no depender de llamadas externas al navegar las listas.
- Debe existir fallback manual (permitir crear un juego ingresando título y URL de portada manualmente si no aparece en IGDB).

---

## 3. Modelo Conceptual: Juego vs. Partidas (Playthroughs)
El sistema debe separar estrictamente la **ficha base del juego** de **cada partida o intento (run)** que el usuario juega:

- **Rejugabilidad total:** Un mismo juego puede jugarse y terminarse múltiples veces (Partida 1, Partida 2, etc.).
- **Aislamiento total de datos por partida:** Cada partida tiene su propio estado, su propia `fecha de inicio`, su propia `fecha de término` (o abandono), su propia **calificación** y su propia **reseña escrita**. Nunca se mezclan ni sobrescriben datos entre distintas partidas del mismo juego.
- **Estados posibles de una partida:**
  1. `Quiero jugar` (Backlog: el juego está guardado sin fecha de inicio).
  2. `Jugando` (Partida activa con fecha de inicio registrada, sin fecha de término).
  3. `Terminado` (Partida completada con fecha de inicio y fecha de término).
  4. `Abandonado` (Partida iniciada seriamente y abandonada; registra fecha de abandono y opcionalmente motivo/nota).

### Reglas específicas de Rejugadas y Abandono
- **En la vista "Terminados":**
  - Se muestra **una única tarjeta por juego** (no duplicada por cada vez que se terminó).
  - La puntuación visible en la tarjeta debe corresponder a la **última partida terminada** agregada.
  - Si el juego ha sido terminado más de 1 vez, la tarjeta muestra un badge visual en la esquina superior derecha indicando la cantidad de veces terminado (ej. **`×2`**, **`×3`**). Si solo se terminó 1 vez, no muestra badge (o muestra `×1` solo si hay historial previo relevante, priorizando limpieza visual).
  - Al abrir la ficha del juego, se muestran de forma cómoda y dinámica **todas sus partidas terminadas** (Partida 1, Partida 2, etc.), cada una con sus fechas, desglose de notas y reseña separadas. Las que están en curso o abandonadas se ven solo en su propia vista.
- **En la vista "Abandonados":**
  - Si un juego ya fue terminado anteriormente (ej. Partida 1 terminada) y el usuario inicia una rejugada (Partida 2) pero la abandona, el juego debe aparecer en **Abandonados** con una **marca visual notoria** que diga **`Partida 2`** (o el número de intento correspondiente), dejando claro que el juego base ya fue completado y lo que se abandonó fue esa rejugada específica. (Su Partida 1 sigue intacta en la vista de Terminados).
  - Desde aquí se puede volver a jugar: **retomar** la partida, si es la última del juego, con su fecha de inicio original y sin contar los días de pausa, o **empezar de cero** una partida nueva eligiendo la fecha de inicio. Al retomarla sale de Abandonados y se borra el motivo.

---

## 4. Sistema de Calificación y Reseña
- **Categorías e Identidad Visual (Colores obligatorios):**
  1. **Historia** — Peso: **50%** — Color característico obligatorio: **Amarillo**.
  2. **Gameplay** — Peso: **35%** — Color característico obligatorio: **Verde**.
  3. **Gráficos** — Peso: **15%** — Color característico obligatorio: **Azul**.
- **Reglas numéricas y redondeo:**
  - En cada categoría se ingresa una nota entre **`0.1` y `10.0`** con un **máximo de 1 decimal**.
  - Fórmula de cálculo: `Puntuación Final = (0.50 * Historia) + (0.35 * Gameplay) + (0.15 * Gráficos)`.
  - **Precisión global:** Toda la aplicación maneja y muestra un **máximo de 2 decimales** (ej. un cálculo de `8.975` se muestra como `8.98`).
  - **Visualización en tarjetas:** En las vistas generales (grillas de portadas), se muestra **únicamente la Puntuación Final** sobre la tarjeta. El desglose de colores (Amarillo/Verde/Azul) y pesos se muestra dentro de los modales de detalle y evaluación.
- **Reseña escrita:**
  - Campo de texto libre en texto plano (sin límite estricto de caracteres ni formato enriquecido complejo).

---

## 5. Las 5 Vistas Principales y Flujos de UI

1. **Quiero jugar:** Lista/grilla de juegos pendientes por empezar. Permite iniciar una partida rápidamente (registrando fecha de inicio y moviéndolo a *Jugando*).
2. **Jugando:** Partidas actualmente en curso. Permite marcarlas como **Terminado** o **Abandonado**.
   - **Flujo al terminar un juego:** Al marcar una partida como terminada, se abre automáticamente un modal dedicado (estilo tarjeta con portada al costado + formulario limpio) que permite registrar la **fecha de término**, ingresar la **calificación** (las 3 notas con cálculo en vivo) y escribir la **reseña**.
3. **Terminados:**
   - Muestra **todos y cada uno** de los juegos terminados en una grilla/lista larga de portadas hacia abajo (sin agrupar por año por defecto).
   - **Orden por defecto:** Del terminado **más recientemente al más antiguo**.
   - **Controles superiores:** Barra de búsqueda por nombre y botones/selectores para filtrar (por año de término, etc.) y ordenar (por fecha, mejor puntuación, peor puntuación, etc.).
4. **Abandonados:** Lista de partidas abandonadas, destacando visualmente el badge de número de partida (ej. `Partida 2`) cuando corresponde a una rejugada.
5. **Por reseñar / Pendientes de evaluar:**
   - Muestra exclusivamente partidas en estado **`Terminado`** a las que les falte la **calificación**, les falte la **reseña escrita**, o les falten **ambas cosas**.
   - El objetivo de esta vista es garantizar que ningún juego terminado quede incompleto.
   - **Acción directa:** Al hacer clic en cualquier tarjeta de esta vista, se abre **automáticamente el modal de Reseña y Calificación** de esa partida. Una vez que tiene tanto puntuación como reseña guardadas, desaparece automáticamente de esta vista.

---

## 6. Alcance de Fases (Roadmap)
- **Fase 1 (Core V1):** Autenticación privada, integración con IGDB, las 5 vistas con sus reglas de negocio, gestión completa de partidas/rejugadas, modal de evaluación con los colores requeridos y cálculo a 2 decimales.
- **Fase 2 (Post-V1 / Al finalizar):** Módulo de **Exportar / Importar galería de partidas** (para respaldar o migrar historial completo en formato portable).