import { db } from "./client.js";
import { forgetRows } from "./views.js";

export async function searchIgdb(query) {
  const { data, error } = await db().functions.invoke("igdb-search", { body: { query } });
  if (error) throw new Error("No se pudo buscar en IGDB. Inténtalo de nuevo o escríbelo a mano.");
  return data?.results ?? [];
}

// Agrega un juego a la biblioteca con una partida nueva.
// Si el juego ya existe (por `igdb_id`, o por `game_id` si se escribió a mano), reutiliza su ficha: será la Partida N+1.
// scores y review solo se guardan si entra como Terminado.
export async function addGame(meta, { status, startedAt, endedAt, scores, review } = {}) {
  let gameId = meta.game_id ?? null;
  let created = false;

  if (!gameId && meta.igdb_id != null) {
    const { data, error } = await db().from("games").select("id").eq("igdb_id", meta.igdb_id).maybeSingle();
    if (error) throw friendly(error);
    gameId = data?.id ?? null;
  }

  if (!gameId) {
    const { data, error } = await db()
      .from("games")
      .insert({
        igdb_id: meta.igdb_id ?? null,
        title: meta.title,
        release_year: meta.release_year ?? null,
        cover_url: meta.cover_url ?? null,
        genres: meta.genres ?? [],
        platforms: meta.platforms ?? [],
        source: meta.source,
        ...detailFields(meta),
        // Lo que no trae la búsqueda tampoco lo tendrá el detalle: no hace falta volver a pedirlo
        details_fetched_at: meta.source === "igdb" ? new Date().toISOString() : null,
      })
      .select("id")
      .single();
    if (error) throw friendly(error);
    gameId = data.id;
    created = true;
  }

  try {
    return await insertPlaythrough(gameId, status, { startedAt, endedAt, scores, review });
  } catch (err) {
    // No dejar una ficha huérfana si la partida no se pudo crear
    if (created) await db().from("games").delete().eq("id", gameId);
    throw err;
  }
}

export function replay(gameId, startedAt) {
  return insertPlaythrough(gameId, "playing", { startedAt });
}

export function startPlaythrough(id, startedAt) {
  return updatePlaythrough(id, { status: "playing", started_at: startedAt });
}

// Corregir el día en que empezó una partida en curso
export function changeStart(id, startedAt) {
  return updatePlaythrough(id, { started_at: startedAt }, "playing");
}

// Corregir el día en que se dejó una partida abandonada
export function changeLeft(id, endedAt) {
  return updatePlaythrough(id, { ended_at: endedAt }, "abandoned");
}

// Corregir el motivo de una partida abandonada. Sin texto, se queda sin motivo
export function changeReason(id, note) {
  return updatePlaythrough(id, { abandon_note: note || null }, "abandoned");
}

// Deshacer un «Empezar»: vuelve a Quiero jugar, que no lleva fechas
export function undoStart(id) {
  return updatePlaythrough(id, { status: "want_to_play", started_at: null }, "playing");
}

// Con `values` ({ scores, review }) guarda también la evaluación, en una sola escritura
export function finishPlaythrough(id, endedAt, values) {
  return updatePlaythrough(id, { status: "finished", ended_at: endedAt, ...(values && evaluationFields(values)) });
}

export function abandonPlaythrough(id, endedAt, note) {
  return updatePlaythrough(id, { status: "abandoned", ended_at: endedAt, abandon_note: note || null });
}

// Deshacer un «Terminar» o un «Abandonar». La base no admite motivo, notas ni reseña en una partida en curso
export function resumePlaythrough(id) {
  return updatePlaythrough(id, { status: "playing", ended_at: null, abandon_note: null, ...evaluationFields({}) });
}

// Retomar una partida abandonada: conserva su inicio y pierde el motivo. Necesita la migración 0005.
// `pausedDays` es la pausa total; que no haya otra partida activa lo exige un índice único de la base.
export function retakePlaythrough(id, pausedDays) {
  return updatePlaythrough(id, { status: "playing", ended_at: null, abandon_note: null, paused_days: pausedDays }, "abandoned");
}

// Deshacer «Retomar»: recibe la partida como estaba. Necesita la migración 0005.
export function undoRetake(id, { ended_at, abandon_note, paused_days = 0 }) {
  return updatePlaythrough(id, { status: "abandoned", ended_at, abandon_note, paused_days }, "playing");
}

