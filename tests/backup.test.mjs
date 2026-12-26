// Ejecutar con: node --test tests/backup.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildBackup, validateBackup, planImport, normalizeTitle } from "../js/lib/backup.js";

const games = [
  { id: "g1", igdb_id: 1942, title: "The Witcher 3", release_year: 2015, cover_url: "https://images.igdb.com/x.jpg", genres: ["RPG"], platforms: ["PC"], source: "igdb", created_at: "2024-01-01T00:00:00Z" },
  { id: "g2", igdb_id: null, title: "Juego Casero", release_year: null, cover_url: null, genres: [], platforms: [], source: "manual", created_at: "2024-01-02T00:00:00Z" },
];
const runs = [
  { game_id: "g1", run_number: 2, status: "abandoned", started_at: "2025-01-01", ended_at: "2025-02-01", abandon_note: "Largo", score_story: null, score_gameplay: null, score_graphics: null, final_score: null, review: null, created_at: "2025-01-01T00:00:00Z" },
  { game_id: "g1", run_number: 1, status: "finished", started_at: "2024-01-01", ended_at: "2024-03-01", abandon_note: null, score_story: 9, score_gameplay: 8.5, score_graphics: 10, final_score: 8.98, review: "Obra maestra", created_at: "2024-01-01T00:00:00Z" },
  { game_id: "g2", run_number: 1, status: "want_to_play", started_at: null, ended_at: null, abandon_note: null, score_story: null, score_gameplay: null, score_graphics: null, final_score: null, review: null, created_at: "2024-01-02T00:00:00Z" },
];

let seq = 0;
const fakeId = () => `new-${++seq}`;
const roundTrip = () => JSON.parse(JSON.stringify(buildBackup(games, runs, new Date("2026-12-16T00:00:00Z"))));

test("exportar e importar en una cuenta vacía conserva todo", () => {
  const backup = roundTrip();
  assert.equal(backup.schema_version, 1);
  assert.deepEqual(backup.counts, { games: 2, playthroughs: 3 });
  // partidas ordenadas por run_number
  const witcher = backup.games.find((g) => g.title === "The Witcher 3");
  assert.deepEqual(witcher.playthroughs.map((r) => r.run_number), [1, 2]);

  const { errors, games: valid } = validateBackup(backup);
  assert.deepEqual(errors, []);
  const plan = planImport(valid, [], [], fakeId);
  assert.equal(plan.newGames.length, 2);
  assert.equal(plan.newRuns.length, 3);
  assert.equal(plan.skippedRuns, 0);
  // final_score no se envía: es una columna generada
  assert.ok(plan.newRuns.every((r) => !("final_score" in r)));
  const first = plan.newRuns.find((r) => r.run_number === 1 && r.status === "finished");
  assert.deepEqual([first.score_story, first.score_gameplay, first.score_graphics], [9, 8.5, 10]);
});

test("reimportar el mismo respaldo no duplica nada", () => {
  const { games: valid } = validateBackup(roundTrip());
  const plan = planImport(valid, games, runs, fakeId);
  assert.equal(plan.newGames.length, 0);
  assert.equal(plan.newRuns.length, 0);
  assert.equal(plan.matchedGames, 2);
  assert.equal(plan.skippedRuns, 3);
});

test("solo agrega las partidas nuevas de un juego existente", () => {
  const { games: valid } = validateBackup(roundTrip());
  // en la cuenta solo existe la Partida 1 de The Witcher 3
  const plan = planImport(valid, [games[0]], [runs[1]], fakeId);
  const witcherRuns = plan.newRuns.filter((r) => r.game_id === "g1");
  assert.deepEqual(witcherRuns.map((r) => r.run_number), [2]);
  assert.equal(plan.newGames.length, 1); // el juego manual es nuevo
});

test("los juegos manuales se reconocen por título sin mayúsculas ni tildes", () => {
  assert.equal(normalizeTitle("  Juégo   CASERO "), "juego casero");
  const { games: valid } = validateBackup(roundTrip());
  const existing = [{ id: "x", igdb_id: null, title: "juego casero", source: "manual" }];
  const plan = planImport(valid, existing, [{ game_id: "x", run_number: 1, status: "want_to_play" }], fakeId);
  assert.equal(plan.newGames.filter((g) => g.source === "manual").length, 0);
});

test("una partida activa se omite si el juego ya tiene otra activa", () => {
  const { games: valid } = validateBackup(roundTrip());
  const existing = [{ id: "x", igdb_id: null, title: "Juego Casero", source: "manual" }];
  const plan = planImport(valid, existing, [{ game_id: "x", run_number: 5, status: "playing" }], fakeId);
  assert.equal(plan.warnings.length, 1);
  assert.equal(plan.newRuns.filter((r) => r.game_id === "x").length, 0);
});

