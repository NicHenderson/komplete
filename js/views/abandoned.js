import { el } from "../lib/dom.js";
import { formatDate } from "../lib/dates.js";
import { changeLeft, changeReason, deletePlaythrough, replay, retakePlaythrough, undoRetake } from "../api/games.js";
import { fetchFinishedDates, fetchLibrary, fetchRows } from "../api/views.js";
import { openAgain } from "../ui/again.js";
import { coverArt } from "../ui/cover.js";
import { lasted } from "../ui/dates.js";
import { viewHead } from "../ui/head.js";
import { icon } from "../ui/icons.js";
import { enter, fade, reflow, tick, toss } from "../ui/motion.js";
import { bump, navIcon } from "../ui/nav.js";
import { reasonButton, reasonSheet } from "../ui/reason.js";
import { dateButton, dateSheet } from "../ui/since.js";
import { toast } from "../ui/toast.js";
import { VIEWS } from "../views.js";
import { rememberGames } from "./game.js";

const latestFirst = (a, b) => b.ended_at.localeCompare(a.ended_at) || a.title.localeCompare(b.title, "es") || b.run_number - a.run_number;
const changed = () => dispatchEvent(new Event("runschange"));
const viewOf = (id) => VIEWS.find((v) => v.id === id);

let mounted = null;
// Se volvió a jugar desde la ficha con la lista debajo: al cerrarla ya está al día
export const refreshAbandoned = () => mounted?.();

