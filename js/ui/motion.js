const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";

// Con teclado no se anima: CSS y JS leen el mismo atributo
export function trackInput() {
  const root = document.documentElement;
  addEventListener("keydown", () => { root.dataset.input = "keyboard"; }, true);
  addEventListener("pointerdown", () => { root.dataset.input = "pointer"; }, true);
}

const instant = () => document.documentElement.dataset.input === "keyboard";
const visible = (r) => r.bottom > 0 && r.top < innerHeight;

// Aplica `update` y desliza cada elemento desde donde estaba. Se puede interrumpir:
// las posiciones de partida se leen con la animación anterior todavía en curso.
export function reflow(list, update) {
  if (instant()) return update();
  const before = new Map([...list.children].map((n) => [n, n.getBoundingClientRect()]));
  update();
  for (const node of list.children) for (const a of node.getAnimations()) a.cancel();

  // Primero todas las lecturas y después las animaciones, para no recalcular el diseño por elemento
  const after = [...list.children].map((n) => [n, n.getBoundingClientRect()]);
  for (const [node, to] of after) {
    if (!visible(to)) continue;
    const from = before.get(node);
    if (from && visible(from) && !reduced.matches) {
      const x = from.left - to.left;
      const y = from.top - to.top;
      if (x || y) node.animate({ translate: [`${x}px ${y}px`, "0 0"] }, { duration: 280, easing: EASE_OUT });
    } else if (!from || !visible(from)) {
      appear(node);
    }
  }
}

function appear(node, delay = 0) {
  const frames = reduced.matches ? { opacity: [0, 1] } : { opacity: [0, 1], scale: [0.96, 1] };
  node.animate(frames, { duration: 220, delay, easing: EASE_OUT, fill: "backwards" });
}

// Primera aparición del contenido, al reemplazar el esqueleto: solo lo que se ve, en cascada corta
export function enter(nodes) {
  [...nodes].filter((n) => visible(n.getBoundingClientRect())).forEach((n, i) => appear(n, Math.min(i * 30, 210)));
}

// Lo que se va: se apaga en su sitio antes de que los demás ocupen el hueco
export function fade(node) {
  if (instant()) return Promise.resolve();
  const frames = reduced.matches ? { opacity: [1, 0] } : { opacity: [1, 0], scale: [1, 0.97] };
  return node.animate(frames, { duration: 170, easing: EASE_OUT }).finished.catch(() => {});
}

// La portada salta de su panel a la vista donde queda: se alza hacia ti, y se va haciendo pequeña mientras cae en el
// icono. Ejes con curvas distintas: el camino es un arco. Una portada pequeña se alza más, para que se note.
export function toss(cover, target) {
  if (instant() || reduced.matches || !target) return Promise.resolve();
  const from = cover.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  if (!visible(from)) return Promise.resolve();
  const { outer, inner, copy, tilt } = loosen(cover, from);
  const x = to.left + to.width / 2 - from.left - from.width / 2;
  const y = to.top + to.height / 2 - from.top - from.height / 2;
  const small = 22 / cover.offsetWidth; // el ancho del icono que la recibe
  const lift = cover.offsetWidth < 150 ? 1.32 : 1.08;
  const duration = 700;
  outer.animate({ translate: ["0 0", `${x}px 0`] }, { duration, easing: "cubic-bezier(0.65, 0, 0.35, 1)", fill: "forwards" });
  copy.animate([
    { scale: 1, rotate: tilt, opacity: 1, offset: 0, easing: EASE_OUT },
    { scale: lift, rotate: "5deg", opacity: 1, offset: 0.26, easing: "cubic-bezier(0.55, 0, 0.45, 1)" },
    { scale: small * 1.6, rotate: "-12deg", opacity: 1, offset: 0.9 },
    { scale: small, rotate: "-14deg", opacity: 0, offset: 1 },
  ], { duration, fill: "forwards" });
  return inner.animate({ translate: ["0 0", `0 ${y}px`] }, { duration, easing: "cubic-bezier(0.5, -0.25, 0.6, 1)", fill: "forwards" })
    .finished.catch(() => {}).then(() => { outer.remove(); cover.style.visibility = ""; });
}

// Una copia de la portada, suelta por encima de todo, en el mismo sitio
function loosen(cover, from) {
  const turn = getComputedStyle(cover).rotate;
  const tilt = turn === "none" ? "0deg" : turn;
  const inner = document.createElement("div");
  const copy = cover.cloneNode(true);
  inner.append(copy);
  const outer = document.createElement("div");
  outer.className = "tossed";
  outer.setAttribute("aria-hidden", "true");
  // Una portada inclinada ocupa un recuadro mayor que ella: se coloca por su centro
  Object.assign(outer.style, {
    left: `${from.left + (from.width - cover.offsetWidth) / 2}px`,
    top: `${from.top + (from.height - cover.offsetHeight) / 2}px`,
    width: `${cover.offsetWidth}px`,
  });
  outer.append(inner);
  outer.popover = "manual"; // por encima también de un modal que se está cerrando
  document.body.append(outer);
  outer.showPopover();
  cover.style.visibility = "hidden";
  return { outer, inner, copy, tilt };
}

