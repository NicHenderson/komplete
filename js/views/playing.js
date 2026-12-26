import { el, isHttpUrl } from "../lib/dom.js";
import { abandonPlaythrough, changeStart, finishPlaythrough, resumePlaythrough } from "../api/games.js";
import { fetchLibrary, fetchRows } from "../api/views.js";
import { coverArt } from "../ui/cover.js";
import { playedDays } from "../ui/dates.js";
import { finalText, isComplete, keepDraft, openEvaluation } from "../ui/evaluation.js";
import { viewHead } from "../ui/head.js";
import { icon } from "../ui/icons.js";
import { leaveSheet } from "../ui/leave.js";
import { paintLight } from "../ui/light.js";
import { enter, fade, reflow, tick, toss } from "../ui/motion.js";
import { bump, navIcon } from "../ui/nav.js";
import { dateButton, dateSheet } from "../ui/since.js";
import { toast } from "../ui/toast.js";
import { rememberGames } from "./game.js";

const newestFirst = (a, b) => b.started_at.localeCompare(a.started_at) || a.title.localeCompare(b.title, "es");

// Avisa de que cambiaron las partidas: contadores y listas guardadas dejan de valer
const changed = () => dispatchEvent(new Event("runschange"));

// Al borrar una partida anterior, esta cambia de número y su panel se rehace
const keyOf = (row) => `${row.playthrough_id}/${row.run_number}`;

let mounted = null;
// Se terminó o abandonó desde la ficha con la lista debajo: al cerrarla ya está al día
export const refreshPlaying = () => mounted?.();

export async function playingView(root, view) {
  mounted = null;
  const head = viewHead(view, { add: true });
  const shelf = el("section", { class: "shelf", "aria-label": "Partidas en curso", "aria-busy": "true" }, skeleton());
  root.replaceChildren(head.node, shelf);

  let rows;
  try {
    rows = (await fetchRows(view)).sort(newestFirst);
  } catch (err) {
    if (!shelf.isConnected) return;
    shelf.removeAttribute("aria-busy");
    shelf.replaceChildren(blank("No se pudieron cargar tus partidas", err.message,
      el("button", { type: "button", class: "btn", onclick: () => playingView(root, view) }, "Reintentar")));
    return;
  }
  if (!shelf.isConnected) return; // se cambió de vista mientras cargaba

  shelf.removeAttribute("aria-busy");
  rememberGames(rows);

  const kept = new Map(rows.map((r) => [keyOf(r), r]));
  const panels = new Map(); // se reutilizan: ni la portada ni su luz se vuelven a cargar
  const list = el("ul", { class: "sessions" });
  const none = blank("No estás jugando nada ahora", "Cuando empieces un juego aparecerá aquí, con los días que llevas en él.",
    el("a", { class: "btn is-primary", href: "#/quiero-jugar" }, icon("bookmark", 18), "Elegir de Quiero jugar"));
  const leaving = leaveSheet((row, endedAt, note) => move(row, "abandoned", () => abandonPlaythrough(row.playthrough_id, endedAt, note)));

  const since = dateSheet(restart);

  function panelOf(row) {
    if (!panels.has(keyOf(row))) {
      panels.set(keyOf(row), session(row, {
        onFinish: () => finish(row),
        onLeave: (button) => leaving.open(row, button),
        onSince: (button) => askStart(row, button),
      }));
    }
    return panels.get(keyOf(row)).node;
  }

  // Una rejugada no puede empezar antes de que acabara la anterior
  async function askStart(row, button) {
    const runs = row.run_number > 1 ? await fetchLibrary().catch(() => []) : [];
    if (button.isConnected) since.open(row, runs.filter((r) => r.game_id === row.game_id), button);
  }

  // Corrige la fecha de inicio. La lista va por fecha: el panel puede cambiar de sitio
  async function restart(row, date) {
    const before = row.started_at;
    const write = async (value) => {
      await changeStart(row.playthrough_id, value);
      row.started_at = value;
      changed();
      rows.sort(newestFirst);
      render();
    };
    try { await write(date); } catch (err) { toast(`No se pudo guardar. ${err.message}`); return; }
    if (!shelf.isConnected) return;
    panelOf(row).querySelector(".since").focus({ preventScroll: true });
    toast(`${row.title} va por el día ${playedDays(row)}.`, {
      duration: 7000,
      action: { label: "Deshacer", run: () => write(before).catch((err) => toast(`No se pudo deshacer. ${err.message}`)) },
    });
  }

  function render(animate = true) {
    for (const row of rows) { panelOf(row); panels.get(keyOf(row)).sync(); }
    const update = () => list.replaceChildren(...rows.map(panelOf));
    if (animate) reflow(list, update);
    else update();
    list.hidden = !rows.length;
    none.hidden = rows.length > 0;
    head.setTotal(rows.length);
  }

  // La partida solo se termina al guardar, con o sin evaluación. Cerrar la carta la deja en curso
  function finish(row) {
    const id = row.playthrough_id;
    openEvaluation({
      game: row,
      run: { ...row, id },
      from: panelOf(row).querySelector(".cover"),
      save: (values) => finishPlaythrough(id, values.endedAt, values),
      onClose: ({ saved, values, draft, dirty, cover, closed }) => {
        if (!saved) return;
        const complete = isComplete(values);
        move(row, "finished", async () => {}, { // la carta ya lo guardó
          cover,
          closed,
          pending: !complete,
          message: complete ? `${row.title}, terminado con ${finalText(values.scores)}.`
            : `${row.title} está en Terminados y en Por reseñar.`,
          // Deshacer borra la evaluación de la base: lo escrito queda para la próxima vez
          undone: () => { if (dirty) keepDraft(id, { ...draft, endedAt: null }); },
        });
      },
    });
  }

  // La partida sale de esta vista y su portada viaja a la que le toca
  async function move(row, to, write, { cover, closed, pending, message, undone } = {}) {
    const panel = panelOf(row);
    if (panel.inert) return;
    panel.inert = true;
    const position = rows.indexOf(row);
    const flight = toss(cover ?? panel.querySelector(".cover"), navIcon(to));
    const faded = Promise.all([fade(panel), closed]);
    const saved = write().then(() => null, (err) => err);
    await faded;

    const drop = () => { rows = rows.filter((r) => r !== row); render(); };
    const restore = () => {
      panel.inert = false;
      if (!rows.includes(row)) rows = [...rows, row].sort(newestFirst);
      render();
    };
    drop();
    if (shelf.isConnected) (list.children[Math.min(position, rows.length - 1)]?.querySelector("a") ?? none.querySelector("a")).focus({ preventScroll: true });

    const error = await saved;
    if (error) {
      restore();
      toast(`No se pudo guardar. ${error.message}`);
      return;
    }
    await flight;
    changed();
    bump(to);
    if (pending) bump("pending");
    if (!shelf.isConnected) return;
    toast(message ?? `${row.title} pasó a Abandonados.`, {
      duration: 7000,
      action: {
        label: "Deshacer",
        run: async () => {
          try { await resumePlaythrough(row.playthrough_id); } catch (err) { toast(`No se pudo deshacer. ${err.message}`); return; }
          undone?.();
          changed();
          restore();
          panel.querySelector("a").focus({ preventScroll: true });
        },
      },
    });
  }

  mounted = async () => {
    if (!shelf.isConnected) return;
    const fresh = await fetchRows(view).catch(() => null);
    if (!fresh || !shelf.isConnected) return;
    // Cada panel responde por su fila: si la partida vuelve, tiene que ser la misma
    const covered = Boolean(document.querySelector("dialog[open]:not(.is-closing)"));
    const stays = new Set(fresh.map(keyOf));
    if (!covered) await Promise.all(rows.filter((r) => !stays.has(keyOf(r))).map((r) => fade(panelOf(r))));
    rows = fresh.map((r) => Object.assign(kept.get(keyOf(r)) ?? {}, r)).sort(newestFirst);
    for (const r of rows) kept.set(keyOf(r), r);
    rememberGames(rows);
    render(!covered);
  };

  render(false);
  shelf.replaceChildren(list, none, leaving.node, since.node);
  enter(list.children);
}