export async function abandonedView(root, view) {
  mounted = null;
  const head = viewHead(view);
  const shelf = el("section", { class: "shelf", "aria-label": "Partidas abandonadas", "aria-busy": "true" }, skeleton());
  root.replaceChildren(head.node, shelf);

  let data;
  try {
    data = await load(view);
  } catch (err) {
    if (!shelf.isConnected) return;
    shelf.removeAttribute("aria-busy");
    shelf.replaceChildren(blank("No se pudieron cargar tus partidas", err.message,
      el("button", { type: "button", class: "btn", onclick: () => abandonedView(root, view) }, "Reintentar")));
    return;
  }
  if (!shelf.isConnected) return; // se cambió de vista mientras cargaba

  shelf.removeAttribute("aria-busy");
  const panels = new Map(); // se reutilizan: las portadas no vuelven a cargar
  const list = el("ul", { class: "quits" });
  const none = blank("No has dejado ningún juego a medias", "Si abandonas una partida quedará aquí, con el motivo que anotes, por si algún día quieres volver a ella.",
    el("a", { class: "btn", href: "#/jugando" }, icon("gamepad", 18), "Ir a Jugando"));

  const runsOf = (id) => [...data.rows.filter((r) => r.game_id === id), ...(data.finished.get(id) ?? [])];

  function panelOf(row) {
    // Si se retomó y se volvió a dejar desde la ficha, es otro panel
    const key = keyOf(row);
    // El panel trabaja sobre su fila: con otra, aunque diga lo mismo, no vale
    if (panels.get(key)?.row !== row) panels.set(key, quit(row, { finished: (data.finished.get(row.game_id) ?? []).map((r) => r.ended_at), onAgain: () => again(row), onDate: (button) => askDate(row, button), onReason: (button) => reasons.open(row, row.title, button) }));
    return panels.get(key);
  }

  const calendar = dateSheet(redate);

  async function askDate(row, button) {
    const runs = await fetchLibrary().catch(() => []);
    if (button.isConnected) calendar.open(row, runs.filter((r) => r.game_id === row.game_id), button);
  }

  // Corrige un dato de la partida. La lista va por la fecha en que se dejó: el panel puede cambiar de sitio
  async function correct(row, field, save, value, { message, focus }) {
    const before = row[field];
    const write = async (next) => {
      await save(row.playthrough_id, next);
      const panel = panelOf(row);
      panels.delete(keyOf(row));
      row[field] = next;
      panels.set(keyOf(row), panel); // es el mismo panel, con otro dato
      changed();
      render(true);
    };
    try { await write(value); } catch (err) { toast(`No se pudo guardar. ${err.message}`); return; }
    if (!shelf.isConnected) return;
    panelOf(row).node.querySelector(focus).focus({ preventScroll: true });
    toast(message, {
      duration: 7000,
      action: { label: "Deshacer", run: () => write(before).catch((err) => toast(`No se pudo deshacer. ${err.message}`)) },
    });
  }
  function redate(row, date) { return correct(row, "ended_at", changeLeft, date, { message: `Abandonaste ${row.title} el ${formatDate(date)}.`, focus: ".since" }); }
  function rewrite(row, note) { return correct(row, "abandon_note", changeReason, note, { message: note ? "Motivo guardado." : "Motivo borrado.", focus: ".reason" }); }
  const reasons = reasonSheet(rewrite);

  function render(animate = false) {
    data.rows.sort(latestFirst);
    const repeated = (row) => data.rows.some((r) => r.game_id === row.game_id && r !== row);
    for (const row of data.rows) panelOf(row).sync({ active: data.active.get(row.game_id), repeated: repeated(row) });
    rememberGames(data.rows.map((row) => ({ ...row, repeated: repeated(row), active: data.active.get(row.game_id) })));
    const update = () => list.replaceChildren(...data.rows.map((row) => panelOf(row).node));
    if (animate) reflow(list, update);
    else update();
    list.hidden = !data.rows.length;
    none.hidden = data.rows.length > 0;
    head.setTotal(data.rows.length);
  }

  function again(row) {
    openAgain({
      game: row,
      run: row,
      runs: runsOf(row.game_id),
      from: panelOf(row).cover,
      onRetake: (paused) => retakePlaythrough(row.playthrough_id, paused),
      onStart: (date) => replay(row.game_id, date),
      onClose: ({ done, result, cover, closed }) => {
        if (done === "retake") {
          leave(row, cover, closed, `Retomaste ${row.title}.`, {
            number: row.run_number,
            apply: () => { data.rows = data.rows.filter((r) => r !== row); },
            undo: async () => { await undoRetake(row.playthrough_id, row); data.rows.push(row); },
          });
        } else if (done) {
          // La abandonada se queda aquí; la nueva aparece en Jugando
          leave(row, cover, closed, `Empezaste la Partida ${result.run_number} de ${row.title}.`, { number: result.run_number, undo: () => deletePlaythrough(result.id, row.game_id) });
        } else closed.then(() => panelOf(row).focus());
      },
    });
  }

  // Ya está guardado: la portada viaja a Jugando y la lista se pone al día
  async function leave(row, cover, closed, message, { number, apply, undo }) {
    const panel = panelOf(row);
    const position = data.rows.indexOf(row);
    const flight = toss(cover, navIcon("playing"));
    await Promise.all([closed, apply && fade(panel.node)]);
    apply?.();
    data.active.set(row.game_id, { view: "playing", run_number: number });
    render(true);
    if (shelf.isConnected) {
      if (apply) (list.children[Math.min(position, data.rows.length - 1)] ?? none).querySelector("a").focus({ preventScroll: true });
      else panel.focus();
    }
    await flight;
    changed();
    bump("playing");
    if (!shelf.isConnected) return;
    toast(message, {
      duration: 7000,
      action: {
        label: "Deshacer",
        run: async () => {
          try { await undo(); } catch (err) { toast(`No se pudo deshacer. ${err.message}`); return; }
          data.active.delete(row.game_id);
          changed();
          render(true);
          if (shelf.isConnected) panelOf(row).focus();
        },
      },
    });
  }

  mounted = async () => {
    if (!shelf.isConnected) return;
    const fresh = await load(view).catch(() => null);
    if (!fresh || !shelf.isConnected) return;
    // Con la lista a la vista, lo que se fue se apaga y los demás ocupan su hueco
    const covered = Boolean(document.querySelector("dialog[open]:not(.is-closing)"));
    const gone = data.rows.filter((r) => !fresh.rows.some((f) => f.playthrough_id === r.playthrough_id)).map((r) => panelOf(r).node);
    if (!covered) await Promise.all(gone.map(fade));
    const kept = new Map(data.rows.map((r) => [keyOf(r), r]));
    data = { ...fresh, rows: fresh.rows.map((r) => Object.assign(kept.get(keyOf(r)) ?? {}, r)) };
    render(!covered);
  };

  render();
  shelf.replaceChildren(list, none, calendar.node, reasons.node);
  enter(list.children);
}

