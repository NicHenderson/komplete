import { db } from "./client.js";
import { fetchAllPages } from "./paging.js";

// Las filas se recuerdan un minuto para que cambiar de vista sea inmediato. Guardar algo las olvida (games.js)
const FRESH = 60_000;
const cache = new Map();
export const forgetRows = () => cache.clear();

function remembered(key, load) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < FRESH) return hit.rows.then((rows) => [...rows]);
  const entry = { at: Date.now() };
  entry.rows = load().catch((err) => {
    if (cache.get(key) === entry) cache.delete(key);
    console.error(err);
    throw new Error("Revisa tu conexión y vuelve a intentarlo.");
  });
  cache.set(key, entry);
  return entry.rows.then((rows) => [...rows]);
}

// Una consulta HEAD por vista: solo trae el total, no las filas.
export async function fetchCounts(views) {
  const results = await Promise.all(
    views.map((v) => (v.counts
      ? db().from("v_playthrough_details").select("*", { count: "exact", head: true }).eq("status", v.counts)
      : db().from(v.source).select("*", { count: "exact", head: true }))),
  );
  const counts = {};
  results.forEach(({ count, error }, i) => {
    counts[views[i].id] = error ? null : count ?? 0;
  });
  return counts;
}

export function fetchRows(view) {
  return remembered(view.id, () => fetchAllPages(() =>
    db()
      .from(view.source)
      .select(view.columns)
      .order(view.orderBy, { ascending: false, nullsFirst: false })
      .order("title", { ascending: true }),
  ));
}

// Lo mínimo de toda la colección: para saber, al buscar un juego, si ya está y en qué partida va
export function fetchLibrary() {
  return remembered("library", () => fetchAllPages(() =>
    db()
      .from("v_playthrough_details")
      .select("playthrough_id, game_id, igdb_id, title, run_number, status, started_at, ended_at")
      .order("playthrough_id"),
  ));
}

// Fechas de todas las partidas terminadas: para filtrar Terminados por cualquier año en que se terminó.
export function fetchFinishedDates() {
  return remembered("finished-dates", () => fetchAllPages(() =>
    db()
      .from("playthroughs")
      .select("game_id, run_number, ended_at")
      .eq("status", "finished")
      .order("ended_at", { ascending: false }),
  ));
}
