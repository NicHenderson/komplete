import { el } from "../lib/dom.js";
import { startPlaythrough, undoStart } from "../api/games.js";
import { fetchFinishedDates, fetchRows } from "../api/views.js";
import { openAdd } from "../ui/add.js";
import { openAgain } from "../ui/again.js";
import { coverArt } from "../ui/cover.js";
import { viewHead } from "../ui/head.js";
import { icon } from "../ui/icons.js";
import { enter, fade, reflow, toss } from "../ui/motion.js";
import { bump, navIcon } from "../ui/nav.js";
import { toast } from "../ui/toast.js";
import { VIEWS } from "../views.js";
import { rememberGames } from "./game.js";

const newestFirst = (a, b) => b.created_at.localeCompare(a.created_at) || a.title.localeCompare(b.title, "es");
const changed = () => dispatchEvent(new Event("runschange"));

let mounted = null;
// Se empezó desde la ficha con la lista debajo: al cerrarla ya está al día
export const refreshBacklog = () => mounted?.();

export async function backlogView(root, view) {
  mounted = null;
  const head = viewHead(view, { add: true });
  const shelf = el("section", { class: "shelf", "aria-label": "Juegos por empezar", "aria-busy": "true" }, skeleton());
  root.replaceChildren(head.node, shelf);

  let rows;
  try {
    rows = await fetchRows(view);
  } catch (err) {
    if (!shelf.isConnected) return;
    shelf.removeAttribute("aria-busy");
    shelf.replaceChildren(blank("No se pudo cargar tu lista", err.message,
      el("button", { type: "button", class: "btn", onclick: () => backlogView(root, view) }, "Reintentar")));
    return;
  }
  if (!shelf.isConnected) return; // se cambió de vista mientras cargaba

  shelf.removeAttribute("aria-busy");
  const cards = new Map(); // se reutilizan: las portadas no vuelven a cargar
  const list = el("ul", { class: "grid wishes" });
  const none = blank("¿Qué te gustaría jugar?", "Guarda aquí los juegos que tienes pendientes. Cuando empieces uno pasará a Jugando.",
    el("button", { type: "button", class: "btn is-primary", onclick: () => openAdd("backlog") }, icon("plus"), "Agregar juego"));

  function cardOf(row) {
    const key = `${row.playthrough_id}/${row.run_number}`; // al borrar una partida anterior, esta cambia de número
    if (!cards.has(key)) cards.set(key, wish(row, () => start(row)));
    return cards.get(key);
  }

  function render(animate = false) {
    rows.sort(newestFirst);
    rememberGames(rows);
    const update = () => list.replaceChildren(...rows.map((row) => cardOf(row).node));
    if (animate) reflow(list, update);
    else update();
    list.hidden = !rows.length;
    none.hidden = rows.length > 0;
    head.setTotal(rows.length);
  }

  async function start(row) {
    // Una rejugada no puede empezar antes de que acabara la anterior
    const earlier = row.run_number > 1 ? await earlierRuns(row).catch(() => []) : [];
    if (document.querySelector(".again")) return;
    openAgain({
      game: row,
      run: row,
      runs: [row, ...earlier],
      from: cardOf(row).cover,
      onStart: (date) => startPlaythrough(row.playthrough_id, date),
      onClose: ({ done, cover, closed }) => {
        if (done) leave(row, cover, closed);
        else closed.then(() => cardOf(row).focus());
      },
    });
  }

  // Ya está guardado: la portada viaja a Jugando y las demás ocupan su hueco
  async function leave(row, cover, closed) {
    const position = rows.indexOf(row);
    const flight = toss(cover, navIcon("playing"));
    await Promise.all([closed, fade(cardOf(row).node)]);
    rows = rows.filter((r) => r !== row);
    render(true);
    if (shelf.isConnected) (rows.length ? cardOf(rows[Math.min(position, rows.length - 1)]).focus() : none.querySelector("button").focus({ preventScroll: true }));
    await flight;
    changed();
    bump("playing");
    if (!shelf.isConnected) return;
    toast(`Empezaste ${row.title}.`, {
      duration: 7000,
      action: {
        label: "Deshacer",
        run: async () => {
          try { await undoStart(row.playthrough_id); } catch (err) { toast(`No se pudo deshacer. ${err.message}`); return; }
          rows.push(row);
          changed();
          render(true);
          if (shelf.isConnected) cardOf(row).focus();
        },
      },
    });
  }

  mounted = async () => {
    if (!shelf.isConnected) return;
    const fresh = await fetchRows(view).catch(() => null);
    if (!fresh || !shelf.isConnected) return;
    const covered = Boolean(document.querySelector("dialog[open]:not(.is-closing)"));
    const kept = new Set(fresh.map((r) => r.playthrough_id));
    if (!covered) await Promise.all(rows.filter((r) => !kept.has(r.playthrough_id)).map((r) => fade(cardOf(r).node)));
    rows = fresh.map((r) => rows.find((old) => old.playthrough_id === r.playthrough_id && old.run_number === r.run_number) ?? r);
    render(!covered);
  };

  render();
  shelf.replaceChildren(list, none);
  enter(list.children);
}

async function earlierRuns({ game_id }) {
  const abandoned = VIEWS.find((v) => v.id === "abandoned");
  const [dates, left] = await Promise.all([fetchFinishedDates(), fetchRows(abandoned)]);
  return [...dates, ...left].filter((r) => r.game_id === game_id);
}

function wish(row, onStart) {
  const hours = Math.round((row.time_to_beat_seconds ?? 0) / 3600);
  const cover = el("span", { class: `cover${hours ? " has-score" : ""}`, style: `--digits: ${String(hours).length}` },
    coverArt(row.cover_url, row.title, { sizes: "(width >= 900px) 260px, 45vw" }),
    hours > 0 && el("span", { class: "notch notch--day" }, el("span", { class: "sr-only" }, "Dura unas "), `${hours} h`));
  const made = [row.developers?.[0], row.release_year].filter(Boolean).join(", ");
  const button = el("button", { type: "button", class: "btn", "aria-label": `Empezar ${row.title}`, "aria-haspopup": "dialog", onclick: onStart }, icon("play", 18), "Empezar");
  const node = el("li", { class: "wish" },
    el("a", { class: "card", href: `#/juego/${row.game_id}`, "data-game": row.game_id },
      cover,
      row.run_number > 1 && el("span", { class: "latest" }, `Partida ${row.run_number}`),
      el("span", { class: "card__title" }, row.title),
      made && el("span", { class: "card__date" }, made)),
    button);
  return { node, cover, focus: () => button.focus({ preventScroll: true }) };
}

function skeleton() {
  return el("ul", { class: "grid wishes", "aria-hidden": "true" }, Array.from({ length: 8 }, () =>
    el("li", { class: "ghost" }, el("span", { class: "cover" }, el("span", { class: "cover__art" })), el("i"), el("i"))));
}

function blank(title, text, action) {
  return el("div", { class: "blank" }, el("strong", {}, title), el("p", {}, text), action);
}
