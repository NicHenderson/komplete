// Ejecutar con: node --test tests/api.test.mjs
// Qué se envía a Supabase, con un cliente falso: no hay red ni base de datos.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, copyFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../js/", import.meta.url));
const dir = await mkdtemp(join(tmpdir(), "gt-api-"));
await mkdir(join(dir, "api"));
await writeFile(join(dir, "package.json"), '{"type":"module"}');
for (const file of ["games.js", "views.js", "paging.js"]) await copyFile(join(root, "api", file), join(dir, "api", file));
await writeFile(join(dir, "api", "client.js"), `
export const calls = [];
export const found = {};
export const reply = { data: [{ id: "p1" }], error: null };
export function db() {
  return { from(table) {
    const call = { table, eq: {} };
    calls.push(call);
    const q = {
      update(fields) { call.update = fields; return q; },
      select(columns) { call.select = columns; return q; },
      eq(key, value) { call.eq[key] = value; return q; },
      order() { return q; },
      range() { return Promise.resolve(reply); },
      insert(fields) { call.insert = fields; return q; },
      delete() { call.delete = true; return q; },
      maybeSingle() { return Promise.resolve(call.table in found ? { data: found[call.table], error: null } : reply); },
      single() { return Promise.resolve(call.table === "games" && call.insert ? { data: { id: "g-nuevo" }, error: null } : reply); },
      then(ok, ko) { return Promise.resolve(reply).then(ok, ko); },
    };
    return q;
  } };
}`);
const games = await import(join(dir, "api", "games.js"));
const views = await import(join(dir, "api", "views.js"));
const { calls, reply, found } = await import(join(dir, "api", "client.js"));
await rm(dir, { recursive: true });

const NOTHING = { score_story: null, score_gameplay: null, score_graphics: null, review: null };
const last = () => calls.at(-1);

test("empezar y deshacer", async () => {
  await games.startPlaythrough("p1", "2026-12-24");
  assert.deepEqual(last().update, { status: "playing", started_at: "2026-12-24" });
  await games.undoStart("p1");
  assert.deepEqual(last().update, { status: "want_to_play", started_at: null });
  assert.deepEqual(last().eq, { id: "p1", status: "playing" });
});

test("corregir la fecha de inicio solo toca una partida en curso", async () => {
  await games.changeStart("p1", "2026-12-01");
  assert.deepEqual(last().update, { started_at: "2026-12-01" });
  assert.deepEqual(last().eq, { id: "p1", status: "playing" });
});

test("corregir la fecha de abandono solo toca una partida abandonada", async () => {
  await games.changeLeft("p1", "2026-12-01");
  assert.deepEqual(last().update, { ended_at: "2026-12-01" });
  assert.deepEqual(last().eq, { id: "p1", status: "abandoned" });
});

test("corregir el motivo, o dejarlo vacío", async () => {
  await games.changeReason("p1", "No era el momento");
  assert.deepEqual(last().update, { abandon_note: "No era el momento" });
  await games.changeReason("p1", "");
  assert.deepEqual(last().update, { abandon_note: null });
  assert.deepEqual(last().eq, { id: "p1", status: "abandoned" });
});

test("terminar sin evaluar no toca notas ni reseña", async () => {
  await games.finishPlaythrough("p1", "2026-12-24");
  assert.deepEqual(last().update, { status: "finished", ended_at: "2026-12-24" });
});

test("terminar con evaluación lo guarda todo en una escritura", async () => {
  const before = calls.length;
  await games.finishPlaythrough("p1", "2026-12-24", { scores: { story: 9, gameplay: 8.5, graphics: 10 }, review: "Bien" });
  assert.equal(calls.length, before + 1);
  assert.deepEqual(last().update, { status: "finished", ended_at: "2026-12-24", score_story: 9, score_gameplay: 8.5, score_graphics: 10, review: "Bien" });
  await games.finishPlaythrough("p1", "2026-12-24", { scores: null, review: null });
  assert.deepEqual(last().update, { status: "finished", ended_at: "2026-12-24", ...NOTHING });
});

test("guardar una evaluación", async () => {
  await games.saveEvaluation("p1", { endedAt: "2026-12-20", scores: null, review: "" });
  assert.deepEqual(last().update, { ended_at: "2026-12-20", ...NOTHING });
});

test("al corregir una partida también se guarda cuándo empezó", async () => {
  await games.saveEvaluation("p1", { startedAt: "2026-12-05", endedAt: "2026-12-20", scores: null, review: "" });
  assert.deepEqual(last().update, { started_at: "2026-12-05", ended_at: "2026-12-20", ...NOTHING });
});

test("deshacer un terminar o un abandonar limpia lo que la base no admite", async () => {
  await games.resumePlaythrough("p1");
  assert.deepEqual(last().update, { status: "playing", ended_at: null, abandon_note: null, ...NOTHING });
});

test("retomar solo se aplica a una partida abandonada", async () => {
  await games.retakePlaythrough("p1", 306);
  assert.deepEqual(last().update, { status: "playing", ended_at: null, abandon_note: null, paused_days: 306 });
  assert.deepEqual(last().eq, { id: "p1", status: "abandoned" });
});

test("deshacer un retomar la deja como estaba", async () => {
  await games.undoRetake("p1", { ended_at: "2026-02-20", abandon_note: "Sin tiempo", paused_days: 0, title: "no se envía" });
  assert.deepEqual(last().update, { status: "abandoned", ended_at: "2026-02-20", abandon_note: "Sin tiempo", paused_days: 0 });
  assert.deepEqual(last().eq, { id: "p1", status: "playing" });
});

