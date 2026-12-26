import { el } from "../lib/dom.js";
import { openAdd } from "./add.js";
import { icon } from "./icons.js";
import { accountActions } from "./nav.js";

export function viewHead(view, { add = false } = {}) {
  const total = el("span", { class: "view__total" });
  const menu = el("div", { class: "popover popover--menu", id: "account-menu", popover: "auto" },
    el("div", { class: "menu" }, accountActions()));
  menu.addEventListener("click", (e) => { if (e.target.closest("button")) menu.hidePopover(); });

  const node = el("header", { class: "view__head" },
    el("h1", { class: "view__title" }, view.label, " ", total),
    add && el("button", {
      type: "button", class: "btn is-primary view__add", "aria-label": `Agregar juego a ${view.label}`,
      "aria-haspopup": "dialog", onclick: () => openAdd(view.id),
    }, icon("plus", 20), el("span", { class: "btn__label" }, "Agregar juego")),
    el("button", { type: "button", class: "btn is-square view__more", "aria-label": "Más opciones", popovertarget: "account-menu" }, icon("more", 20)),
    menu,
  );
  return { node, setTotal: (n) => { total.textContent = n; } };
}
