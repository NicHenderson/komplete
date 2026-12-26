import { saveEvaluation } from "../api/games.js";
import { fetchLibrary, fetchRows } from "../api/views.js";
import { el } from "../lib/dom.js";
import { CATEGORIES, formatScore, toTenths } from "../lib/score.js";
import { coverArt } from "../ui/cover.js";
import { dateRange } from "../ui/dates.js";
import { dial } from "../ui/dial.js";
import { finalText, isComplete, keepDraft, openEvaluation } from "../ui/evaluation.js";
import { viewHead } from "../ui/head.js";
import { icon } from "../ui/icons.js";
import { enter, fade, reflow, toss } from "../ui/motion.js";
import { bump, navIcon } from "../ui/nav.js";
import { toast } from "../ui/toast.js";

const latestFirst = (a, b) => b.ended_at.localeCompare(a.ended_at) || a.title.localeCompare(b.title, "es") || b.run_number - a.run_number;
const changed = () => dispatchEvent(new Event("runschange"));

const evaluationOf = (row) => ({
  startedAt: row.started_at,
  endedAt: row.ended_at,
  scores: row.final_score == null ? null : Object.fromEntries(CATEGORIES.map((c) => [c.key, Number(row[c.column])])),
  review: row.review?.trim() || null,
});

let mounted = null;
// Algo cambió desde un modal, con esta lista debajo
export const refreshPending = () => mounted?.();