test("los fallos de la base llegan con un mensaje claro", async (t) => {
  t.mock.method(console, "error", () => {});
  const ok = { ...reply };
  Object.assign(reply, { data: null, error: { code: "23505", message: "playthroughs_one_active_uk" } });
  await assert.rejects(games.retakePlaythrough("p1", 0), /ya tiene una partida/);
  Object.assign(reply, { data: [], error: null });
  await assert.rejects(games.retakePlaythrough("p1", 0), /No se encontró/);
  Object.assign(reply, ok);
});

test("las fechas de término traen el número de partida", async () => {
  await views.fetchFinishedDates();
  assert.match(last().select, /run_number/);
});

const ZELDA = { source: "igdb", igdb_id: 7, title: "Zelda", release_year: 2017, cover_url: null, genres: ["RPG"], platforms: [], developers: ["Nintendo"], time_to_beat_seconds: 60 };
const inserts = (from) => calls.slice(from).filter((c) => c.insert).map((c) => [c.table, c.insert]);

test("agregar un juego nuevo crea su ficha y su partida", async () => {
  found.games = null;
  const from = calls.length;
  await games.addGame(ZELDA, { status: "finished", startedAt: "2026-01-01", endedAt: "2026-02-01", scores: { story: 9, gameplay: 9, graphics: 9 }, review: "Bien" });
  const [game, run] = inserts(from);
  assert.equal(game[1].igdb_id, 7);
  assert.deepEqual(game[1].developers, ["Nintendo"]);
  assert.deepEqual(run, ["playthroughs", { game_id: "g-nuevo", status: "finished", started_at: "2026-01-01", ended_at: "2026-02-01", score_story: 9, score_gameplay: 9, score_graphics: 9, review: "Bien" }]);
});

test("agregar uno que ya está solo crea otra partida", async () => {
  found.games = { id: "g1" };
  const from = calls.length;
  await games.addGame(ZELDA, { status: "want_to_play" });
  const made = inserts(from);
  assert.equal(made.length, 1);
  assert.equal(made[0][1].game_id, "g1");
  assert.equal(made[0][1].started_at, null);
});

test("uno escrito a mano que ya está tampoco se duplica", async () => {
  const from = calls.length;
  await games.addGame({ source: "manual", title: "El torneo", game_id: "g-mano" }, { status: "want_to_play" });
  assert.deepEqual(inserts(from).map(([table, row]) => [table, row.game_id]), [["playthroughs", "g-mano"]]);
});

test("eliminar una partida renumera las siguientes, y deshacer lo revierte", async () => {
  const before = { ...reply };
  const runs = [1, 2, 3].map((n) => ({ id: `p${n}`, game_id: "g1", user_id: "u", run_number: n, status: "finished", final_score: 9, review: "x" }));
  Object.assign(reply, { data: runs, error: null });
  let from = calls.length;
  const gone = await games.removeRun({ id: "p1", game_id: "g1" });
  const writes = () => calls.slice(from).filter((c) => c.update || c.insert || c.delete).map((c) => c.delete ? ["borra", c.eq.id] : c.insert ? ["crea", c.insert.id, c.insert.run_number] : [c.eq.id, c.update.run_number]);
  assert.deepEqual(writes(), [["borra", "p1"], ["p2", 1], ["p3", 2]]);
  from = calls.length;
  await games.restoreRun(gone);
  assert.deepEqual(writes(), [["p3", 3], ["p2", 2], ["crea", "p1", 1]]);
  assert.ok(!("final_score" in calls.at(-1).insert) && !("user_id" in calls.at(-1).insert));
  Object.assign(reply, before);
});

test("eliminar un juego devuelve lo borrado para restaurarlo igual", async () => {
  const before = { ...reply };
  Object.assign(reply, { data: [{ id: "x1", user_id: "u", final_score: 8 }], error: null });
  const gone = await games.removeGame("g1");
  assert.equal(calls.at(-1).delete, true);
  const from = calls.length;
  await games.restoreGame(gone);
  assert.deepEqual(calls.slice(from).map((c) => [c.table, c.insert]), [["games", { id: "x1" }], ["playthroughs", [{ id: "x1" }]]]);
  Object.assign(reply, { data: [] });
  await assert.rejects(games.removeGame("otro"), /No se encontró/);
  Object.assign(reply, before);
});

test("Terminados cuenta partidas; las demás vistas, sus filas", async () => {
  const from = calls.length;
  await views.fetchCounts([{ id: "finished", source: "v_finished_games", counts: "finished" }, { id: "playing", source: "v_playing" }]);
  assert.deepEqual(calls.slice(from).map((c) => [c.table, c.eq]), [["v_playthrough_details", { status: "finished" }], ["v_playing", {}]]);
});

test("si la partida no se puede crear, no queda una ficha huérfana", async (t) => {
  t.mock.method(console, "error", () => {});
  found.games = null;
  const ok = { ...reply };
  Object.assign(reply, { data: null, error: { code: "23514", message: "check" } });
  const from = calls.length;
  await assert.rejects(games.addGame(ZELDA, { status: "playing", startedAt: "2026-01-01" }), /no son válidos/);
  assert.ok(calls.slice(from).some((c) => c.table === "games" && c.delete && c.eq.id === "g-nuevo"));
  Object.assign(reply, ok);
});
