import { el } from "../lib/dom.js";
import { coverArt } from "./cover.js";

// La baraja como selector: una posición continua (`pos`) mueve todas las cartas a la vez. Con el dedo puesto, la carta
// ES el dedo; al soltar, un muelle termina el movimiento con la velocidad que traía. Nada usa transiciones ni
// fotogramas clave, así que se puede agarrar en cualquier momento, también mientras se reparte.

const BLANKS = 5;
const ORIGIN = 0.92; // altura de la carta desde la que gira, como en el CSS
const TILT = -4;
const LOOP = 5; // desde cinco cartas, la baraja da la vuelta
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

// Muelle por respuesta (segundos que tarda) y amortiguación (1: sin rebote)
class Spring {
  constructor(value, response, damping) { Object.assign(this, { value, target: value, velocity: 0 }); this.tune(response, damping); }
  tune(response, damping) { this.k = (2 * Math.PI / response) ** 2; this.c = 4 * Math.PI * damping / response; }
  step(dt) {
    this.velocity += (this.k * (this.target - this.value) - this.c * this.velocity) * dt;
    this.value += this.velocity * dt;
  }
  get still() { return Math.abs(this.target - this.value) < 0.0008 && Math.abs(this.velocity) < 0.008; }
  jump(value) { this.value = this.target = value; this.velocity = 0; }
}