// Borra una partida. Si era la única del juego, borra también la ficha.
export async function deletePlaythrough(id, gameId) {
  const { error } = await db().from("playthroughs").delete().eq("id", id);
  if (error) throw friendly(error);
  forgetRows();

  const { count, error: countError } = await db()
    .from("playthroughs")
    .select("id", { count: "exact", head: true })
    .eq("game_id", gameId);
  if (countError) throw friendly(countError);

  if (count === 0) {
    const { error: gameError } = await db().from("games").delete().eq("id", gameId);
    if (gameError) throw friendly(gameError);
  }
}

// Las fechas (la de inicio, solo si se corrige), las 3 notas (todas o ninguna) y la reseña. final_score lo calcula la base.
export function saveEvaluation(id, { startedAt, endedAt, ...values }) {
  return updatePlaythrough(id, { ...(startedAt && { started_at: startedAt }), ended_at: endedAt, ...evaluationFields(values) });
}

function evaluationFields({ scores, review }) {
  return {
    score_story: scores?.story ?? null,
    score_gameplay: scores?.gameplay ?? null,
    score_graphics: scores?.graphics ?? null,
    review: review || null,
  };
}

const GAME_INFO_COLUMNS = "id, igdb_id, title, cover_url, release_year, genres, platforms, source, "
  + "summary, developers, trailer_youtube_id, time_to_beat_seconds, details_fetched_at";

// Ficha completa de un juego (para el modal de Quiero jugar)
export async function fetchGameInfo(gameId) {
  const { data, error } = await db().from("games").select(GAME_INFO_COLUMNS).eq("id", gameId).single();
  if (error) {
    console.error(error);
    throw new Error("No se pudieron cargar los datos del juego.");
  }
  return data;
}

// Un juego de IGDB guardado antes de que existieran estos datos: se piden una sola vez y se guardan.
// Solo se rellena lo que falta; nunca se pisa lo que ya está en la base.
export function needsGameDetails(game) {
  return game.source === "igdb" && game.igdb_id != null && !game.details_fetched_at;
}

export async function completeGameDetails(game) {
  const { data, error } = await db().functions.invoke("igdb-search", { body: { igdb_id: game.igdb_id } });
  if (error) throw new Error("No se pudieron traer los datos desde IGDB.");

  const found = data?.result ?? null;
  const patch = { details_fetched_at: new Date().toISOString() };
  if (found) {
    const details = detailFields(found);
    for (const [key, value] of Object.entries(details)) {
      const empty = game[key] == null || (Array.isArray(game[key]) && game[key].length === 0);
      if (empty) patch[key] = value;
    }
    if (!game.genres?.length && found.genres?.length) patch.genres = found.genres;
    if (!game.platforms?.length && found.platforms?.length) patch.platforms = found.platforms;
    if (game.release_year == null && found.year) patch.release_year = found.year;
  }

  const { data: saved, error: saveError } = await db()
    .from("games").update(patch).eq("id", game.id).select(GAME_INFO_COLUMNS).single();
  if (saveError) throw friendly(saveError);
  forgetRows();
  return saved;
}

function detailFields(meta) {
  return {
    summary: meta.summary ?? null,
    developers: meta.developers ?? [],
    trailer_youtube_id: meta.trailer_youtube_id ?? null,
    time_to_beat_seconds: meta.time_to_beat_seconds ?? null,
  };
}

// Ficha del juego + todas sus partidas (Partida 1, 2, …).
export async function fetchGameDetail(gameId) {
  const [game, runs] = await Promise.all([
    db().from("games")
      .select(GAME_INFO_COLUMNS)
      .eq("id", gameId)
      .single(),
    db().from("playthroughs")
      .select("*") // paused_days solo existe desde la migración 0005: pedirla por su nombre fallaría antes
      .eq("game_id", gameId)
      .order("run_number", { ascending: true }),
  ]);
  if (game.error || runs.error) {
    console.error(game.error ?? runs.error);
    throw new Error("No se pudo cargar el juego.");
  }
  return { game: game.data, runs: runs.data };
}

// Eliminar devuelve lo borrado tal como estaba, para poder deshacerlo -------

