import { el, isHttpUrl } from "../lib/dom.js";
import { formatDate, today } from "../lib/dates.js";
import { coverArt, titleSize } from "./cover.js";
import { daysBetween, pauseUntil, playedDays } from "./dates.js";
import { dayPicker } from "./day.js";
import { icon } from "./icons.js";
import { paintLight } from "./light.js";
import { fly } from "./motion.js";
import { onOutside } from "./outside.js";

const keyboard = () => document.documentElement.dataset.input === "keyboard";
const calm = () => keyboard() || matchMedia("(prefers-reduced-motion: reduce)").matches;

// Volver a jugar. Una partida abandonada se puede retomar, solo si es la última del juego, o empezar otra de cero.
// Si no se puede retomar, abre directamente en la fecha de inicio. `runs`: las partidas del juego, para saber
// cuál es la última y hasta cuándo llegó. Un juego de Quiero jugar ya tiene su partida: solo le falta la fecha. `onRetake(pausedDays)` y `onStart(date)` guardan y pueden fallar.
export function openAgain({ game, run = null, runs, from = null, over = false, onRetake, onStart, onClose = () => {} }) {
  const last = runs.reduce((a, b) => (b.run_number > a.run_number ? b : a));
  const until = runs.reduce((max, r) => (r.ended_at > max ? r.ended_at : max), "");
  const next = run?.status === "want_to_play" ? run.run_number : last.run_number + 1;
  const retakable = run?.status === "abandoned" && run.run_number === last.run_number;
  const paused = retakable ? pauseUntil(run, today()) : 0;

  const cover = el("div", { class: `again__cover${run?.status === "abandoned" ? " is-cold" : ""}` }, coverArt(game.cover_url, game.title, { sizes: "104px", eager: true }));
  const ask = el("p", { class: "again__ask", id: "again-ask", "aria-live": "polite" });
  const problem = el("p", { class: "again__problem", role: "alert" });

  const light = el("canvas", { class: "path__light", width: 1, height: 1, "aria-hidden": "true" });
  if (retakable && isHttpUrl(game.cover_url)) paintLight(light, game.cover_url, { size: [100, 120], alpha: 0.6, saturate: 1.6, brightness: 0.75 });
  const retake = retakable && el("button", { type: "button", class: "path is-lit", onclick: () => write("retake", () => onRetake(paused)) },
    light, icon("play", 22),
    el("span", { class: "path__day" }, `Día ${playedDays({ ...run, paused_days: paused })}`),
    el("span", { class: "path__name" }, "Retomar"),
    el("span", { class: "path__text" }, run.abandon_note?.trim()
      ? "Sigues la partida donde la dejaste. Sale de Abandonados y se borra el motivo."
      : "Sigues la partida donde la dejaste. Sale de Abandonados."));
  const fresh = retakable && el("button", { type: "button", class: "path", onclick: () => turn(true) },
    icon("replay", 22),
    el("span", { class: "path__day" }, "Día 1"),
    el("span", { class: "path__name" }, "Empezar de cero"),
    el("span", { class: "path__text" }, `Partida ${next}, desde el día que elijas. La ${run.run_number} se queda en Abandonados.`));
  const paths = retakable && el("div", { class: "again__paths" }, retake, fresh);

  const count = el("strong", { class: "path__day" });
  const since = el("p", { class: "path__text" });
  const day = dayPicker({ label: "Día en que empezaste", inline: true, onChange: tell });
  const submit = el("button", { type: "submit", class: "btn is-primary" }, icon("play", 18), "Empezar");
  const date = el("form", { class: "again__date" },
    el("div", { class: "again__when" }, next > 1 && el("p", { class: "latest" }, `Partida ${next}`), count, since),
    day.node,
    el("div", { class: "again__actions" }, submit,
      retakable ? el("button", { type: "button", class: "btn", onclick: () => turn(false) }, "Atrás") : el("button", { type: "button", class: "btn", onclick: () => close(null) }, "Cancelar")));

  const card = el("div", { class: "again__card" },
    el("header", { class: "again__head" }, el("h2", { class: "again__title", id: "again-title", "data-size": titleSize(game.title) }, game.title), ask),
    el("div", { class: "again__stage" }, paths, date),
    problem);
  const node = el("dialog", { class: `again${over ? " is-over" : ""}`, "aria-labelledby": "again-title", "aria-describedby": "again-ask" },
    el("div", { class: "again__body" }, cover, card));

  let busy = false;
  let closing = false;

  function tell(value) {
    const text = `Día ${daysBetween(value, today()) + 1}`;
    if (count.textContent && count.textContent !== text && !calm()) count.animate({ scale: [0.9, 1.05, 1] }, { duration: 260, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
    count.textContent = text;
    since.textContent = value === today() ? "Empiezas hoy" : `Desde el ${formatDate(value)}`;
  }

  // «Empezar de cero» crece hasta ocupar el modal y dentro aparece el calendario. Al volver se encoge en su sitio
  function turn(on, focus = true) {
    if (busy || closing) return;
    if (retakable) {
      const box = fresh.getBoundingClientRect();
      const all = date.getBoundingClientRect();
      // Un botón pulsado mide un poco menos: solo importa de dónde sale
      date.style.setProperty("--from", `inset(${[box.top - all.top, all.right - box.right, all.bottom - box.bottom, box.left - all.left].map((n) => `${Math.max(0, n)}px`).join(" ")} round 22px)`);
      date.getBoundingClientRect();
      paths.inert = on;
      date.inert = !on;
    }
    node.classList.toggle("is-dated", on);
    problem.textContent = "";
    ask.textContent = on ? "¿Desde qué día?" : "¿Cómo quieres volver?";
    if (!focus) return;
    if (on) day.focus();
    else fresh.focus({ preventScroll: true });
  }

  async function write(done, save) {
    if (busy || closing) return;
    busy = true;
    card.inert = true;
    problem.textContent = "";
    let result;
    try {
      result = await save();
    } catch (err) {
      busy = false;
      card.inert = false;
      problem.textContent = `No se pudo guardar. ${err.message}`;
      (done === "retake" ? retake : submit).focus({ preventScroll: true });
      return;
    }
    busy = false;
    close(done, result);
  }
  date.addEventListener("submit", (e) => { e.preventDefault(); write("start", () => onStart(day.value)); });

  function close(done, result) {
    if (closing || busy) return;
    closing = true;
    removeEventListener("hashchange", cancel);
    // Al cancelar, la portada vuelve a su sitio; si se empezó, la recoge quien abrió
    const flight = !done && from?.isConnected ? fly(cover, from, { back: true }) : null;
    node.classList.add("is-closing");
    node.classList.toggle("is-returning", Boolean(flight));
    const wait = flight ? flight.finished.catch(() => {}) : keyboard() ? Promise.resolve() : new Promise((resolve) => { setTimeout(resolve, 200); });
    const closed = wait.then(() => { node.close(); node.remove(); });
    onClose({ done, result, cover, closed });
  }
  const cancel = () => close(null);

  onOutside(node, ".again__card, .again__cover", cancel);
  node.addEventListener("cancel", (e) => { if (e.target === node) { e.preventDefault(); cancel(); } });
  node.addEventListener("close", cancel);
  addEventListener("hashchange", cancel); // «atrás» del navegador

  day.reset(today(), { min: until || null, max: today(), note: until ? `La anterior llegó hasta el ${formatDate(until)}` : "" });
  document.body.append(node);
  node.showModal();
  node.scrollTop = 0; // al abrir, el navegador se desplaza hasta el primer botón
  turn(!retakable, false);
  node.classList.add("is-ready");
  node.focus({ preventScroll: true });
  if (from) fly(cover, from);
}
