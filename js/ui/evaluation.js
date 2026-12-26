import { el } from "../lib/dom.js";
import { formatDate, today } from "../lib/dates.js";
import { CATEGORIES, finalHundredths, formatHundredths, toTenths } from "../lib/score.js";
import { coverArt, titleSize } from "./cover.js";
import { addDays, playedDays } from "./dates.js";
import { dayPicker } from "./day.js";
import { icon } from "./icons.js";
import { fly } from "./motion.js";
import { onOutside } from "./outside.js";
import { ratingDial } from "./rating.js";
import { startLimits } from "./since.js";

// Borradores: lo que se escribió y no se guardó. Se quedan en este navegador, nunca en la base.
const DRAFT = "game-tracker.draft.";
export function keepDraft(id, draft) { try { localStorage.setItem(DRAFT + id, JSON.stringify(draft)); } catch { /* sin almacenamiento no hay borrador */ } }
const dropDraft = (id) => { try { localStorage.removeItem(DRAFT + id); } catch { /* nada que borrar */ } };
const readDraft = (id) => { try { return JSON.parse(localStorage.getItem(DRAFT + id)); } catch { return null; } };

export const finalText = (scores) => formatHundredths(finalHundredths(...CATEGORIES.map((c) => toTenths(scores[c.key]))));
export const isComplete = ({ scores, review }) => Boolean(scores && review);

