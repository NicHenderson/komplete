import { el } from "../lib/dom.js";
import { formatTenths } from "../lib/score.js";

const RADIUS = 42;
const LENGTH = 2 * Math.PI * RADIUS;
const SVG = "http://www.w3.org/2000/svg";

// Una nota con su anillo y su color. Sin nota queda solo el hueco. `weight: false` quita el porcentaje
export function dial({ key, label, weight }, tenths, { weight: weighted = true } = {}) {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("aria-hidden", "true");
  for (const part of ["track", "value"]) {
    if (part === "value" && tenths == null) continue;
    const ring = document.createElementNS(SVG, "circle");
    for (const [k, v] of Object.entries({ class: `dial__${part}`, cx: 50, cy: 50, r: RADIUS })) ring.setAttribute(k, v);
    if (part === "value") {
      ring.setAttribute("stroke-dasharray", LENGTH);
      ring.style.setProperty("--rest", LENGTH * (1 - tenths / 100));
      ring.style.setProperty("--all", LENGTH);
    }
    svg.append(ring);
  }
  return el("li", { class: `dial dial--${key}${tenths == null ? " is-empty" : ""}` },
    el("span", { class: "dial__ring" }, svg, el("strong", {}, tenths == null ? "–" : formatTenths(tenths))),
    el("span", { class: "dial__label" }, label), weighted && el("span", { class: "dial__weight" }, `${weight}%`));
}
