# Lo que falta

La interfaz nueva se integró el 2026-12-25. Esto es lo que queda por construir; cada cosa se hace cuando el usuario lo pide, sin etapas.
Los datos de cada pantalla están en `DATOS.md`, y su diseño, en `DESIGN.md`.

## Pantallas

Hoy muestran un aviso. Sus funciones ya existen en `js/api/` y `js/lib/`:

- [ ] **Ver tráiler:** `trailer_youtube_id`; sin él no hay botón.
- [ ] **Respaldo**, exportar e importar: `fetchBackupData`, `fetchExistingForImport`, `applyImport` y `js/lib/backup.js`.

## Documentos

- [ ] `arquitectura_juegos.drawio`: faltan `paused_days`, las columnas de la migración 0004 y el paso «Retomar» del ciclo de vida.
- [ ] `PLAN.md`: describe la app anterior, por etapas.

## Probar

- [ ] Un teléfono real, sobre todo pasar la baraja de Agregar juego con el dedo.
- [ ] Agregar juego con la cuenta real y la función `igdb-search` desplegada.

## Cómo probar

- Pruebas automáticas: `node --test tests/*.mjs`. La base, con `supabase/tests/verify.sql`.
- Si una pantalla nueva necesita algo de la base, se escriben a la vez la migración, la función de `js/api/` y su prueba. Las migraciones las aplica el usuario a mano.
