import { el } from "../lib/dom.js";
import { formatTenths, parseScore } from "../lib/score.js";

const RADIUS = 42;
const LENGTH = 2 * Math.PI * RADIUS;
const NS = "http://www.w3.org/2000/svg";
const clamp = (n) => Math.min(100, Math.max(1, Math.round(n)));
const calm = matchMedia("(prefers-reduced-motion: reduce)");

function circle(attrs) {
  const node = document.createElementNS(NS, "circle");
  for (const [k, v] of Object.entries({ cx: 50, cy: 50, r: RADIUS, ...attrs })) node.setAttribute(k, v);
  return node;
}

// Una nota: se gira el aro o se escribe el número del centro. El valor va en décimas, null sin nota.
export function ratingDial({ key, label, weight }, { onChange, onEnter }) {
  const id = `rate-${key}`;
  const arc = circle({ class: "rate__value", "stroke-dasharray": LENGTH });
  const knob = circle({ class: "rate__knob", cx: 92, r: 7.5 });
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("aria-hidden", "true");
  svg.append(circle({ class: "rate__track" }), arc, knob);

  const input = el("input", {
    class: "rate__input", id, type: "text", inputmode: "decimal", autocomplete: "off", maxlength: 4, placeholder: "–",
    role: "spinbutton", "aria-valuemin": 0.1, "aria-valuemax": 10, enterkeyhint: "next",
  });
  const ring = el("div", { class: "rate__ring" }, svg, input);
  const node = el("div", { class: `rate rate--${key}` }, ring,
    el("label", { class: "rate__label", for: id }, label, el("span", {}, `${weight}%`)));

  let value = null;

  function paint({ keepText = false } = {}) {
    const n = value ?? 0;
    arc.style.strokeDashoffset = LENGTH * (1 - n / 100);
    knob.style.transform = `rotate(${n * 3.6}deg)`;
    node.classList.toggle("is-empty", value === null);
    if (!keepText) input.value = value === null ? "" : formatTenths(value);
    if (value === null) { input.removeAttribute("aria-valuenow"); input.setAttribute("aria-valuetext", "Sin nota"); }
    else { input.setAttribute("aria-valuenow", value / 10); input.setAttribute("aria-valuetext", formatTenths(value)); }
  }

  function change(next, options) {
    if (next === value) return;
    const before = value;
    value = next;
    paint(options);
    // Al cruzar un entero, el número da un golpecito: se nota por dónde vas sin leerlo
    if (drag && before !== null && Math.floor(before / 10) !== Math.floor(next / 10) && !calm.matches) {
      input.animate({ scale: [1.16, 1] }, { duration: 180, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
    }
    onChange();
  }

  // Girar ---------------------------------------------------------------------
  let drag = null;

  // De 0 a 100 en el sentido del reloj, desde arriba. Null cerca del centro, donde el ángulo no dice nada
  function angle(e) {
    const { box } = drag;
    const x = e.clientX - box.x - box.width / 2;
    const y = e.clientY - box.y - box.height / 2;
    if (Math.hypot(x, y) < box.width * 0.12) return null;
    return ((Math.atan2(x, -y) / (2 * Math.PI)) * 100 + 100) % 100;
  }

  svg.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0 || drag) return;
    e.preventDefault(); // no selecciona texto ni abre el teclado del móvil
    if (document.activeElement !== input) document.activeElement?.blur?.();
    drag = { id: e.pointerId, box: svg.getBoundingClientRect(), turn: 0 };
    svg.setPointerCapture(e.pointerId);
    const at = angle(e);
    if (at === null) return;
    // Al 10 se llega girando; tocar arriba del todo, sin nota, empieza desde cero
    drag.turn = value !== null && value > 90 && at < 3 ? 100 : at;
    node.classList.add("is-gliding");
    change(clamp(drag.turn));
  });

  svg.addEventListener("pointermove", (e) => {
    if (e.pointerId !== drag?.id) return;
    const at = angle(e);
    if (at === null) return;
    let step = at - (drag.turn % 100);
    if (step > 50) step -= 100;
    if (step < -50) step += 100;
    if (!step) return;
    if (Math.abs(step) > 0.4) node.classList.remove("is-gliding");
    // Topes en los dos extremos: pasarse del 10 no vuelve a empezar
    drag.turn = Math.min(100, Math.max(0, drag.turn + step));
    change(clamp(drag.turn));
  });

  const release = (e) => { if (e.pointerId === drag?.id) drag = null; };
  svg.addEventListener("pointerup", release);
  svg.addEventListener("pointercancel", release);

  // Escribir ------------------------------------------------------------------
  input.addEventListener("focus", () => input.select());
  input.addEventListener("input", () => {
    const next = parseScore(input.value);
    const bad = Number.isNaN(next);
    // «8.» todavía no es una nota, pero va en camino
    input.toggleAttribute("aria-invalid", bad && !/^\d{1,2}[.,]$/.test(input.value.trim()));
    if (!bad) { node.classList.add("is-gliding"); change(next, { keepText: true }); }
  });
  input.addEventListener("blur", () => { input.removeAttribute("aria-invalid"); paint(); });
  input.addEventListener("keydown", (e) => {
    const step = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
    if (step) { e.preventDefault(); change(clamp((value ?? 0) + step)); input.select(); }
    else if (e.key === "Enter") { e.preventDefault(); onEnter(); }
  });

  return {
    node,
    input,
    get value() { return value; },
    set(next) { value = next; paint(); },
    // Señala el aro que falta
    nudge() {
      if (calm.matches) return;
      ring.animate({ rotate: ["0deg", "-7deg", "6deg", "-3deg", "0deg"] }, { duration: 360, easing: "ease-out" });
    },
  };
}