const seen = new IntersectionObserver((entries) => {
  for (const e of entries) e.target.classList.toggle("is-seen", e.isIntersecting);
});

function session(row, { onFinish, onLeave, onSince }) {
  const since = dateButton((e) => onSince(e.currentTarget));
  const notch = el("span", { class: "notch notch--day" }, el("span", {}));
  const light = el("canvas", { class: "session__light", width: 1, height: 1, "aria-hidden": "true" });
  if (isHttpUrl(row.cover_url)) paintLight(light, row.cover_url, { size: [160, 90], alpha: 0.5, saturate: 1.7 });

  // Un título o una palabra muy largos bajan de tamaño, para no partirse ni estirar el panel
  const long = row.title.length > 32 || row.title.split(/\s+/).some((w) => w.length > 12);

  const cover = el("div", { class: "cover has-score" }, coverArt(row.cover_url, row.title, { sizes: "(width >= 900px) 330px, 40vw", eager: true }), notch);

  const item = el("li", { class: "sessions__item" }, el("article", { class: "session", "data-game": row.game_id },
    light,
    cover,
    el("div", { class: "session__text" },
      row.run_number > 1 && el("p", { class: "latest" }, `Partida ${row.run_number}`),
      el("h2", { class: `session__title${long ? " is-long" : ""}` }, el("a", { href: `#/juego/${row.game_id}` }, row.title)),
      since.node),
    el("div", { class: "session__actions" },
      el("button", { type: "button", class: "btn is-primary", "aria-label": `Terminar ${row.title}`, onclick: onFinish }, icon("trophy", 18), "Terminar"),
      el("button", { type: "button", class: "btn", "aria-label": `Abandonar ${row.title}`, "aria-haspopup": "dialog", onclick: (e) => onLeave(e.currentTarget) }, "Abandonar"))));
  seen.observe(item);

  let shown = 0;
  function sync() {
    const days = playedDays(row);
    since.show(row, row.title);
    cover.style.setProperty("--day-digits", String(days).length);
    tick(notch.firstChild, `Día ${days}`, days > shown);
    shown = days;
  }
  sync();
  return { node: item, sync };
}

function skeleton() {
  return el("ul", { class: "sessions", "aria-hidden": "true" }, Array.from({ length: 2 }, () =>
    el("li", { class: "sessions__item" }, el("div", { class: "session ghost" }, el("div", { class: "cover" }, el("span", { class: "cover__art" })), el("div", { class: "session__text" }, el("i"), el("i"))))));
}

function blank(title, text, action) {
  return el("div", { class: "blank" }, el("strong", {}, title), el("p", {}, text), action);
}