async function load(view) {
  const [rows, dates, active] = await Promise.all([fetchRows(view), fetchFinishedDates(), activeGames()]);
  const finished = new Map();
  for (const run of dates) finished.set(run.game_id, [...(finished.get(run.game_id) ?? []), run]);
  return { rows, finished, active };
}

// Qué juegos ya tienen una partida activa: solo puede haber una, así que ahí no se ofrece otra
async function activeGames() {
  const [playing, backlog] = await Promise.all([fetchRows(viewOf("playing")), fetchRows(viewOf("backlog"))]);
  return new Map([...backlog.map((r) => [r.game_id, { view: "backlog", run_number: r.run_number }]), ...playing.map((r) => [r.game_id, { view: "playing", run_number: r.run_number }])]);
}

const keyOf = (row) => [row.playthrough_id, row.run_number, row.ended_at, row.abandon_note].join();

function quit(row, { finished, onAgain, onDate, onReason }) {
  const length = el("span", {});
  const since = dateButton((e) => onDate(e.currentTarget));
  const reason = reasonButton((e) => onReason(e.currentTarget));
  const past = el("p", { class: "quit__history" });
  const cover = el("div", { class: "cover has-score" },
    coverArt(row.cover_url, row.title, { sizes: "(width >= 900px) 190px, 34vw", eager: true }),
    el("span", { class: "notch notch--day" }, el("span", { class: "sr-only" }, "Duró "), length));
  const mark = el("p", { class: "latest" }, `Partida ${row.run_number}`);
  const action = el("div", { class: "quit__action" });
  const long = row.title.length > 26 || row.title.split(/\s+/).some((w) => w.length > 12);

  const node = el("li", { class: "quits__item" }, el("article", { class: "quit", "data-game": row.game_id, "data-run": row.run_number },
    cover,
    el("div", { class: "quit__text" },
      mark,
      el("h2", { class: `quit__title${long ? " is-long" : ""}` },
        el("a", { href: `#/juego/${row.game_id}/${row.run_number}` }, row.title)),
      since.node,
      past),
    reason.node,
    action));

  let shown;
  let counted = 0;
  return {
    row, node, cover,
    focus: () => (action.querySelector("button") ?? node.querySelector("a")).focus({ preventScroll: true }),
    sync({ active: where, repeated }) {
      const [days, unit] = lasted(row);
      cover.style.setProperty("--day-digits", days === 1 ? 0 : String(days).length);
      tick(length, `${days} ${unit}`, days > counted);
      counted = days;
      since.show(row, row.title);
      reason.show(row, row.title);
      past.hidden = !finished.length;
      past.textContent = finished.length ? history(row, finished) : "";
      mark.hidden = !(repeated || where || row.run_number > 1);
      // La activa es otra partida del mismo juego: se dice cuál, o parecería que esta sigue en curso
      const text = where ? `Partida ${where.run_number} en ${viewOf(where.view).label}` : "Volver a jugar";
      if (text === shown) return;
      shown = text;
      action.replaceChildren(where
        ? el("p", { class: `elsewhere is-${where.view}` }, text)
        : el("button", { type: "button", class: "btn", "aria-label": `Volver a jugar ${row.title}`, "aria-haspopup": "dialog", onclick: onAgain }, icon("replay", 18), text));
    },
  };
}

// Abandonar una rejugada no borra que el juego ya estaba terminado
function history(row, finished) {
  if (finished.some((date) => date >= row.ended_at)) return "Más adelante sí lo terminaste.";
  return finished.length === 1 ? "Ya lo habías terminado una vez." : `Ya lo habías terminado ${finished.length} veces.`;
}

function skeleton() {
  return el("ul", { class: "quits", "aria-hidden": "true" }, Array.from({ length: 4 }, () =>
    el("li", { class: "quits__item" }, el("div", { class: "quit ghost" }, el("div", { class: "cover" }, el("span", { class: "cover__art" })), el("div", { class: "quit__text" }, el("i"), el("i"))))));
}

function blank(title, text, action) {
  return el("div", { class: "blank" }, el("strong", {}, title), el("p", {}, text), action);
}