test("rechaza archivos que no son respaldos o con otra versión", () => {
  assert.match(validateBackup({ foo: 1 }).errors[0], /no es un respaldo/);
  assert.match(validateBackup({ app: "game-tracker", schema_version: 99, games: [] }).errors[0], /no soportada/);
  assert.match(validateBackup(null).errors[0], /no es un respaldo/);
});

test("detecta datos que la base rechazaría", () => {
  const backup = roundTrip();
  const witcher = backup.games.find((g) => g.title === "The Witcher 3");
  witcher.playthroughs[0].score_graphics = null;           // notas incompletas
  witcher.playthroughs[1].ended_at = "2024-12-31";          // término antes del inicio
  backup.games[0].playthroughs[0].review = "x";             // reseña en partida no terminada (juego manual, want_to_play)
  backup.games.push({ ...witcher, title: "Copia" });        // igdb_id repetido
  const { errors, games: valid } = validateBackup(backup);
  assert.equal(valid.length, 0);
  const all = errors.join("\n");
  assert.match(all, /todas o ninguna/);
  assert.match(all, /anterior a la de inicio/);
  assert.match(all, /solo una partida terminada lleva reseña/);
  assert.match(all, /repetido en el archivo/);
});

test("valida rangos de nota, fechas reales y estados", () => {
  const backup = roundTrip();
  const witcher = backup.games.find((g) => g.title === "The Witcher 3");
  witcher.playthroughs[0].score_story = 10.5;
  witcher.playthroughs[0].score_gameplay = 8.55;
  witcher.playthroughs[0].started_at = "2024-02-30";
  witcher.playthroughs[1].status = "pausado";
  const all = validateBackup(backup).errors.join("\n");
  assert.match(all, /score_story debe estar entre 0.1 y 10/);
  assert.match(all, /score_gameplay debe estar entre 0.1 y 10/);
  assert.match(all, /no es una fecha real/);
  assert.match(all, /estado desconocido/);
});

test("los datos extra de IGDB viajan en el respaldo y son opcionales", () => {
  const withDetails = [{ ...games[0], summary: "Un RPG enorme.", developers: ["CD Projekt RED"], trailer_youtube_id: "c0i88t0Kacs", time_to_beat_seconds: 186000 }, games[1]];
  const backup = JSON.parse(JSON.stringify(buildBackup(withDetails, runs, new Date("2026-12-16T00:00:00Z"))));
  const { errors, games: valid } = validateBackup(backup);
  assert.deepEqual(errors, []);
  const witcher = valid.find((g) => g.title === "The Witcher 3");
  assert.equal(witcher.summary, "Un RPG enorme.");
  assert.deepEqual(witcher.developers, ["CD Projekt RED"]);
  assert.equal(witcher.trailer_youtube_id, "c0i88t0Kacs");
  assert.equal(witcher.time_to_beat_seconds, 186000);

  // Un respaldo anterior (sin estos campos) sigue siendo válido
  const old = roundTrip();
  for (const g of old.games) {
    delete g.summary; delete g.developers; delete g.trailer_youtube_id; delete g.time_to_beat_seconds;
  }
  const legacy = validateBackup(old);
  assert.deepEqual(legacy.errors, []);
  assert.equal(legacy.games[0].summary, null);
  assert.deepEqual(legacy.games[0].developers, []);
});

test("rechaza un tráiler o una duración inválidos", () => {
  const backup = roundTrip();
  backup.games[1].trailer_youtube_id = "javascript:alert(1)";
  backup.games[1].time_to_beat_seconds = -5;
  const { errors } = validateBackup(backup);
  assert.ok(errors.some((e) => e.includes("trailer_youtube_id")));
  assert.ok(errors.some((e) => e.includes("time_to_beat_seconds")));
});

test("la pausa de una partida retomada viaja en el respaldo y es opcional", () => {
  const paused = runs.map((r) => (r.status === "abandoned" ? { ...r, paused_days: 306 } : r));
  const backup = JSON.parse(JSON.stringify(buildBackup(games, paused)));
  const { errors, games: valid } = validateBackup(backup);
  assert.deepEqual(errors, []);
  const plan = planImport(valid, [], [], fakeId);
  assert.equal(plan.newRuns.find((r) => r.status === "abandoned").paused_days, 306);
  // Sin pausa no se envía: la base pone su 0
  assert.ok(plan.newRuns.filter((r) => r.status !== "abandoned").every((r) => !("paused_days" in r)));

  // Un respaldo anterior no trae el campo
  for (const g of backup.games) for (const r of g.playthroughs) delete r.paused_days;
  assert.deepEqual(validateBackup(backup).errors, []);
});

test("rechaza una pausa inválida", () => {
  for (const value of [-1, 1.5, "3"]) {
    const backup = roundTrip();
    backup.games[0].playthroughs[0].paused_days = value;
    assert.match(validateBackup(backup).errors.join(), /paused_days/);
  }
});
