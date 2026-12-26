import { signOut } from "../api/auth.js";
import { el } from "../lib/dom.js";
import { VIEWS } from "../views.js";
import { icon } from "./icons.js";
import { notBuilt, toast } from "./toast.js";

const links = new Map();
const marker = el("span", { class: "nav__marker", "aria-hidden": "true" });
let nav;

export function mountNav(root, actions) {
  nav = root;
  const list = el("ul", { class: "nav__list" }, VIEWS.map((view) => {
    const count = el("span", { class: "nav__count", hidden: true });
    const link = el("a", { class: "nav__link", href: `#/${view.route}` }, icon(view.icon, 22), el("span", {}, view.label), count);
    // Tocar la vista en la que ya estás vuelve al inicio de la lista
    link.addEventListener("click", () => {
      if (link.hasAttribute("aria-current")) scrollTo({ top: 0, behavior: "smooth" });
    });
    links.set(view.id, { link, count, view });
    return el("li", {}, link);
  }));
  nav.append(marker, list);
  actions.append(...accountActions());
  new ResizeObserver(() => place(false)).observe(nav);
}

export function accountActions() {
  return [
    el("button", { type: "button", onclick: () => notBuilt("El respaldo") }, icon("backup", 20), "Respaldo"),
    // El cambio de pantalla lo hace main.js al enterarse
    el("button", { type: "button", onclick: () => signOut().catch(() => toast("No se pudo cerrar la sesión. Revisa tu conexión.")) }, icon("logout", 20), "Cerrar sesión"),
  ];
}

export function setCurrent(view) {
  for (const [id, { link }] of links) {
    if (id === view.id) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  place(marker.dataset.placed === "true");
}

export function setCounts(counts) {
  for (const [id, { count, view }] of links) {
    count.textContent = counts[id] ?? "";
    count.classList.toggle("is-alert", Boolean(view.alert && counts[id]));
    count.hidden = counts[id] == null;
  }
}

export const navIcon = (id) => links.get(id).link.querySelector(".icon");

// Acaba de llegar algo a esa vista
export function bump(id) {
  if (document.documentElement.dataset.input === "keyboard" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const { link, count } = links.get(id);
  const target = link.querySelector(".icon");
  for (const node of [target, count]) node.animate({ scale: [1, 1.5, 0.9, 1.06, 1] }, { duration: 460, easing: "ease-out" });
  wave(target);
}

// La onda del golpe. Va dentro del modal abierto, si lo hay: fuera quedaría tapada
export function wave(target, host = document.body) {
  if (document.documentElement.dataset.input === "keyboard" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (host !== document.body) target.animate({ scale: [1, 1.5, 0.9, 1.06, 1] }, { duration: 460, easing: "ease-out" });
  const box = target.getBoundingClientRect();
  const ring = el("span", { class: "nav__ring", "aria-hidden": "true" });
  Object.assign(ring.style, { left: `${box.left + box.width / 2}px`, top: `${box.top + box.height / 2}px` });
  host.append(ring);
  const wave = ring.animate({ scale: [0.4, 2.1], opacity: [0.9, 0] }, { duration: 480, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
  wave.onfinish = wave.oncancel = () => ring.remove();
}

function place(animate) {
  const link = nav.querySelector("[aria-current]");
  if (!link) return;
  const box = link.getBoundingClientRect();
  const origin = nav.getBoundingClientRect();
  const vertical = matchMedia("(width >= 900px)").matches;
  const x = box.left - origin.left + (box.width - marker.offsetWidth) / 2;
  const y = box.top - origin.top + (vertical ? 0 : 10);
  marker.style.transition = animate ? "" : "none";
  marker.style.transform = `translate(${x}px, ${y}px)`;
  if (!animate) marker.getBoundingClientRect();
  marker.style.transition = "";
  marker.dataset.placed = "true";
}
