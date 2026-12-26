# PLAN.md — Desarrollo por etapas

Cada etapa es aislada y probable por sí sola. Se empieza la siguiente solo con tu confirmación. Reglas globales en `CLAUDE.md` (cero MCP/CLI de Supabase: todo se entrega como archivos locales).

---

## Cómo correr la app
```bash
python3 serve.py
```
Abrir http://localhost:8080. `serve.py` es `http.server` con `Cache-Control: no-store`, para que el navegador nunca mezcle módulos viejos y nuevos. En producción sirve cualquier hosting estático.

Pruebas de la puntuación y del respaldo (solo requiere Node, sin npm):
```bash
node --test tests/score.test.mjs tests/backup.test.mjs
```

---

## Etapa 1 — Base del repo y backend en archivos locales ✅ (verificada en Supabase)

**Entregables**
- Estructura limpia:
  ```
  index.html
  config.example.js        # SUPABASE_URL, SUPABASE_ANON_KEY (placeholders)
  .gitignore               # config.js, .env, .DS_Store
  css/  js/                # vacíos con README breve o placeholders mínimos
  supabase/
    SETUP.md
    migrations/
      0001_schema.sql      # enum playthrough_status, games, playthroughs, checks, final_score generado, índices
      0002_views.sql       # v_backlog, v_playing, v_finished_games, v_abandoned, v_pending_reviews (security_invoker)
      0003_rls.sql         # RLS en games y playthroughs, user_id = auth.uid()
    functions/igdb-search/index.ts   # Edge Function Deno (Twitch OAuth cacheado + IGDB + normalización)
  ```
- SQL fiel al diagrama (CHECK por estado, `UNIQUE(game_id, run_number)`, una partida activa por juego, `final_score = ROUND(0.5H+0.35G+0.15Gr, 2)`, índices indicados).
- `supabase/SETUP.md` paso a paso para tu otra cuenta: crear proyecto, deshabilitar Sign Up, crear tu usuario manualmente, ejecutar los `.sql` en orden en el SQL Editor, crear app en Twitch Developers, configurar secrets (`TWITCH_CLIENT_ID/SECRET`), desplegar la función con `verify_jwt = true`, copiar URL y anon key a `config.js`, y pruebas de verificación (consultas SQL y `curl`).

**Aceptación**: los `.sql` corren sin errores en un proyecto limpio; un INSERT que viole un CHECK falla; con RLS, otro usuario/anon no ve filas; `curl` a la función con JWT devuelve resultados normalizados y sin JWT devuelve 401.

---

## Etapa 2 — Login cerrado y shell de la app ✅ (login real probado)

**Entregables**
- Pantalla de login (correo + contraseña), sin enlace ni flujo de registro; manejo de errores; sesión persistente y cierre de sesión.
- Guardia de sesión: sin sesión solo se ve el login.
- Shell con navegación entre las 5 vistas (Quiero jugar, Jugando, Terminados, Abandonados, Por reseñar), **contadores** por vista leídos de Supabase, estados vacíos y de carga; diseño responsive y accesible.
- Módulos base: cliente Supabase, router por hash, helpers de UI, tokens de CSS (incluye amarillo/verde/azul).

**Aceptación**: login válido entra; inválido muestra error; recargar mantiene sesión; navegar entre vistas funciona sin recargar; contadores correctos con datos de prueba insertados a mano.

---

## Etapa 3 — Agregar juego, estados y rejugar ✅ (probada con sesión real)

**Entregables**
- Modal "Agregar juego": buscador IGDB (debounce, resultados con portada/año/plataformas) + fallback manual (título + URL de portada, `source = 'manual'`); evita duplicados por `igdb_id`; elige destino inicial (Quiero jugar o Jugando).
- Transiciones: Quiero jugar → Jugando (`started_at` = hoy), Jugando → Abandonado (fecha y motivo opcional), Jugando → Terminado (solo cambia el estado y deja el hook para el modal de la Etapa 4), eliminar juego/partida con confirmación.
- Flujo **Rejugar**: crea Partida N+1 (`run_number = MAX + 1`, `playing`, notas/reseña vacías) sin tocar partidas anteriores.
- Abandonados con marca `Partida N` cuando `run_number ≥ 2`.

**Aceptación**: agregar por IGDB y manual; mover entre estados; rejugar y abandonar la Partida 2 muestra `Partida 2` en Abandonados y deja la Partida 1 intacta; contadores se actualizan.

---

## Etapa 4 — Evaluación, Por reseñar y detalle ✅ (probada con sesión real)

**Entregables**
- Modal Terminar/Evaluar (portada al costado + formulario): fecha de término, 3 notas con colores obligatorios (Historia amarillo 50%, Gameplay verde 35%, Gráficos azul 15%), validación 0.1–10.0 con 1 decimal, **puntuación final en vivo a 2 decimales**, reseña en texto plano. Se abre automáticamente al marcar Terminado; se puede cerrar sin completar.
- Vista **Por reseñar**: solo partidas `finished` sin nota y/o sin reseña; clic abre el modal directo; al guardar ambas sale de la vista y el contador baja.
- Vista **Terminados** básica: una tarjeta por juego, puntuación de la última partida terminada, orden más reciente → más antiguo, badge `×N` si N > 1.
- Modal de detalle: todas las partidas del juego (Partida 1, 2, …) con fechas, desglose por colores y reseña separados; acción Rejugar desde aquí.
- Utilidad de redondeo con enteros + pruebas (8.975 → 8.98, extremos 0.1 y 10.0).

**Aceptación**: terminar sin calificar → aparece en Por reseñar; completar → desaparece; terminar dos veces el mismo juego → una tarjeta con `×2` y puntuación de la última; detalle muestra ambas partidas sin mezclar datos.

---

## Etapa 5 — Filtros/orden en Terminados y exportar/importar 🟡 (implementada; falta probar con sesión real)

Formato del respaldo (`schema_version: 1`): `{ app, schema_version, exported_at, counts, games: [{ igdb_id, title, release_year, cover_url, genres, platforms, source, created_at, playthroughs: [{ run_number, status, started_at, ended_at, abandon_note, score_story, score_gameplay, score_graphics, final_score, review, created_at }] }] }`. `final_score` es informativo; al importar lo recalcula la base.

**Entregables**
- Terminados: búsqueda por nombre, filtro por año de término (y otros razonables, p. ej. género/plataforma), ordenar por fecha (por defecto más reciente), mejor y peor puntuación; los controles no alteran el orden por defecto al cargar.
- **Exportar** galería completa (juegos + todas las partidas) a JSON versionado (`schema_version`).
- **Importar** JSON: validación de esquema y rangos, vista previa con conteos, modo sin duplicar (por `igdb_id` / `run_number`), reporte de errores, nunca sobrescribe silenciosamente.

**Aceptación**: exportar → borrar datos de prueba → importar restaura todo (incluida cada partida y reseña); importar dos veces no duplica; un JSON inválido se rechaza con mensaje claro.

---

## Decisiones que asumo (dime si alguna no te sirve)
1. Se sirve con cualquier servidor estático (`python3 -m http.server`); no hay build.
2. `supabase-js` por `esm.sh` con versión fijada.
3. Las portadas se guardan como URL de IGDB (`t_cover_big`); copiar a Storage queda fuera de alcance.