async function runsOf(gameId) {
  const { data, error } = await db().from("playthroughs").select("*").eq("game_id", gameId).order("run_number", { ascending: true });
  if (error) throw friendly(error);
  return data;
}

// Borra el juego y, por ON DELETE CASCADE, todas sus partidas.
export async function removeGame(gameId) {
  const runs = await runsOf(gameId);
  const { data, error } = await db().from("games").delete().eq("id", gameId).select("*");
  if (error) throw friendly(error);
  if (!data.length) throw new Error("No se encontró el juego. Recarga la página.");
  forgetRows();
  return { game: data[0], runs };
}

export async function restoreGame({ game, runs }) {
  const { error } = await db().from("games").insert(own(game));
  if (error) throw friendly(error);
  const { error: runsError } = await db().from("playthroughs").insert(runs.map(own));
  if (runsError) {
    await db().from("games").delete().eq("id", game.id); // sin partidas no; así se puede reintentar
    throw friendly(runsError);
  }
  forgetRows();
}

// Borra una partida de un juego que tiene más. Las posteriores bajan un número: la Partida N es siempre la enésima.
export async function removeRun({ id, game_id }) {
  const before = await runsOf(game_id);
  const run = before.find((r) => r.id === id);
  if (!run) throw new Error("No se encontró la partida. Recarga la página.");
  const { error } = await db().from("playthroughs").delete().eq("id", id);
  if (error) throw friendly(error);
  forgetRows();
  // De menor a mayor, el número de destino siempre está libre. Si falla a medias queda un salto, que no rompe nada
  try {
    for (const later of before.filter((r) => r.run_number > run.run_number)) await renumber(later.id, later.run_number - 1);
  } catch (err) { console.error(err); }
  return { run, later: before.filter((r) => r.run_number > run.run_number) };
}

export async function restoreRun({ run, later }) {
  for (const { id, run_number } of later.toReversed()) await renumber(id, run_number);
  const { error } = await db().from("playthroughs").insert(own(run));
  if (error) throw friendly(error);
  forgetRows();
}

async function renumber(id, number) {
  const { error } = await db().from("playthroughs").update({ run_number: number }).eq("id", id);
  if (error) throw friendly(error);
}

// Lo que pone la base (el dueño y la nota final) no se envía
const own = ({ user_id, final_score, ...row }) => row;

// Fechas según el estado: Quiero jugar sin fechas, Jugando con inicio, Terminado con ambas.
// Notas y reseña solo en Terminado (así lo exigen los CHECK de la tabla).
async function insertPlaythrough(gameId, status, { startedAt = null, endedAt = null, scores = null, review = "" } = {}) {
  const finished = status === "finished";
  // run_number lo asigna el trigger (MAX + 1)
  const { data, error } = await db()
    .from("playthroughs")
    .insert({
      game_id: gameId,
      status,
      started_at: status === "want_to_play" ? null : startedAt,
      ended_at: finished ? endedAt : null,
      score_story: finished ? scores?.story ?? null : null,
      score_gameplay: finished ? scores?.gameplay ?? null : null,
      score_graphics: finished ? scores?.graphics ?? null : null,
      review: finished && review ? review : null,
    })
    .select("id, game_id, run_number")
    .single();
  if (error) throw friendly(error);
  forgetRows();
  return data;
}

// `from`: el estado que debe tener la partida para que el cambio se aplique
async function updatePlaythrough(id, fields, from = null) {
  let query = db().from("playthroughs").update(fields).eq("id", id);
  if (from) query = query.eq("status", from);
  const { data, error } = await query.select("id");
  if (error) throw friendly(error);
  // Con RLS, un update sobre una fila ajena no falla: simplemente no afecta nada
  if (!data?.length) throw new Error("No se encontró la partida. Recarga la página.");
  forgetRows();
}

function friendly(error) {
  console.error(error);
  const msg = error.message ?? "";
  if (error.code === "23505" && msg.includes("one_active")) {
    return new Error("Este juego ya tiene una partida en Quiero jugar o Jugando.");
  }
  if (error.code === "23505") return new Error("Ese juego ya está en tu biblioteca.");
  if (error.code === "23514") return new Error("Los datos no son válidos. Revisa las fechas.");
  return new Error("Revisa tu conexión e inténtalo de nuevo.");
}
