import { el, isHttpUrl } from "../lib/dom.js";
import { CATEGORIES, formatScore, toTenths } from "../lib/score.js";
import { dateRange, lasted } from "./dates.js";
import { dial } from "./dial.js";
import { icon } from "./icons.js";
import { paintLight } from "./light.js";

// Cuántas cartas se asoman detrás de la del frente. Las demás esperan ocultas en el fondo del mazo,
// así que la baraja ocupa lo mismo con 3 partidas que con 30.
const PEEK = 3;

// La baraja de partidas. `runs` va de la más nueva a la más antigua y da la vuelta al llegar al final.
export function createDeck({ runs, cover, start = 0, onEvaluate }) {
  const total = runs.length;
  let front = start;

  const cards = runs.map((run, i) => runCard(run, runs[0].run_number, { cover, latest: total > 1 && i === 0, select: () => go(i, true), onEvaluate }));
  const deck = el("div", { class: `deck${total > 1 ? " is-swipeable" : ""}`, role: "group", "aria-label": "Partidas" }, cards.map((c) => c.node));
  const counter = createCounter(runs[0].run_number, total);

  const at = (index) => (index + total) % total;

  function place() {
    cards.forEach(({ node, body, hit }, i) => {
      const slot = at(i - front);
      node.dataset.slot = slot <= PEEK ? slot : "rest";
      body.inert = slot !== 0;
      hit.hidden = slot === 0;
    });
    counter.show(runs[front].run_number);
    counter.announce(runs[front].run_number);
  }

  function go(index, focus = false) {
    lesson?.stop();
    front = at(index);
    place();
    if (focus) cards[front].node.focus({ preventScroll: true });
  }

  const current = () => cards[front].node;
  // Hacia la derecha vuelve la partida anterior: espera justo debajo de la carta que se aparta
  const lean = (step) => cards.forEach(({ node }, i) => {
    node.classList.toggle("is-under", step === -1 && i === at(front - 1));
    node.classList.toggle("is-next", step === 1 && i === at(front + 1));
  });
  const lesson = total > 1 ? createLesson(deck, { current, lean }) : null;

  if (total > 1) {
    swipe(deck, {
      current,
      lean,
      preview: (step) => counter.show(runs[at(front + step)].run_number),
      step: (step) => go(front + step),
      learned: () => lesson.learned(),
    });
  }
  place();
  return { deck, counter: counter.node, get run() { return runs[front]; }, get card() { return cards[front].node; }, get next() { return total > 1 ? runs[at(front + 1)] : null; }, step: (n) => total > 1 && go(front + n), teach: () => lesson?.start(), rest: () => lesson?.stop() };
}

const LEARNED = "game-tracker.deck-swiped";
const REACH = 84; // se queda corto a propósito: enseña el gesto sin llegar a pasar de carta

