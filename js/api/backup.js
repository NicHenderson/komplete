import { db } from "./client.js";
import { fetchAllPages } from "./paging.js";

const CHUNK = 500;

export async function fetchBackupData() {
  const [games, runs] = await Promise.all([
    fetchAllPages(() =>
      db().from("games")
        .select("id, igdb_id, title, release_year, cover_url, genres, platforms, "
          + "summary, developers, trailer_youtube_id, time_to_beat_seconds, source, created_at")
        .order("created_at"),
    ),
    fetchAllPages(() =>
      db().from("playthroughs")
        .select("*") // incluye paused_days si la migración 0005 está aplicada
        .order("game_id")
        .order("run_number"),
    ),
  ]);
  return { games, runs };
}

// Lo mínimo para decidir qué es nuevo al importar.
export async function fetchExistingForImport() {
  const [games, runs] = await Promise.all([
    fetchAllPages(() => db().from("games").select("id, igdb_id, title, source").order("id")),
    fetchAllPages(() => db().from("playthroughs").select("game_id, run_number, status").order("id")),
  ]);
  return { games, runs };
}

// Inserta primero los juegos (con UUID generado en el navegador) y luego las partidas.
// No es una transacción: si se corta, reimportar el mismo archivo omite lo ya guardado.
export async function applyImport(plan, onProgress = () => {}) {
  const total = plan.newGames.length + plan.newRuns.length;
  let done = 0;

  for (const [table, rows] of [["games", plan.newGames], ["playthroughs", plan.newRuns]]) {
    for (let i = 0; i < rows.length; i += CHUNK) {
      const chunk = rows.slice(i, i + CHUNK).map(withoutNullCreatedAt);
      // defaultToNull: false → las columnas que falten en una fila usan su DEFAULT (user_id, created_at)
      const { error } = await db().from(table).insert(chunk, { defaultToNull: false });
      if (error) {
        console.error(error);
        throw new Error(
          `La importación se detuvo tras guardar ${done} de ${total} registros. ` +
          "Puedes volver a importar el mismo archivo: lo ya guardado se omite.",
        );
      }
      done += chunk.length;
      onProgress(done, total);
    }
  }
}

function withoutNullCreatedAt(row) {
  if (row.created_at != null) return row;
  const { created_at: _omit, ...rest } = row;
  return rest;
}