export async function pendingView(root, view) {
  mounted = null;
  const head = viewHead(view);
  const shelf = el("section", { class: "shelf", "aria-label": "Partidas por reseñar", "aria-busy": "true" }, skeleton());
  root.replaceChildren(head.node, shelf);

  let rows;
  try {
    rows = await fetchRows(view);
  } catch (err) {
    if (!shelf.isConnected) return;
    shelf.removeAttribute("aria-busy");
    shelf.replaceChildren(blank("No se pudo cargar lo que te falta", err.message,
      el("button", { type: "button", class: "btn", onclick: () => pendingView(root, view) }, "Reintentar")));
    return;
  }
  if (!shelf.isConnected) return; // se cambió de vista mientras cargaba

  shelf.removeAttribute("aria-busy");
  const cards = new Map(); // se reutilizan mientras no cambie lo que enseñan
  const list = el("ul", { class: "dues" });
  const none = blank("Estás al día", "Todos tus juegos terminados tienen nota y reseña. Si terminas uno y lo dejas para después, te espera aquí.",
    el("a", { class: "btn", href: "#/terminados" }, icon("trophy", 18), "Ir a Terminados"));

  function cardOf(row) {
    const key = JSON.stringify([row.playthrough_id, row.run_number, row.started_at, row.ended_at, row.final_score, row.review]);
    if (!cards.has(key)) cards.set(key, due(row, () => evaluate(row)));
    return cards.get(key);
  }

  function render(animate = false) {
    rows.sort(latestFirst);
    const update = () => list.replaceChildren(...rows.map((row) => cardOf(row).node));
    if (animate) reflow(list, update);
    else update();
    list.hidden = !rows.length;
    none.hidden = rows.length > 0;
    head.setTotal(rows.length);
  }

  async function evaluate(row) {
    // La fecha de inicio no puede ser anterior al final de la partida anterior
    const runs = row.run_number > 1 ? await fetchLibrary().catch(() => []) : [];
    if (!cardOf(row).node.isConnected || document.querySelector(".evaluation")) return;
    openEvaluation({
      game: row,
      run: { ...row, id: row.playthrough_id },
      runs: runs.filter((r) => r.game_id === row.game_id),
      from: cardOf(row).cover,
      save: (values) => saveEvaluation(row.playthrough_id, values),
      onClose: ({ saved, values, draft, cover, closed }) => {
        if (!saved) closed.then(() => cardOf(row).focus());
        else if (isComplete(values)) leave(row, values, draft, cover, closed);
        else update(row, values, closed);
      },
    });
  }

  // Todavía falta algo: la tarjeta se queda y se llena lo que ya tiene
  async function update(row, values, closed) {
    await closed;
    changed();
    const next = {
      ...row, started_at: values.startedAt, ended_at: values.endedAt, review: values.review,
      ...Object.fromEntries(CATEGORIES.map((c) => [c.column, values.scores?.[c.key] ?? null])),
      final_score: values.scores && Number(finalText(values.scores)),
    };
    rows = rows.map((r) => (r === row ? next : r));
    render();
    if (shelf.isConnected) cardOf(next).focus();
    toast(`Guardado. ${missing(next)}.`);
  }

  // Ya tiene las dos cosas: la portada salta a Terminados y las demás ocupan su hueco
  async function leave(row, values, draft, cover, closed) {
    const position = rows.indexOf(row);
    const flight = toss(cover, navIcon("finished"));
    await Promise.all([closed, fade(cardOf(row).node)]);
    rows = rows.filter((r) => r !== row);
    render(true);
    if (!rows.length) enter([none]);
    if (shelf.isConnected) (rows.length ? cardOf(rows[Math.min(position, rows.length - 1)]).focus() : none.querySelector("a").focus({ preventScroll: true }));
    await flight;
    changed();
    bump("finished");
    if (!shelf.isConnected) return;
    toast(`${row.title} ya tiene su reseña y un ${finalText(values.scores)}.`, {
      duration: 7000,
      action: {
        label: "Deshacer",
        run: async () => {
          try { await saveEvaluation(row.playthrough_id, evaluationOf(row)); } catch (err) { toast(`No se pudo deshacer. ${err.message}`); return; }
          keepDraft(row.playthrough_id, draft); // lo escrito queda para la próxima vez
          changed();
          rows.push(row);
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
    rows = fresh;
    render(!covered);
  };

  render();
  shelf.replaceChildren(list, none);
  enter(rows.length ? list.children : [none]);
}

function missing(row) {
  const rated = row.final_score != null;
  if (row.review?.trim()) return "Faltan las notas";
  return rated ? "Falta la reseña" : "Faltan las notas y la reseña";
}

// La carta de la partida a medio rellenar: los huecos son lo que falta. Toda la tarjeta abre la evaluación
function due(row, onOpen) {
  const rated = row.final_score != null;
  const review = row.review?.trim();
  const score = rated && formatScore(row.final_score);
  const long = row.title.length > 26 || row.title.split(/\s+/).some((w) => w.length > 12);
  const verb = !rated && !review ? "Evaluar" : rated ? "Escribir reseña" : "Poner notas";

  const cover = el("div", { class: `cover${score ? " has-score" : ""}`, style: `--score-chars: ${score ? score.length : 0}` },
    coverArt(row.cover_url, row.title, { sizes: "(width >= 900px) 190px, 34vw", eager: true }),
    score && el("span", { class: "notch notch--score" }, el("span", { class: "sr-only" }, "Nota "), score));
  const button = el("button", { type: "button", class: "btn", "aria-label": `${verb}: ${row.title}`, "aria-haspopup": "dialog" }, icon("pencil", 18), verb);

  const node = el("li", { class: "dues__item is-new" }, el("article", { class: "due", onclick: onOpen },
    cover,
    el("div", { class: "due__text" },
      row.run_number > 1 && el("p", { class: "latest" }, `Partida ${row.run_number}`),
      el("h2", { class: `due__title${long ? " is-long" : ""}` }, row.title),
      el("p", { class: "due__dates" }, dateRange(row)),
      el("p", { class: "due__missing" }, missing(row))),
    el("ul", { class: "dials" }, CATEGORIES.map((c) => dial(c, toTenths(row[c.column]), { weight: false }))),
    review
      ? el("p", { class: "due__review" }, review)
      : el("div", { class: "due__lines", "aria-hidden": "true" }, el("i"), el("i"), el("i")),
    button));
  // Los anillos se llenan al aparecer la tarjeta, no cada vez que la lista se recoloca
  setTimeout(() => node.classList.remove("is-new"), 900);
  return { node, cover, focus: () => button.focus({ preventScroll: true }) };
}

function skeleton() {
  return el("ul", { class: "dues", "aria-hidden": "true" }, Array.from({ length: 2 }, () =>
    el("li", { class: "dues__item" }, el("div", { class: "due ghost" }, el("div", { class: "cover" }, el("span", { class: "cover__art" })), el("div", { class: "due__text" }, el("i"), el("i"))))));
}

function blank(title, text, action) {
  return el("div", { class: "blank" }, el("strong", {}, title), el("p", {}, text), action);
}
