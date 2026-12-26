// Respaldo portable de la galería: formato, validación e importación sin duplicados.
// Funciones puras (sin red ni DOM) para poder probarlas con node --test.

export const BACKUP_APP = "game-tracker";
export const BACKUP_VERSION = 1;

const STATUSES = ["want_to_play", "playing", "finished", "abandoned"];
const ACTIVE = new Set(["want_to_play", "playing"]);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{6,32}$/;
const MAX_ERRORS = 50;

// Formato: un objeto por juego con sus partidas anidadas. Sin UUID internos,
// así el archivo se puede importar en cualquier cuenta.
export function buildBackup(games, runs, now = new Date()) {
  const runsByGame = new Map();
  for (const run of runs) {
    if (!runsByGame.has(run.game_id)) runsByGame.set(run.game_id, []);
    runsByGame.get(run.game_id).push(run);
  }

  const sorted = [...games].sort((a, b) => a.title.localeCompare(b.title, "es"));
  return {
    app: BACKUP_APP,
    schema_version: BACKUP_VERSION,
    exported_at: now.toISOString(),
    counts: { games: games.length, playthroughs: runs.length },
    games: sorted.map((g) => ({
      igdb_id: g.igdb_id ?? null,
      title: g.title,
      release_year: g.release_year ?? null,
      cover_url: g.cover_url ?? null,
      genres: g.genres ?? [],
      platforms: g.platforms ?? [],
      summary: g.summary ?? null,
      developers: g.developers ?? [],
      trailer_youtube_id: g.trailer_youtube_id ?? null,
      time_to_beat_seconds: g.time_to_beat_seconds ?? null,
      source: g.source,
      created_at: g.created_at ?? null,
      playthroughs: (runsByGame.get(g.id) ?? [])
        .sort((a, b) => a.run_number - b.run_number)
        .map((r) => ({
          run_number: r.run_number,
          status: r.status,
          started_at: r.started_at ?? null,
          ended_at: r.ended_at ?? null,
          paused_days: r.paused_days ?? 0,
          abandon_note: r.abandon_note ?? null,
          score_story: r.score_story ?? null,
          score_gameplay: r.score_gameplay ?? null,
          score_graphics: r.score_graphics ?? null,
          final_score: r.final_score ?? null, // informativo: al importar lo recalcula la base
          review: r.review ?? null,
          created_at: r.created_at ?? null,
        })),
    })),
  };
}

