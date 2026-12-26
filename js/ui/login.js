import { signIn } from "../api/auth.js";
import { el } from "../lib/dom.js";
import { icon } from "./icons.js";
import { toss } from "./motion.js";

const SVG = "http://www.w3.org/2000/svg";
const calm = () => document.documentElement.dataset.input === "keyboard" || matchMedia("(prefers-reduced-motion: reduce)").matches;

// La primera carta de la baraja. El botón vive en su muesca, como el dato de cada portada
export function loginScreen(root) {
  const email = el("input", { class: "login__input", id: "login-email", type: "email", name: "email", autocomplete: "username", autocapitalize: "none", spellcheck: "false", required: true });
  const password = el("input", { class: "login__input", id: "login-password", type: "password", name: "password", autocomplete: "current-password", required: true, "aria-describedby": "login-problem" });
  const peek = el("button", { type: "button", class: "login__peek", onclick: () => show(password.type === "password") });
  const problem = el("p", { class: "login__problem", id: "login-problem", role: "alert" });
  const label = el("span", {}, "Entrar");
  const submit = el("button", { type: "submit", class: "btn is-primary login__go" }, icon("play", 18), label);

  const card = el("form", { class: "login__card", novalidate: true },
    el("div", { class: "login__face" },
      el("h1", { class: "login__title", id: "login-title" }, "¿Seguimos jugando?"),
      el("div", { class: "login__field" }, el("label", { for: "login-email" }, "Correo"), email),
      el("div", { class: "login__field" }, el("label", { for: "login-password" }, "Contraseña"), el("div", { class: "login__secret" }, password, peek)),
      problem,
      el("p", { class: "login__brand" }, mark(), "Komplete")),
    submit);
  const deck = el("div", { class: "login__deck is-stacked" }, el("span", { class: "login__back", "aria-hidden": "true" }), el("span", { class: "login__back", "aria-hidden": "true" }), card);
  root.append(deck);

  let busy = false;

  function show(visible) {
    password.type = visible ? "text" : "password";
    peek.replaceChildren(icon(visible ? "eyeOff" : "eye", 20));
    peek.setAttribute("aria-label", visible ? "Ocultar contraseña" : "Mostrar contraseña");
  }

  function fail(message, field) {
    problem.textContent = message;
    field.setAttribute("aria-invalid", "true");
    field.focus();
    if (field === password) password.select();
    // Un «no» con la cabeza
    if (!calm()) deck.animate({ translate: ["0 0", "-9px 0", "7px 0", "-4px 0", "2px 0", "0 0"] }, { duration: 340, easing: "ease-out" });
  }

  function clear() {
    problem.textContent = "";
    for (const field of [email, password]) field.removeAttribute("aria-invalid");
  }

  function wait(on) {
    busy = on;
    submit.classList.toggle("is-busy", on);
    submit.setAttribute("aria-disabled", on);
    label.textContent = on ? "Entrando…" : "Entrar";
  }

  card.addEventListener("input", clear);
  card.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (busy) return;
    clear();
    const address = email.value.trim();
    if (!address || !email.validity.valid) return fail("Escribe un correo válido.", email);
    if (!password.value) return fail("Escribe tu contraseña.", password);
    wait(true);
    try {
      await signIn(address, password.value); // de cambiar de pantalla se encarga main.js
    } catch (err) {
      wait(false);
      fail(err.message, password);
    }
  });

  show(false);

  return {
    show() {
      wait(false);
      clear();
      show(false);
      card.reset();
      root.classList.remove("is-leaving");
      deck.classList.add("is-stacked");
      root.hidden = false;
      // Las cartas salen juntas del mazo y se abren en abanico
      deck.getBoundingClientRect();
      requestAnimationFrame(() => deck.classList.remove("is-stacked"));
      // En el teléfono abriría el teclado encima de la carta
      if (matchMedia("(hover: hover) and (pointer: fine)").matches) email.focus({ preventScroll: true });
    },
    // La carta se va al menú, igual que cualquier portada que cambia de sitio
    async hide() {
      if (root.hidden) return;
      password.value = ""; // la copia que vuela no se la lleva
      deck.classList.add("is-stacked");
      root.classList.add("is-leaving");
      const brand = document.querySelector(".brand__mark");
      await toss(card, brand.offsetWidth ? brand : document.querySelector(".nav__link[aria-current] .icon"));
      if (root.classList.contains("is-leaving")) root.hidden = true;
      card.reset();
    },
  };
}

// La marca: la K en una carta y el punto que la completa
function mark() {
  const svg = document.createElementNS(SVG, "svg");
  for (const [key, value] of Object.entries({ class: "login__mark", viewBox: "0 0 64 64", "aria-hidden": "true" })) svg.setAttribute(key, value);
  const letter = document.createElementNS(SVG, "use");
  letter.setAttribute("href", "icon.svg#mark");
  const dot = document.createElementNS(SVG, "circle");
  for (const [key, value] of Object.entries({ cx: 49.2, cy: 14.5, r: 7.3 })) dot.setAttribute(key, value);
  svg.append(letter, dot);
  return svg;
}