const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// `onIndex(i)`: cambió la carta del frente. `onMove({ frac, shown })`: cada fotograma, para que el texto vaya con ella
export function createReel({ onIndex, onMove, onPick }) {
  const node = el("div", { class: "reel", role: "group", "aria-roledescription": "carrusel", "aria-label": "Resultados" });

  const pos = new Spring(0, 0.42, 0.8);
  const spread = new Spring(0, 0.55, 0.72); // 0: juntas en un mazo; 1: abiertas
  const veil = new Spring(1, 0.3, 1); // 1: boca abajo
  const busy = new Spring(0, 0.4, 1); // barajándose
  const taken = new Spring(0, 0.5, 0.86); // la elegida se va a su sitio y las demás salen
  const lean = new Spring(0, 0.25, 0.9); // se inclina con la velocidad
  const springs = [pos, spread, veil, busy, taken, lean];

  let cards = [];
  let items = [];
  let index = -1;
  let width = 300;
  let slot = null;
  let frame = 0;
  let last = 0;
  let clock = 0;
  let drag = null;
  let follow = false; // con el teclado, el foco va con la carta del frente

  const n = () => cards.length;
  const loops = () => n() >= LOOP;
  const wrap = (i) => ((i % n()) + n()) % n();

  function build(list) {
    items = list;
    cards = Array.from({ length: list.length || BLANKS }, (_, i) => {
      const item = list[i];
      const dim = el("span", { class: "reel__dim" });
      const back = el("span", { class: "reel__back" });
      const face = el("span", { class: "reel__face" }, item && coverArt(item.cover_url, item.title, { sizes: "300px", eager: true }), item?.chip && el("span", { class: "latest reel__chip" }, item.chip));
      const card = el("button", { type: "button", class: "reel__card", tabindex: -1, "aria-label": item?.title, "aria-hidden": item ? null : "true" }, face, dim, back);
      return { card, dim, back, face };
    });
    node.replaceChildren(...cards.map((c) => c.card));
    index = -1;
  }

  function limit(target) { return loops() ? target : clamp(target, 0, n() - 1); }

  function paint() {
    const s = spread.value;
    const t = taken.value;
    const wobble = busy.value;
    const front = Math.round(pos.value);
    const shift = slot ? slotShift() : null;

    for (let i = 0; i < n(); i++) {
      const { card, dim, back } = cards[i];
      let d = i - pos.value;
      if (loops()) { d = ((d % n()) + n()) % n(); if (d > n() / 2) d -= n(); }
      const a = Math.abs(d);
      const chosen = i === wrap(front) && t > 0;

      // Pegada al dedo cerca del centro; las de los lados se van apretando
      let x = (1.02 * d) / (1 + 0.22 * a) * width * s;
      let y = 9 * d * d * Math.min(1, s);
      let rotate = clamp(7 * d, -17, 17) * s + lean.value * (1 - Math.min(1, a) * 0.5);
      let scale = 1 - clamp(0.12 * a, 0, 0.4) * mix(0.35, 1, clamp(s, 0, 1));
      let opacity = clamp((2.45 - a) / 0.5, 0, 1);

      // Al girar desde abajo su centro se iría hacia un lado: la del frente se compensa, para seguir al dedo píxel a píxel
      x -= (ORIGIN - 0.5) * width * 4 / 3 * scale * Math.sin(rotate * Math.PI / 180) * (1 - Math.min(1, a));

      if (wobble > 0.001) {
        // Barajar: cada carta sale por un lado y vuelve por detrás, a destiempo
        const phase = clock * 5.2 + i * 1.26;
        x += Math.sin(phase) * width * 0.24 * wobble;
        y += Math.cos(phase * 1.0) * 7 * wobble;
        rotate += Math.sin(phase) * 7 * wobble;
      }
      if (t > 0.001) {
        if (chosen && shift) {
          x = mix(x, shift.x, t);
          y = mix(y, shift.y, t);
          rotate = mix(rotate, TILT, t);
          scale = mix(scale, shift.scale, t);
        } else {
          x += Math.sign(d || 1) * width * 1.5 * t;
          opacity *= clamp(1 - t * 1.6, 0, 1);
        }
      }

      const z = wobble > 0.5 ? Math.round(Math.cos(clock * 5.2 + i * 1.26) * 10) + 20 : 50 - Math.round(a * 10);
      card.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${rotate.toFixed(3)}deg) scale(${scale.toFixed(4)})`;
      card.style.zIndex = z;
      card.style.opacity = opacity.toFixed(3);
      card.style.visibility = opacity < 0.01 ? "hidden" : "";
      dim.style.opacity = (clamp(0.44 * a, 0, 0.66) * (1 - (chosen ? t : 0))).toFixed(3);
      back.style.opacity = clamp(veil.value, 0, 1).toFixed(3);
    }

    const now = wrap(front);
    if (now !== index) {
      if (cards[index]) cards[index].card.tabIndex = -1;
      index = now;
      if (items.length) { cards[index].card.tabIndex = 0; onIndex(index); }
    }
    onMove({ frac: pos.value - front, shown: clamp((0.6 - veil.value) / 0.6, 0, 1) * clamp(1 - t * 2.2, 0, 1) });
  }

  // Dónde cae la carta elegida: un hueco del paso siguiente, medido respecto al centro de la baraja
  function slotShift() {
    const box = slot.getBoundingClientRect();
    const home = node.getBoundingClientRect();
    const scale = box.width / width;
    // La carta gira y encoge desde abajo (ORIGIN), así que su centro se mueve: se compensa
    const arm = (ORIGIN - 0.5) * width * 4 / 3;
    const turn = TILT * Math.PI / 180;
    return {
      x: box.left + box.width / 2 - home.left - home.width / 2 - arm * scale * Math.sin(turn),
      y: box.top + box.height / 2 - home.top - home.height / 2 - arm * (1 - scale * Math.cos(turn)),
      scale,
    };
  }

  function tick(time) {
    // Pasos cortos: con un fotograma largo el muelle no se dispara
    let dt = Math.min(0.05, (time - last) / 1000 || 0.008);
    last = time;
    clock += dt;
    while (dt > 0) {
      const h = Math.min(dt, 0.004);
      for (const s of springs) if (s !== pos || !drag?.live) s.step(h);
      dt -= h;
    }
    if (!drag?.live) lean.target = clamp(pos.velocity * -0.9, -9, 9);
    paint();
    if (springs.every((s) => s.still) && !drag?.live && !busy.target) {
      for (const s of springs) s.jump(s.target);
      paint();
      frame = 0;
      return;
    }
    frame = requestAnimationFrame(tick);
  }

  function run() {
    if (reduced.matches && !drag?.live) {
      for (const s of springs) s.jump(s.target);
      busy.jump(0);
      lean.jump(0);
      paint();
      return;
    }
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function go(target, { response = 0.42, damping = 0.8 } = {}) {
    if (!items.length || taken.target) return;
    pos.tune(response, damping);
    pos.target = limit(target);
    run();
  }
  const step = (by) => go(Math.round(pos.target) + by, { response: 0.32, damping: 0.95 });

  // Arrastre ------------------------------------------------------------------

  const SPAN = 1.02; // anchos de carta por posición, igual que en `paint`

  node.addEventListener("pointerdown", (e) => {
    follow = false;
    if (!e.isPrimary || e.button !== 0 || !items.length || taken.target) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: pos.value, live: false, trail: [[e.timeStamp, e.clientX]], card: e.target.closest(".reel__card") };
    // Agarrarla en marcha la detiene bajo el dedo
    if (!pos.still) { pos.jump(pos.value); drag.caught = true; }
  });

  node.addEventListener("pointermove", (e) => {
    if (e.pointerId !== drag?.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.live) {
      if (e.pointerType === "mouse" && !(e.buttons & 1)) { release(e); return; }
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(e.clientY - drag.y)) return;
      drag.live = true;
      drag.x = e.clientX; // sin el salto de los primeros píxeles
      node.setPointerCapture(e.pointerId);
      node.classList.add("is-grabbed");
      run();
      return;
    }
    for (const p of e.getCoalescedEvents?.() ?? [e]) drag.trail.push([p.timeStamp, p.clientX]);
    while (drag.trail.length > 2 && e.timeStamp - drag.trail[0][0] > 90) drag.trail.shift();
    let next = drag.from - dx / (width * SPAN);
    if (!loops()) {
      // En los extremos cede, cada vez menos
      const over = next < 0 ? next : next > n() - 1 ? next - n() + 1 : 0;
      if (over) next = next - over + Math.sign(over) * (1 - 1 / (Math.abs(over) * 0.55 + 1)) * 0.9;
    }
    pos.value = pos.target = next;
    lean.target = clamp(speed() * 5, -9, 9);
  });

  // Anchos de carta por segundo, según los últimos instantes del dedo
  function speed() {
    const [t0, x0] = drag.trail[0];
    const [t1, x1] = drag.trail.at(-1);
    return t1 > t0 ? (x1 - x0) / (t1 - t0) * 1000 / width : 0;
  }

  let swallow = false;
  function release(e) {
    if (e.pointerId !== drag?.id) return;
    const { live, caught, trail } = drag;
    // Si el dedo se quedó quieto antes de soltar, no hay impulso
    const v = live && e.timeStamp - trail.at(-1)[0] < 60 ? speed() : 0;
    drag = null;
    node.classList.remove("is-grabbed");
    if (live) {
      swallow = true;
      setTimeout(() => { swallow = false; }, 0);
      pos.velocity = -v / SPAN;
      // Donde se pararía sola; un gesto corto y rápido pasa al menos una carta
      let target = Math.round(pos.value + pos.velocity * 0.2);
      if (target === Math.round(pos.value) && Math.abs(v) > 0.9) target += Math.sign(-v) * (Math.sign(target - pos.value) === Math.sign(-v) ? 0 : 1);
      target = clamp(target, Math.round(pos.value) - 5, Math.round(pos.value) + 5);
      const far = Math.abs(target - pos.value);
      pos.tune(0.42 + far * 0.07, 0.8);
      pos.target = limit(target);
      lean.target = 0;
      run();
    } else if (caught) go(Math.round(pos.value));
  }
  node.addEventListener("pointerup", release);
  node.addEventListener("pointercancel", release);

  node.addEventListener("click", (e) => {
    const card = e.target.closest(".reel__card");
    if (!card || swallow || !items.length || taken.target) return;
    const i = cards.findIndex((c) => c.card === card);
    if (i === index) { onPick(); return; }
    let by = i - wrap(Math.round(pos.target));
    if (loops() && Math.abs(by) > n() / 2) by -= Math.sign(by) * n();
    go(Math.round(pos.target) + by);
  });

  // Trackpad: la rueda horizontal empuja la baraja y al parar encaja
  let settle = 0;
  node.addEventListener("wheel", (e) => {
    if (e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY) || !items.length || taken.target) return;
    e.preventDefault();
    const next = pos.target + e.deltaX / (width * SPAN);
    pos.tune(0.16, 1);
    pos.target = loops() ? next : clamp(next, -0.25, n() - 0.75);
    run();
    clearTimeout(settle);
    settle = setTimeout(() => go(Math.round(pos.target)), 110);
  }, { passive: false });

  node.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || !items.length) return;
    if (e.key === "ArrowRight") step(1);
    else if (e.key === "ArrowLeft") step(-1);
    else if (e.key === "Home") go(loops() ? Math.round(pos.target) - index : 0);
    else if (e.key === "Enter" && !e.repeat && !taken.target) {
      // Elige la carta a la que va, sin esperar a que llegue
      pos.jump(Math.round(pos.target));
      paint();
      onPick();
    } else return;
    e.preventDefault();
    follow = true;
  });

  const measure = new ResizeObserver(() => { width = cards[0]?.card.offsetWidth || width; if (!frame) paint(); });
  measure.observe(node);

  build([]);

  return {
    node,
    step,
    get index() { return index; },
    get front() { return cards[index]?.face; },
    focus() { cards[index]?.card.focus({ preventScroll: true }); },
    refocus() { if (follow && node.contains(document.activeElement)) this.focus(); },

    // En blanco, medio abiertas: esperando a que escribas
    rest() {
      if (items.length) { veil.target = 1; items = []; index = -1; }
      taken.target = 0;
      slot = null;
      spread.tune(0.6, 0.85);
      spread.target = 0.8;
      busy.target = 0;
      if (cards.length < BLANKS) build([]);
      pos.tune(0.4, 1);
      pos.target = Math.round(pos.value);
      for (const c of cards) c.card.tabIndex = -1;
      run();
    },
    // Se recogen boca abajo y se barajan mientras llega la respuesta
    shuffle() {
      veil.target = 1;
      spread.tune(0.34, 1);
      spread.target = 0.04;
      busy.target = 1;
      pos.tune(0.3, 1);
      pos.target = Math.round(pos.value);
      items = [];
      run();
    },
    // Nada que repartir: el mazo se queda quieto
    fold() { busy.target = 0; spread.target = 0.04; run(); },
    // Con el mazo recogido y boca abajo, cambiar las cartas no se ve. Después se abren en abanico
    deal(list) {
      build(list);
      width = cards[0].card.offsetWidth || width;
      pos.jump(0);
      busy.target = 0;
      veil.target = 0;
      spread.tune(0.62, 0.66);
      spread.target = 1;
      run();
    },
    take(place) { slot = place; taken.tune(0.5, 0.86); taken.target = 1; run(); },
    giveBack() { taken.tune(0.45, 0.9); taken.target = 0; run(); },
    stop() { cancelAnimationFrame(frame); clearTimeout(settle); measure.disconnect(); },
  };
}
