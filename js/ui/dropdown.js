import { el } from "../lib/dom.js";
import { icon } from "./icons.js";

// Menú de una sola opción. Reemplaza al <select> nativo con el mismo manejo de teclado:
// flechas, Inicio/Fin, primera letra, Intro para elegir y Escape para salir.
export function dropdown({ id, label, options, onChange }) {
  const face = el("span", { class: "dropdown__face" });
  const trigger = el("button", { type: "button", class: "btn dropdown", popovertarget: id, "aria-haspopup": "menu" }, face, icon("chevron", 17));
  const items = options.map((o) => el("button", { type: "button", role: "menuitemradio", tabindex: -1, onclick: () => choose(o.value) },
    icon(o.icon, 19), el("span", {}, o.label), icon("check", 18)));
  const panel = el("div", { class: "popover popover--dropdown", id, popover: "auto" },
    el("p", { class: "dropdown__title", "aria-hidden": "true" }, label),
    el("div", { class: "menu", role: "menu", "aria-label": label }, items));

  let current;

  function choose(value) {
    panel.hidePopover();
    if (value !== current) onChange(value);
  }

  function set(value) {
    if (value === current) return;
    current = value;
    const option = options.find((o) => o.value === value);
    face.replaceChildren(icon(option.icon, 18), option.label);
    trigger.setAttribute("aria-label", `${label}: ${option.label}`);
    items.forEach((item, i) => item.setAttribute("aria-checked", options[i].value === value));
  }

  panel.addEventListener("toggle", (e) => {
    if (e.newState === "open") items[options.findIndex((o) => o.value === current)].focus({ preventScroll: true });
  });

  trigger.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    panel.showPopover({ source: trigger });
  });

  panel.addEventListener("keydown", (e) => {
    const at = items.indexOf(document.activeElement);
    const last = items.length - 1;
    let next;
    if (e.key === "ArrowDown") next = at === last ? 0 : at + 1;
    else if (e.key === "ArrowUp") next = at <= 0 ? last : at - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    else if (e.key === "Tab") return panel.hidePopover();
    else if (/^\p{L}$/u.test(e.key)) {
      const starts = (i) => options[i].label.toLowerCase().startsWith(e.key.toLowerCase());
      next = items.map((_, i) => (at + 1 + i) % items.length).find(starts);
      if (next === undefined) return;
    } else return;
    e.preventDefault();
    items[next].focus();
  });

  return { node: el("div", { class: "dropdown-wrap" }, trigger, panel), set };
}