// Eliminado: la portada se suelta y cae fuera de la pantalla. Acelera porque pesa; es lo único de la app que lo hace
const FALL = "cubic-bezier(0.5, 0, 0.85, 0.55)";
export function drop(cover) {
  const from = cover.getBoundingClientRect();
  if (instant() || reduced.matches || !visible(from)) return Promise.resolve();
  const { outer, inner, copy, tilt } = loosen(cover, from);
  const duration = 620;
  copy.animate([{ rotate: tilt, offset: 0, easing: EASE_OUT }, { rotate: `calc(${tilt} - 3deg)`, offset: 0.24, easing: FALL }, { rotate: `calc(${tilt} + 22deg)`, offset: 1 }], { duration, fill: "forwards" });
  return inner.animate([
    { translate: "0 0", offset: 0, easing: EASE_OUT },
    { translate: "0 -16px", offset: 0.24, easing: FALL },
    { translate: `28px ${innerHeight - from.top + from.height * 0.3}px`, offset: 1 },
  ], { duration, fill: "forwards" }).finished.catch(() => {}).then(() => outer.remove());
}

// Lo mismo con una carta de la baraja, que se queda en su sitio de la ficha: cae y se apaga antes de salir
export function dropCard(card) {
  if (instant()) return Promise.resolve();
  const options = { duration: reduced.matches ? 180 : 380, fill: "forwards" };
  const frames = reduced.matches ? { opacity: [1, 0] } : [
    { translate: "0 0", rotate: "0deg", opacity: 1, offset: 0, easing: EASE_OUT },
    { translate: "0 -12px", rotate: "-1.5deg", opacity: 1, offset: 0.28, easing: FALL },
    { translate: "14px 62%", rotate: "9deg", opacity: 0, offset: 1 },
  ];
  return card.animate(frames, options).finished.catch(() => {});
}

// Un número que cambia: el nuevo entra desde abajo si sube, desde arriba si baja
export function tick(node, text, up) {
  if (node.textContent === text) return;
  node.textContent = text;
  if (instant() || !node.isConnected) return;
  node.animate(reduced.matches ? { opacity: [0, 1] } : { translate: [`0 ${up ? "45%" : "-45%"}`, "0 0"], opacity: [0, 1] }, { duration: 260, easing: EASE_OUT });
}

// La composición cambia alrededor de `node`: se desliza y ajusta su tamaño hasta el sitio nuevo, y `rest` aparece.
export function morph(node, rest, update) {
  const before = node.getBoundingClientRect();
  const width = node.offsetWidth;
  update();
  if (instant()) return;
  for (const n of rest) n.animate({ opacity: [0, 1] }, { duration: 260, easing: "ease" });
  const after = node.getBoundingClientRect();
  if (reduced.matches || !width || !visible(after)) return;
  const x = before.x + before.width / 2 - after.x - after.width / 2;
  const y = before.y + before.height / 2 - after.y - after.height / 2;
  node.animate({ translate: [`${x}px ${y}px`, "0 0"], scale: [width / node.offsetWidth, 1] }, { duration: 420, easing: "cubic-bezier(0.32, 0.72, 0, 1)" });
}

// La portada viaja de la tarjeta a la ficha y de vuelta. Devuelve la animación, o null si no toca animar.
export function fly(node, origin, { back = false } = {}) {
  if (instant()) return null;
  const box = origin?.getBoundingClientRect();
  if (reduced.matches || !box || !visible(box)) return node.animate({ opacity: back ? [1, 0] : [0, 1] }, { duration: 180, easing: "ease", fill: "both" });
  // Si se cierra a mitad del viaje, sale desde donde va
  const now = getComputedStyle(node);
  const current = { translate: now.translate, scale: now.scale, rotate: now.rotate };
  for (const a of node.getAnimations()) a.cancel();
  const home = { x: 0, y: 0, width: node.offsetWidth, height: node.offsetHeight };
  for (let n = node; n; n = n.offsetParent) { home.x += n.offsetLeft - (n.offsetParent?.scrollLeft ?? 0); home.y += n.offsetTop - (n.offsetParent?.scrollTop ?? 0); }
  const turn = getComputedStyle(origin).rotate;
  const tilted = turn !== "none"; // inclinado, su recuadro mide más que él
  const away = {
    translate: `${box.x + box.width / 2 - home.x - home.width / 2}px ${box.y + box.height / 2 - home.y - home.height / 2}px`,
    scale: String((tilted ? origin.offsetWidth : box.width) / home.width),
    rotate: tilted ? turn : "0deg",
  };
  const frames = back ? [current, away] : [away, {}];
  return node.animate(frames, { duration: back ? 300 : 460, easing: "cubic-bezier(0.32, 0.72, 0, 1)", fill: back ? "forwards" : "none" });
}