// El gesto, mostrado: un dedo se apoya en la carta, la aparta y la suelta. Se repite al abrir cada ficha
// hasta la primera vez que se desliza una carta de verdad.
function createLesson(deck, { current, lean }) {
  let timer = 0;
  let playing = null;

  function known() {
    try { return localStorage.getItem(LEARNED) !== null; } catch { return false; }
  }

  function play() {
    if (!deck.isConnected || document.documentElement.dataset.input === "keyboard") return;
    const card = current();
    const finger = el("span", { class: "run__finger", "aria-hidden": "true" });
    card.append(finger);
    lean(1);
    const options = { duration: 1900, easing: "linear" };
    const out = "cubic-bezier(0.77, 0, 0.175, 1)";
    const back = "cubic-bezier(0.23, 1, 0.32, 1)";
    const away = { translate: `${-REACH}px 0`, rotate: `${-REACH * 0.025}deg` };
    const home = { translate: "0 0", rotate: "0deg" };
    const move = card.animate([{ ...home, offset: 0 }, { ...home, offset: 0.18, easing: out }, { ...away, offset: 0.55 }, { ...away, offset: 0.7, easing: back }, { ...home, offset: 1 }], options);
    finger.animate([
      { opacity: 0, scale: 1.5, offset: 0, easing: back }, { opacity: 1, scale: 1, offset: 0.15 },
      { opacity: 1, scale: 1, offset: 0.66, easing: back }, { opacity: 0, scale: 1.4, offset: 0.78 }, { opacity: 0, scale: 1.4, offset: 1 },
    ], options);
    playing = { card, finger, move };
    move.onfinish = () => clear();
  }

  function clear() {
    playing?.finger.remove();
    playing = null;
    lean(0);
  }

  // Si se toca a mitad de la muestra, la carta vuelve desde donde está
  function stop() {
    clearTimeout(timer);
    if (!playing) return;
    const { card, move } = playing;
    const { translate, rotate } = getComputedStyle(card);
    move.cancel();
    clear();
    card.classList.add("is-dragged");
    Object.assign(card.style, { translate, rotate });
    card.getBoundingClientRect();
    card.classList.remove("is-dragged");
    card.style.translate = card.style.rotate = "";
  }
  deck.addEventListener("pointerdown", stop, true);

  return {
    start() {
      if (known() || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      timer = setTimeout(play, 1000); // primero termina de abrirse la baraja
    },
    stop,
    learned() { try { localStorage.setItem(LEARNED, "1"); } catch { /* sin almacenamiento, se vuelve a enseñar */ } },
  };
}

// «Partida 10/10», encima de la baraja. Cambia ya durante el arrastre, en cuanto soltar pasaría de carta.
function createCounter(newest, total) {
  const number = el("span", { class: "counter__now" });
  const spoken = el("span", { class: "sr-only", "aria-live": "polite" });
  const verb = matchMedia("(hover: hover) and (pointer: fine)").matches ? "Arrastra" : "Desliza";
  const node = el("div", { class: "counter" },
    el("h2", {}, el("span", { "aria-hidden": "true" }, "Partida ", number, total > 1 && el("span", { class: "counter__all" }, `/${newest}`)), spoken),
    total > 1 && el("p", { class: "counter__hint" }, icon("sideways", 18), `${verb} la carta`));
  let shown = null;

  return {
    node,
    show(value) {
      if (value === shown) return;
      const from = value < shown ? "45%" : "-45%";
      const first = shown === null;
      shown = value;
      number.textContent = value;
      if (first || document.documentElement.dataset.input === "keyboard" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      number.animate([{ translate: `0 ${from}`, opacity: 0 }, { translate: "0 0", opacity: 1 }], { duration: 200, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
    },
    announce(value) { spoken.textContent = total > 1 ? `Partida ${value} de ${newest}${value === newest ? ", la última" : ""}` : `Partida ${value}`; },
  };
}

function runCard(run, newest, { cover, latest, select, onEvaluate }) {
  const rated = run.final_score != null;
  const finished = run.status === "finished";
  const review = (finished ? run.review : run.abandon_note)?.trim();
  const name = `Partida ${run.run_number}`;

  const left = run.status === "abandoned";
  const body = el("div", { class: "run__body" },
    left && coldLight(cover),
    el("header", { class: "run__head" },
      el("div", { class: "run__when" },
        latest && el("p", { class: "latest" }, "Última partida"),
        el("h3", {}, dateRange(run))),
      rated
        ? el("p", { class: "run__score" }, el("span", { class: "sr-only" }, "Nota final "), formatScore(run.final_score))
        : el("p", { class: "run__state" }, STATE[run.status])),
    left && howLong(run),
    finished && el("ul", { class: "dials" }, CATEGORIES.map((c) => dial(c, toTenths(run[c.column])))),
    el("div", { class: "run__review", tabindex: review ? 0 : null },
      el("p", { class: !review ? "is-empty" : review.length > 160 ? "is-long" : "" }, review || EMPTY[run.status])),
    finished && el("button", { type: "button", class: `btn${rated && review ? " run__edit" : " is-primary"}`, onclick: () => onEvaluate(run) },
      icon("pencil", 18), rated && review ? "Editar partida" : "Evaluar"));

  // Detrás, la carta solo lleva escrito qué partida es
  const tag = el("span", { class: "run__tag", "aria-hidden": "true" }, 
    el("span", { class: "run__number" }, el("span", {}, "Partida "), run.run_number),
    latest && el("span", { class: "latest" }, "Última"));
  const hit = el("button", { type: "button", class: "run__hit", "aria-label": `Ver la partida ${run.run_number}${latest ? ", la última" : ""}`, onclick: select });
  const node = el("article", { class: `run is-${run.status}`, tabindex: -1, "aria-label": `${name} de ${newest}` }, body, tag, hit);
  return { node, body, hit };
}

// Una partida abandonada no tiene notas: lo que se lee es cuánto duró y por qué
function howLong(run) {
  const [days, unit] = lasted(run);
  return el("p", { class: "run__lasted", style: `--digits: ${String(days).length}` }, String(days), el("span", {}, ` ${unit}`));
}

// La luz del juego, apagada
function coldLight(url) {
  const light = el("canvas", { class: "run__light", width: 1, height: 1, "aria-hidden": "true" });
  if (isHttpUrl(url)) paintLight(light, url, { size: [90, 130], alpha: 0.32, saturate: 0.1, brightness: 0.9 });
  return light;
}

const STATE = { finished: "Sin nota", abandoned: "Abandonada", playing: "En curso", want_to_play: "Por empezar" };
const EMPTY = {
  finished: "Todavía no escribiste la reseña de esta partida.",
  abandoned: "No anotaste por qué la dejaste.",
  playing: "La nota y la reseña llegan cuando la termines.",
  want_to_play: "Está en tu lista. Empieza cuando quieras.",
};

const COMMIT = 90; // px desde los que soltar pasa de carta

// Deslizar, igual con dedo que con ratón: hacia la izquierda pasa a la partida siguiente del mazo y hacia
// la derecha vuelve. Solo se agarra la carta del frente; las de atrás se tocan.
// El desplazamiento vertical queda para leer la reseña (touch-action: pan-y).
function swipe(deck, { current, lean, preview, step, learned }) {
  let drag = null;
  let dragged = false;
  let settle = 0;

  // Mientras una carta se mueve, la portada deja de flotar: todo el fotograma es para la carta
  function busy(on) {
    clearTimeout(settle);
    const game = deck.closest(".game");
    if (on) game?.classList.add("is-busy");
    else settle = setTimeout(() => game?.classList.remove("is-busy"), 480);
  }

  deck.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || drag || e.button !== 0) return;
    dragged = false;
    const card = current();
    if (!card.contains(e.target)) return;
    const review = e.target.closest(".run__review");
    if (e.pointerType === "mouse" && review && e.clientX > review.getBoundingClientRect().left + review.clientWidth) return; // su barra
    // Si la carta aún venía en camino, se toma desde donde está
    const base = parseFloat(getComputedStyle(card).translate) || 0;
    drag = { id: e.pointerId, card, base, x: e.clientX, y: e.clientY, at: e.timeStamp, dx: 0, side: 0, live: false };
  });

  deck.addEventListener("pointermove", (e) => {
    if (e.pointerId !== drag?.id) return;
    drag.dx = e.clientX - drag.x;
    if (!drag.live) {
      // El ratón puede soltarse fuera antes de que haya captura
      if (e.pointerType === "mouse" && !(e.buttons & 1)) { drag = null; return; }
      if (Math.abs(drag.dx) < 8 || Math.abs(drag.dx) < Math.abs(e.clientY - drag.y)) return;
      drag.live = true;
      deck.setPointerCapture(e.pointerId);
      deck.classList.add("is-grabbed");
      busy(true);
      drag.card.classList.add("is-dragged");
    }
    drag.card.style.translate = `${drag.base + drag.dx}px 0`;
    drag.card.style.rotate = `${drag.dx * 0.025}deg`;
    const side = drag.dx < 0 ? 1 : -1;
    if (side !== drag.side) lean(drag.side = side);
    preview(Math.abs(drag.dx) > COMMIT ? side : 0);
  });

  function release(e) {
    if (e.pointerId !== drag?.id) return;
    const { card, dx, live, at } = drag;
    drag = null;
    if (!live) return;
    dragged = true;
    card.getBoundingClientRect();
    card.classList.remove("is-dragged");
    deck.classList.remove("is-grabbed");
    lean(0);
    busy(false);
    card.style.translate = card.style.rotate = "";
    const speed = Math.abs(dx) / Math.max(1, e.timeStamp - at);
    if (e.type === "pointerup" && (Math.abs(dx) > COMMIT || (speed > 0.35 && Math.abs(dx) > 24))) { step(dx < 0 ? 1 : -1); learned(); }
    else preview(0);
  }
  deck.addEventListener("pointerup", release);
  deck.addEventListener("pointercancel", release);

  // Soltar el arrastre sobre un botón no lo pulsa
  deck.addEventListener("click", (e) => {
    if (!dragged || e.detail === 0) return;
    dragged = false;
    e.preventDefault();
    e.stopPropagation();
  }, true);

  // Dos dedos en el trackpad: una carta por gesto. Sin esto, el navegador lo toma como «página anterior»
  let travel = 0;
  let last = 0;
  let spent = false;
  deck.addEventListener("wheel", (e) => {
    if (e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (e.timeStamp - last > 140) { travel = 0; spent = false; }
    last = e.timeStamp;
    travel += e.deltaX;
    if (spent || Math.abs(travel) < 60 || !current().contains(e.target)) return;
    spent = true;
    step(travel > 0 ? 1 : -1);
  }, { passive: false });
}
