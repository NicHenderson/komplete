import { el } from "../lib/dom.js";

let current = null;
// Puede quedar dentro de un modal que ya se cerró: se guarda aquí en vez de buscarla en la página
const stack = document.getElementById("toasts");

export function toast(message, { duration = 3200, action } = {}) {
  current?.leave();
  const node = el("div", { class: `toast${action ? " has-action" : ""}` }, el("p", {}, message),
    action && el("button", { type: "button", onclick: () => { leave(); action.run(); } }, action.label));
  let timer;
  const leave = () => {
    clearTimeout(timer);
    if (current?.node === node) current = null;
    node.classList.add("is-leaving");
    // Respaldo por si no hay transición (teclado o pestaña oculta)
    setTimeout(() => node.remove(), 220);
  };
  const wait = () => { clearTimeout(timer); timer = setTimeout(leave, duration); };
  wait();
  // Con el puntero o el foco en «Deshacer» no se va
  if (action) {
    for (const type of ["pointerenter", "focusin"]) node.addEventListener(type, () => clearTimeout(timer));
    for (const type of ["pointerleave", "focusout"]) node.addEventListener(type, () => { if (current?.node === node) wait(); });
  }
  current = { node, leave };
  // Con la ficha abierta, lo que está fuera de ella queda tapado
  const host = document.querySelector("dialog[open]:not(.is-closing)") ?? document.body;
  if (stack.parentElement !== host) host.append(stack);
  stack.append(node);
}

export const dismissToast = () => current?.leave();

// Acciones cuya pantalla todavía no existe
export const notBuilt = (what) => toast(`${what} todavía no está disponible.`);