// La carta de la partida, para rellenarla. Sirve para terminar un juego y para evaluar o corregir después.
// Con `runs`, todas las partidas del juego, también se puede corregir cuándo empezó.
// `save(data)` puede fallar: la carta sigue abierta con lo escrito. `onClose` recibe cómo quedó.
export function openEvaluation({ game, run, runs = null, from = null, over = !from, save, onClose = () => {} }) {
  const stored = {
    ...(runs && { startedAt: run.started_at }),
    endedAt: run.ended_at ?? today(),
    notes: CATEGORIES.map((c) => toTenths(run[c.column])),
    review: run.review ?? "",
  };

  const cover = el("div", { class: "evaluation__cover" }, coverArt(game.cover_url, game.title, { sizes: "(width >= 900px) 340px, 104px", eager: true }));
  const title = el("h2", { class: "evaluation__title", id: "evaluation-title", "data-size": titleSize(game.title) }, game.title);
  const took = el("p", { class: "evaluation__took" });
  const score = el("output", { class: "evaluation__score", "aria-live": "off" });
  const day = dayPicker({ label: "Terminado", year: false, onChange: changed });
  const start = runs && dayPicker({ label: "Empezado", year: false, onChange: changed });
  const dials = CATEGORIES.map((c, i) => ratingDial(c, { onChange: changed, onEnter: () => (dials[i + 1]?.input ?? review).focus() }));
  const review = el("textarea", { class: "field evaluation__review", "aria-label": "Reseña", placeholder: "¿Qué te dejó este juego?", oninput: changed });
  const recovered = el("p", { class: "evaluation__draft", hidden: true }, "Recuperé lo que no habías guardado.",
    el("button", { type: "button", onclick: discard }, "Descartar"));
  const problem = el("p", { class: "evaluation__problem", role: "alert" });
  const submit = el("button", { type: "submit", class: "btn is-primary" }, icon("check", 18), "Guardar");
  const dismiss = el("button", { type: "button", class: "btn evaluation__dismiss", onclick: () => cancel() }, "Cancelar");

  const card = el("form", { class: "evaluation__card", novalidate: true },
    el("header", { class: `evaluation__head${start ? " has-start" : ""}` }, start ? el("div", { class: "evaluation__dates" }, start.node, day.node) : day.node, score),
    el("div", { class: "rates" }, dials.map((d) => d.node)),
    recovered, review, problem,
    el("div", { class: "evaluation__actions" }, submit, dismiss));
  const node = el("dialog", { class: `evaluation${over ? " is-over" : ""}`, "aria-labelledby": "evaluation-title" },
    el("div", { class: "evaluation__body" },
      el("div", { class: "evaluation__info" }, cover,
        el("div", { class: "evaluation__text" }, run.run_number > 1 && el("p", { class: "latest" }, `Partida ${run.run_number}`), title, took)),
      card));

  const read = () => ({ ...(start && { startedAt: start.value }), endedAt: day.value, notes: dials.map((d) => d.value), review: review.value });
  // Cada fecha limita a la otra. Una que ya incumplía el límite de la partida anterior se respeta
  function bound(startedAt, endedAt) {
    if (start) {
      const limits = startLimits(run, runs, endedAt);
      start.reset(startedAt, { ...limits, min: limits.min && startedAt >= limits.min ? limits.min : null });
    }
    day.reset(endedAt, { min: start ? addDays(startedAt, run.paused_days ?? 0) : run.started_at, max: today(), note: start && `Empezaste el ${formatDate(startedAt)}` });
  }
  function fill({ startedAt = run.started_at, endedAt, notes, review: text }) {
    bound(startedAt, endedAt);
    dials.forEach((d, i) => d.set(notes[i] ?? null));
    review.value = text;
  }
  const same = (a, b) => a.startedAt === b.startedAt && a.endedAt === b.endedAt && a.review === b.review && a.notes.every((n, i) => n === b.notes[i]);

  let busy = false;
  let closing = false;
  let shown = null; // la nota final que se está viendo

  function sync() {
    const { notes } = read();
    const missing = notes.filter((n) => n === null).length;
    const final = missing ? null : formatHundredths(finalHundredths(...notes));
    score.textContent = final ?? ["", "Falta 1 nota", "Faltan 2 notas", "Sin nota"][missing];
    score.classList.toggle("is-final", Boolean(final));
    // Con la tercera nota aparece la final: es el momento de la pantalla
    if (final && shown === null && ready && !calm()) score.animate({ opacity: [0, 1], scale: [0.8, 1.06, 1] }, { duration: 380, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
    shown = final;
    // Las notas y la reseña son opcionales, pero la base guarda las tres notas o ninguna
    submit.setAttribute("aria-disabled", missing === 1 || missing === 2);
    if (run.started_at) {
      const days = playedDays(start ? { ...run, started_at: start.value } : run, day.value);
      took.textContent = days === 1 ? "La terminaste en un día" : `Te llevó ${days} días`;
    }
  }

  function changed() {
    if (!ready) return;
    problem.textContent = "";
    recovered.hidden = true;
    sync();
    const now = read();
    if (same(now, stored)) dropDraft(run.id);
    else keepDraft(run.id, now);
  }

  function discard() {
    dropDraft(run.id);
    draft = null;
    ready = false; // rellenar los campos no es un cambio del usuario
    fill(stored);
    ready = true;
    sync();
    recovered.hidden = true;
    review.focus({ preventScroll: true });
  }

  const data = () => {
    const now = read();
    return {
      ...(start && { startedAt: now.startedAt }),
      endedAt: now.endedAt,
      scores: now.notes.includes(null) ? null : Object.fromEntries(CATEGORIES.map((c, i) => [c.key, now.notes[i] / 10])),
      review: now.review.trim() || null,
    };
  };

  card.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (busy || closing) return;
    const holes = dials.filter((d) => d.value === null);
    if (submit.getAttribute("aria-disabled") === "true") {
      holes.forEach((d) => d.nudge());
      problem.textContent = "Pon las tres notas o ninguna. Para quitar una, borra su número.";
      return;
    }
    busy = true;
    card.inert = true;
    const values = data();
    const draft = read();
    try {
      await save(values);
    } catch (err) {
      busy = false;
      card.inert = false;
      problem.textContent = `No se pudo guardar. ${err.message}`;
      submit.focus({ preventScroll: true });
      return;
    }
    busy = false;
    dropDraft(run.id);
    close(true, { values, draft });
  });
  if (start) card.addEventListener("beforetoggle", (e) => {
    if (e.newState !== "open" || !e.target.matches(".popover--calendar")) return;
    ready = false; // cambiar los límites no es un cambio del usuario
    bound(start.value, day.value);
    ready = true;
  }, true);
  review.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); card.requestSubmit(); } });

  function close(saved, { values = data(), draft = read() } = {}) {
    if (closing || busy) return;
    closing = true;
    removeEventListener("hashchange", cancel);
    node.classList.add("is-closing");
    // Al cancelar, la portada vuelve al sitio del que salió
    const flight = !saved && from?.isConnected ? fly(cover, from, { back: true }) : null;
    node.classList.toggle("is-returning", Boolean(flight));
    const wait = flight ? flight.finished.catch(() => {}) : instant() ? Promise.resolve() : new Promise((resolve) => { setTimeout(resolve, 200); });
    const closed = wait.then(() => { node.close(); node.remove(); });
    onClose({ saved, values, draft, dirty: !same(draft, stored), cover, closed });
  }

  // Descarta lo hecho desde que se abrió. Un borrador que ya existía queda como estaba
  function cancel() {
    if (closing || busy) return;
    if (draft) keepDraft(run.id, draft);
    else dropDraft(run.id);
    close(false);
  }

  onOutside(node, ".evaluation__card, .evaluation__cover, .evaluation__text", cancel);
  node.addEventListener("cancel", (e) => { if (e.target === node) { e.preventDefault(); cancel(); } });
  node.addEventListener("close", cancel);
  addEventListener("hashchange", cancel); // «atrás» del navegador

  let ready = false;
  let draft = readDraft(run.id);
  // Un borrador sin fecha (al deshacer) toma la de ahora
  fill(draft ? { ...draft, endedAt: draft.endedAt ?? stored.endedAt } : stored);
  recovered.hidden = !draft;
  sync();
  ready = true;

  document.body.append(node);
  node.showModal();
  node.scrollTop = 0; // al abrir, el navegador se desplaza hasta el primer campo
  node.focus({ preventScroll: true });
  if (from) fly(cover, from);
}

const instant = () => document.documentElement.dataset.input === "keyboard";
const calm = () => instant() || matchMedia("(prefers-reduced-motion: reduce)").matches;
