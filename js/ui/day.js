import { el } from "../lib/dom.js";
import { formatDate, today } from "../lib/dates.js";
import { addDays } from "./dates.js";
import { icon } from "./icons.js";

const inUTC = (options) => new Intl.DateTimeFormat("es", { ...options, timeZone: "UTC" });
const fullDay = inUTC({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
const monthName = inUTC({ month: "long" });
const shortMonth = inUTC({ month: "short" });
const WEEK = [["L", "lunes"], ["M", "martes"], ["X", "miércoles"], ["J", "jueves"], ["V", "viernes"], ["S", "sábado"], ["D", "domingo"]];

const pad = (n) => String(n).padStart(2, "0");
const monthOf = (iso) => iso.slice(0, 7);
const lastDay = (month) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
const weekday = (iso) => (new Date(iso).getUTCDay() + 6) % 7; // la semana empieza en lunes
function addMonths(month, n) {
  const total = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + n;
  return `${String(Math.floor(total / 12)).padStart(4, "0")}-${pad((total % 12) + 1)}`;
}

let count = 0;

// Campo de fecha con calendario propio. `reset(value, { min, max })`: fuera de esos límites no se puede elegir;
// `min` es el inicio de la partida y puede faltar; `note` explica ese límite. Con `inline` el calendario está siempre
// a la vista, sin campo; con `sheet` tampoco hay campo, y `open(botón)` lo abre anclado a cualquier botón.
// `onChange` avisa de cada valor, `onPick` solo de los que elige el usuario. Un valor `null` es un campo todavía sin elegir. `year: false` quita el año de «Hoy» y «Ayer», donde sobra.
export function dayPicker({ label, year = true, inline = false, sheet = false, onChange, onPick }) {
  const id = `day-${++count}`;
  const text = el("span", {});
  // Cada campo ancla su propio calendario: en un formulario puede haber dos
  const trigger = el("button", { type: "button", class: "day", style: `anchor-name: --${id}`, popovertarget: id, "aria-haspopup": "dialog" }, icon("calendar", 18), text);

  const before = el("button", { type: "button", class: "calendar__turn", onclick: () => turn(-1) }, icon("back", 20));
  const after = el("button", { type: "button", class: "calendar__turn is-next", onclick: () => turn(1) }, icon("back", 20));
  const title = el("button", { type: "button", class: "calendar__title", onclick: () => { level = (level + 1) % 3; paint(); } }, el("span", { "aria-live": "polite" }), icon("chevron", 16));
  const grid = el("div", { class: "calendar__grid" });
  const note = el("p", { class: "calendar__note" });
  const now = el("button", { type: "button", class: "calendar__today", onclick: () => choose(today()) }, "Hoy");
  const calendar = el("div", { class: "calendar", ...(inline && { role: "group", "aria-label": label }) },
    el("div", { class: "calendar__head" }, title, before, after),
    grid,
    el("div", { class: "calendar__foot" }, note, now));
  const panel = !inline && el("div", { class: `popover popover--calendar${sheet ? " is-alone" : ""}`, style: `position-anchor: --${id}`, id, popover: "auto", role: "dialog", "aria-label": label }, calendar);
  const node = inline ? calendar : sheet ? panel : el("div", { role: "group", "aria-label": label },
    el("p", { class: "field__label", "aria-hidden": "true" }, label), trigger, panel);

  let value, min, max;
  let anchor = null;
  let cursor; // el día que recibe el foco; su mes es el que se ve
  let level = 0; // 0: días; 1: meses; 2: años, para llegar lejos sin pasar mes a mes

  const clamp = (iso) => (min && iso < min ? min : iso > max ? max : iso);
  const allowed = (iso) => clamp(iso) === iso;

  function set(next) {
    trigger.classList.toggle("is-empty", !next);
    if (!next) {
      value = null;
      text.textContent = "Elegir día";
      trigger.setAttribute("aria-label", `${label}: sin elegir`);
      return;
    }
    value = clamp(next);
    const near = value === today() ? "Hoy, " : value === addDays(today(), -1) ? "Ayer, " : "";
    text.textContent = near + (near && !year ? formatDate(value).replace(/ \d{4}$/, "") : formatDate(value));
    trigger.setAttribute("aria-label", `${label}: ${text.textContent}`);
    onChange?.(value);
  }

  function choose(iso) {
    if (!allowed(iso)) return;
    if (panel) panel.hidePopover(); // el foco vuelve al campo
    set(iso);
    if (inline) show(true);
    onPick?.(iso);
  }

  const inMonth = (month) => clamp(`${month}-${pad(Math.min(Number(cursor.slice(8)), lastDay(month)))}`);

  function turn(step) {
    const button = step < 0 ? before : after;
    if (button.getAttribute("aria-disabled") === "true") return;
    cursor = inMonth(addMonths(monthOf(cursor), step * [1, 12, 144][level]));
    paint();
    slide(step);
  }

  function slide(step) {
    if (document.documentElement.dataset.input === "keyboard") return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    grid.animate({ opacity: [0, 1], translate: [calm ? "0 0" : `${step * 14}px 0`, "0 0"] }, { duration: 200, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
  }

  function paint() {
    const month = monthOf(cursor);
    const y = month.slice(0, 4);
    const first = Math.floor(y / 12) * 12;
    title.firstChild.textContent = [`${monthName.format(new Date(cursor))} ${y}`, y, `${first}–${first + 11}`][level];
    title.setAttribute("aria-expanded", level > 0);
    title.setAttribute("aria-label", `${title.firstChild.textContent}, ${["elegir otro mes", "elegir otro año", "volver a los días"][level]}`);
    before.setAttribute("aria-label", ["Mes anterior", "Año anterior", "Años anteriores"][level]);
    after.setAttribute("aria-label", ["Mes siguiente", "Año siguiente", "Años siguientes"][level]);
    const page = (iso) => [iso.slice(0, 7), iso.slice(0, 4), String(Math.floor(iso.slice(0, 4) / 12)).padStart(4, "0")][level];
    // `disabled` soltaría el foco
    before.setAttribute("aria-disabled", Boolean(min) && page(cursor) <= page(min));
    after.setAttribute("aria-disabled", page(cursor) >= page(max));
    grid.classList.toggle("is-months", level > 0);
    grid.replaceChildren(...[() => days(month), () => months(y), () => years(first)][level]());
  }

  function days(month) {
    const cells = Array.from({ length: lastDay(month) }, (_, i) => {
      const iso = `${month}-${pad(i + 1)}`;
      return el("button", {
        type: "button", class: "calendar__cell", "data-day": iso, tabindex: iso === cursor ? 0 : -1,
        "aria-label": fullDay.format(new Date(iso)), "aria-pressed": String(iso === value),
        "aria-current": iso === today() ? "date" : null, "aria-disabled": allowed(iso) ? null : "true",
        onclick: () => choose(iso),
      }, i + 1);
    });
    cells[0].style.gridColumnStart = weekday(`${month}-01`) + 1;
    return [...WEEK.map(([short, long]) => el("abbr", { title: long, "aria-hidden": "true" }, short)), ...cells];
  }

  function months(y) {
    return Array.from({ length: 12 }, (_, i) => {
      const month = `${y}-${pad(i + 1)}`;
      const out = (min && month < monthOf(min)) || month > monthOf(max);
      return el("button", {
        type: "button", class: "calendar__cell", "data-month": month, tabindex: month === monthOf(cursor) ? 0 : -1,
        "aria-label": `${monthName.format(new Date(`${month}-01`))} ${y}`, "aria-pressed": String(month === value?.slice(0, 7)), "aria-disabled": out ? "true" : null,
        onclick: () => {
          if (out) return;
          cursor = inMonth(month);
          level = 0;
          paint();
          focusCell();
        },
      }, shortMonth.format(new Date(`${month}-01`)));
    });
  }

  function years(first) {
    return Array.from({ length: 12 }, (_, i) => {
      const y = String(first + i);
      const out = (min && y < min.slice(0, 4)) || y > max.slice(0, 4);
      return el("button", {
        type: "button", class: "calendar__cell", "data-year": y, tabindex: y === cursor.slice(0, 4) ? 0 : -1,
        "aria-pressed": String(y === value?.slice(0, 4)), "aria-disabled": out ? "true" : null,
        onclick: () => {
          if (out) return;
          cursor = inMonth(`${y}${cursor.slice(4, 7)}`);
          level = 1;
          paint();
          focusCell();
        },
      }, y);
    });
  }

  const focusCell = () => grid.querySelector('[tabindex="0"]').focus({ preventScroll: true });

  function show(focus) {
    cursor = value ?? clamp(today());
    level = 0;
    paint();
    if (focus) focusCell();
  }

  if (panel) panel.addEventListener("beforetoggle", (e) => { if (e.newState === "open") show(); });
  if (panel) panel.addEventListener("toggle", (e) => { if (e.newState === "open") focusCell(); });

  // Flechas: días y semanas. Inicio y Fin: la semana. Re Pág y Av Pág: el mes, y con Mayús el año
  grid.addEventListener("keydown", (e) => {
    const steps = level ? { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3, PageUp: -12, PageDown: 12 } : { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -weekday(cursor), End: 6 - weekday(cursor) };
    const page = { PageUp: -1, PageDown: 1 }[e.key];
    if (e.key in steps) cursor = level ? inMonth(addMonths(monthOf(cursor), steps[e.key] * (level === 2 ? 12 : 1))) : clamp(addDays(cursor, steps[e.key]));
    else if (page) cursor = inMonth(addMonths(monthOf(cursor), e.shiftKey ? page * 12 : page));
    else return;
    e.preventDefault();
    paint();
    focusCell();
  });

  return {
    node,
    get value() { return value; },
    reset(next, limits) {
      ({ min = null, max } = limits);
      note.textContent = limits.note ?? (min ? `Empezaste el ${formatDate(min)}` : "");
      now.hidden = !allowed(today());
      set(next);
      if (inline) show();
    },
    open(button) {
      if (anchor) anchor.style.anchorName = "";
      anchor = button;
      button.style.anchorName = `--${id}`;
      panel.showPopover({ source: button });
    },
    focus: () => (inline ? focusCell() : trigger.focus({ preventScroll: true })),
  };
}
