// Pulsar fuera de un modal lo cierra. Solo cuenta un clic que empieza y termina fuera, sin arrastrar:
// seleccionar texto y soltar fuera, o deslizar una carta, no lo cierran.
export function onOutside(node, inside, run) {
  let press = null;
  const outside = (e) => !e.target.closest(inside) && e.clientX < node.clientWidth; // ni su barra de desplazamiento
  node.addEventListener("pointerdown", (e) => {
    // Con un menú abierto encima, ese clic es para cerrar el menú
    press = outside(e) && !document.querySelector('[popover="auto"]:popover-open') ? { x: e.clientX, y: e.clientY } : null;
  }, true);
  node.addEventListener("click", (e) => {
    const still = press && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 8;
    press = null;
    if (still && outside(e)) run();
  });
}
