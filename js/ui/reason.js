import { el } from "../lib/dom.js";
import { icon } from "./icons.js";

// El motivo de un abandono: se lee, y pulsarlo lo corrige. Sin motivo, invita a anotarlo
export function reasonButton(onclick, name = "") {
  const text = el("span", { class: "reason__text" });
  const node = el("button", { type: "button", class: `reason ${name}`.trim(), "aria-haspopup": "dialog", onclick }, text, icon("pencil", 16));
  return {
    node,
    show(run, title) {
      const note = run.abandon_note?.trim() ?? "";
      text.textContent = note || "Anotar por qué";
      node.classList.toggle("is-empty", !note);
      node.dataset.size = note.length > 220 ? "s" : note.length > 80 ? "m" : "l";
      node.setAttribute("aria-label", note ? `${note} Cambiar por qué dejaste ${title}` : `Anotar por qué dejaste ${title}`);
    },
  };
}

let count = 0;

// La hoja para escribirlo, una por pantalla. Cerrarla sin guardar descarta lo escrito
export function reasonSheet(onSave) {
  const id = `reason-${++count}`;
  const title = el("h2", { class: "leave__title", id: `${id}-title` });
  const field = el("textarea", { class: "field", rows: 5, maxlength: 2000, placeholder: "Me aburrí, no era el momento…", "aria-labelledby": `${id}-title`, autofocus: true });
  const form = el("form", { class: "leave" }, title, field, el("button", { type: "submit", class: "btn is-primary" }, "Guardar"));
  const node = el("div", { class: "popover popover--leave", style: `position-anchor: --${id}`, id, popover: "auto", role: "dialog", "aria-labelledby": `${id}-title` }, form);
  let run = null;
  let before = null;
  let anchor = null;

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const note = field.value.trim() || null;
    node.hidePopover();
    if (note !== before) onSave(run, note);
  });
  field.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); form.requestSubmit(); } });

  return {
    node,
    open(next, name, button) {
      if (anchor) anchor.style.anchorName = "";
      run = next;
      anchor = button;
      anchor.style.anchorName = `--${id}`;
      before = run.abandon_note?.trim() || null;
      title.textContent = `Por qué dejaste ${name}`;
      field.value = before ?? "";
      node.showPopover({ source: button });
      field.setSelectionRange(field.value.length, field.value.length);
    },
  };
}
