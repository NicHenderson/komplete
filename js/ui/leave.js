import { el } from "../lib/dom.js";
import { today } from "../lib/dates.js";
import { dayPicker } from "./day.js";

let count = 0;

// Hoja para abandonar. Una sola por pantalla: se ancla al botón que la abre
export function leaveSheet(onSubmit) {
  const id = `leave-${++count}`; // la de la ficha convive con la de la lista
  const title = el("h2", { class: "leave__title", id: `${id}-title` });
  const day = dayPicker({ label: "Cuándo la dejaste" });
  const note = el("textarea", { class: "field", id: `${id}-note`, rows: 3, maxlength: 2000, placeholder: "Me aburrí, no era el momento…" });
  let row = null;
  let anchor = null;

  const form = el("form", { class: "leave" },
    title,
    day.node,
    el("div", {}, el("label", { class: "field__label", for: `${id}-note` }, "Por qué ", el("span", {}, "(opcional)")), note),
    el("button", { type: "submit", class: "btn is-primary" }, "Abandonar partida"));
  const node = el("div", { class: "popover popover--leave", id, popover: "auto", role: "dialog", "aria-labelledby": `${id}-title` }, form);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    node.hidePopover();
    onSubmit(row, day.value, note.value.trim() || null);
  });

  return {
    node,
    open(next, button) {
      if (anchor) anchor.style.anchorName = "";
      row = next;
      anchor = button;
      anchor.style.anchorName = "--leave";
      title.textContent = `Abandonar ${row.title}`;
      day.reset(today(), { min: row.started_at, max: today() });
      note.value = ""; // cerrarla sin abandonar descarta lo escrito
      node.showPopover({ source: button });
    },
  };
}