// Revisa el archivo con las mismas reglas que la base de datos.
// Devuelve { errors, games }: si hay errores, no se importa nada.
export function validateBackup(data) {
  const errors = [];
  const fail = (message) => ({ errors: [message], games: [] });

  if (!isObject(data) || data.app !== BACKUP_APP) return fail("El archivo no es un respaldo de Komplete.");
  if (data.schema_version !== BACKUP_VERSION) {
    return fail(`Versión de respaldo no soportada: ${String(data.schema_version)}.`);
  }
  if (!Array.isArray(data.games)) return fail("El respaldo no tiene la lista de juegos.");

  const seenIgdb = new Set();
  const games = [];

  data.games.forEach((raw, i) => {
    const where = `Juego ${i + 1}${typeof raw?.title === "string" ? ` «${raw.title}»` : ""}`;
    const err = (msg) => errors.push(`${where}: ${msg}`);
    if (!isObject(raw)) return err("no es un objeto válido.");

    const title = typeof raw.title === "string" ? raw.title.trim() : "";
    if (!title) err("falta el título.");

    const source = raw.source;
    if (source !== "igdb" && source !== "manual") err("«source» debe ser «igdb» o «manual».");

    const igdbId = raw.igdb_id ?? null;
    if (source === "igdb") {
      if (!Number.isInteger(igdbId) || igdbId <= 0) err("los juegos de IGDB necesitan un igdb_id entero.");
      else if (seenIgdb.has(igdbId)) err(`el igdb_id ${igdbId} está repetido en el archivo.`);
      else seenIgdb.add(igdbId);
    }
    if (source === "manual" && igdbId !== null) err("un juego manual no lleva igdb_id.");

    const year = raw.release_year ?? null;
    if (year !== null && !(Number.isInteger(year) && year >= 1950 && year <= 2100)) err("release_year no es válido.");

    const cover = raw.cover_url ?? null;
    if (cover !== null && !(typeof cover === "string" && /^https?:\/\//i.test(cover))) {
      err("cover_url debe ser una URL http(s).");
    }

    const genres = stringArray(raw.genres ?? [], "genres", err);
    const platforms = stringArray(raw.platforms ?? [], "platforms", err);
    // Datos extra de IGDB: opcionales (los respaldos anteriores no los traen)
    const summary = optionalText(raw.summary, "summary", err);
    const developers = stringArray(raw.developers ?? [], "developers", err);
    const trailer = raw.trailer_youtube_id ?? null;
    if (trailer !== null && !(typeof trailer === "string" && YOUTUBE_ID_RE.test(trailer))) {
      err("trailer_youtube_id no es un ID de YouTube válido.");
    }
    const timeToBeat = raw.time_to_beat_seconds ?? null;
    if (timeToBeat !== null && !(Number.isInteger(timeToBeat) && timeToBeat > 0 && timeToBeat <= 2147483647)) {
      err("time_to_beat_seconds debe ser un entero positivo.");
    }
    const createdAt = timestamp(raw.created_at, err);

    if (!Array.isArray(raw.playthroughs) || raw.playthroughs.length === 0) {
      err("debe tener al menos una partida.");
      return;
    }

    const runNumbers = new Set();
    let activeCount = 0;
    const playthroughs = raw.playthroughs.map((r, j) => {
      const runLabel = Number.isInteger(r?.run_number) ? `Partida ${r.run_number}` : `partida ${j + 1}`;
      const rerr = (msg) => errors.push(`${where}, ${runLabel}: ${msg}`);
      if (!isObject(r)) {
        rerr("no es un objeto válido.");
        return null;
      }

      if (!Number.isInteger(r.run_number) || r.run_number < 1 || r.run_number > 32767) rerr("run_number no es válido.");
      else if (runNumbers.has(r.run_number)) rerr("run_number repetido en este juego.");
      else runNumbers.add(r.run_number);

      if (!STATUSES.includes(r.status)) rerr(`estado desconocido «${String(r.status)}».`);
      if (ACTIVE.has(r.status)) activeCount++;

      const started = date(r.started_at, "started_at", rerr);
      const ended = date(r.ended_at, "ended_at", rerr);
      if (r.status === "want_to_play" && (started || ended)) rerr("«Quiero jugar» no lleva fechas.");
      if (r.status === "playing" && (!started || ended)) rerr("«Jugando» necesita fecha de inicio y no lleva fecha de término.");
      if ((r.status === "finished" || r.status === "abandoned") && (!started || !ended)) {
        rerr("necesita fecha de inicio y de término.");
      }
      if (started && ended && ended < started) rerr("la fecha de término es anterior a la de inicio.");

      const scores = ["score_story", "score_gameplay", "score_graphics"].map((key) => {
        const tenths = scoreTenths(r[key]);
        if (Number.isNaN(tenths)) rerr(`${key} debe estar entre 0.1 y 10 con 1 decimal.`);
        return tenths;
      });
      const present = scores.filter((s) => s !== null && !Number.isNaN(s)).length;
      if (present !== 0 && present !== 3) rerr("las 3 notas van juntas: todas o ninguna.");
      if (present > 0 && r.status !== "finished") rerr("solo una partida terminada lleva notas.");

      const review = optionalText(r.review, "review", rerr);
      if (review && r.status !== "finished") rerr("solo una partida terminada lleva reseña.");
      const note = optionalText(r.abandon_note, "abandon_note", rerr);
      if (note && r.status !== "abandoned") rerr("solo una partida abandonada lleva motivo.");

      // Pausa de una partida retomada: los respaldos anteriores no la traen
      const paused = r.paused_days ?? 0;
      if (!Number.isInteger(paused) || paused < 0 || paused > 2147483647) rerr("paused_days debe ser un entero de 0 en adelante.");

      return {
        run_number: r.run_number,
        status: r.status,
        started_at: started,
        ended_at: ended,
        abandon_note: note,
        // Solo si la hay: así un respaldo sin pausas también entra en una base sin la migración 0005
        ...(paused > 0 && { paused_days: paused }),
        score_story: present === 3 ? scores[0] / 10 : null,
        score_gameplay: present === 3 ? scores[1] / 10 : null,
        score_graphics: present === 3 ? scores[2] / 10 : null,
        review,
        created_at: timestamp(r.created_at, rerr),
      };
    });

    if (activeCount > 1) err("tiene más de una partida en «Quiero jugar» o «Jugando».");

    games.push({
      igdb_id: source === "igdb" ? igdbId : null,
      title,
      release_year: year,
      cover_url: cover,
      genres,
      platforms,
      summary,
      developers,
      trailer_youtube_id: trailer,
      time_to_beat_seconds: timeToBeat,
      source,
      created_at: createdAt,
      playthroughs: playthroughs.filter(Boolean),
    });
  });

  if (errors.length > MAX_ERRORS) {
    const extra = errors.length - MAX_ERRORS;
    errors.length = MAX_ERRORS;
    errors.push(`…y ${extra} errores más.`);
  }
  return { errors, games: errors.length ? [] : games };
}

// Decide qué insertar sin tocar lo que ya existe:
// - Juego de IGDB: se reconoce por igdb_id. Juego manual: por título (sin mayúsculas ni tildes).
// - Partida con un run_number que ya existe en ese juego: se omite (nunca se sobrescribe).
// - Partida activa cuando el juego ya tiene una activa: se omite con aviso.
export function planImport(games, existingGames, existingRuns, newId = () => crypto.randomUUID()) {
  const byIgdb = new Map();
  const byManualTitle = new Map();
  for (const g of existingGames) {
    if (g.igdb_id != null) byIgdb.set(g.igdb_id, g);
    else if (!byManualTitle.has(normalizeTitle(g.title))) byManualTitle.set(normalizeTitle(g.title), g);
  }

  const runInfo = new Map();
  for (const r of existingRuns) {
    if (!runInfo.has(r.game_id)) runInfo.set(r.game_id, { numbers: new Set(), hasActive: false });
    const info = runInfo.get(r.game_id);
    info.numbers.add(r.run_number);
    if (ACTIVE.has(r.status)) info.hasActive = true;
  }

  const plan = { newGames: [], newRuns: [], matchedGames: 0, skippedRuns: 0, warnings: [] };

  for (const game of games) {
    const { playthroughs, ...fields } = game;
    const match = game.source === "igdb" ? byIgdb.get(game.igdb_id) : byManualTitle.get(normalizeTitle(game.title));

    if (!match) {
      const id = newId();
      plan.newGames.push({ id, ...fields });
      for (const run of playthroughs) plan.newRuns.push({ ...run, game_id: id });
      continue;
    }

    plan.matchedGames++;
    const info = runInfo.get(match.id) ?? { numbers: new Set(), hasActive: false };
    for (const run of playthroughs) {
      if (info.numbers.has(run.run_number)) {
        plan.skippedRuns++;
        continue;
      }
      if (ACTIVE.has(run.status) && info.hasActive) {
        plan.skippedRuns++;
        plan.warnings.push(`«${game.title}», Partida ${run.run_number}: ya tienes una partida activa de este juego; se omite.`);
        continue;
      }
      plan.newRuns.push({ ...run, game_id: match.id });
      info.numbers.add(run.run_number);
      if (ACTIVE.has(run.status)) info.hasActive = true;
    }
  }

  return plan;
}

export function normalizeTitle(title) {
  return String(title).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function stringArray(value, name, err) {
  if (!Array.isArray(value) || !value.every((v) => typeof v === "string")) {
    err(`«${name}» debe ser una lista de textos.`);
    return [];
  }
  return value;
}

function date(value, name, err) {
  if (value == null || value === "") return null;
  if (typeof value !== "string" || !DATE_RE.test(value)) {
    err(`${name} debe tener formato AAAA-MM-DD.`);
    return null;
  }
  const [y, m, d] = value.split("-").map(Number);
  const real = new Date(Date.UTC(y, m - 1, d));
  if (real.getUTCFullYear() !== y || real.getUTCMonth() !== m - 1 || real.getUTCDate() !== d) {
    err(`${name} no es una fecha real.`);
    return null;
  }
  return value;
}

function timestamp(value, err) {
  if (value == null || value === "") return null;
  if (typeof value !== "string" || Number.isNaN(Date.parse(value))) {
    err("created_at no es una fecha válida.");
    return null;
  }
  return value;
}

// null si vacío, NaN si inválido, o décimas (1–100)
function scoreTenths(value) {
  if (value == null || value === "") return null;
  const n = typeof value === "string" ? Number(value.replace(",", ".")) : value;
  if (typeof n !== "number" || !Number.isFinite(n)) return NaN;
  const tenths = Math.round(n * 10);
  if (Math.abs(n * 10 - tenths) > 1e-6) return NaN;
  return tenths >= 1 && tenths <= 100 ? tenths : NaN;
}

function optionalText(value, name, err) {
  if (value == null) return null;
  if (typeof value !== "string") {
    err(`«${name}» debe ser texto.`);
    return null;
  }
  return value.trim() ? value : null;
}
