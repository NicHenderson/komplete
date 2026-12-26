import { el } from "../lib/dom.js";
import { dateRange, playedDays } from "./dates.js";

const list = new Intl.ListFormat("es", { type: "conjunction" });
const STATES = [["finished", "terminada", "terminadas"], ["abandoned", "abandonada", "abandonadas"], ["playing", "en curso", "en curso"], ["want_to_play", "por empezar", "por empezar"]];

// Lo que escribió el usuario y no se puede volver a pedir a IGDB
const written = (run) => list.format([run.final_score != null && "su nota", run.review?.trim() && "tu reseña", run.abandon_note?.trim() && "el motivo que anotaste"].filter(Boolean));

function onlyRun(run) {
  if (run.status === "want_to_play") return "Sale de Quiero jugar.";
  if (run.status === "playing") return `Se borra la partida en curso, que va por el día ${playedDays(run)}.`;
  const also = written(run);
  return also ? `Se borra con ${also}.` : "Se borra también su partida.";
}

function oneOf(run, runs) {
  const also = written(run);
  const what = run.status === "want_to_play" ? "Por empezar" : run.status === "playing" ? `En curso, va por el día ${playedDays(run)}` : `${dateRange(run)}${also ? `, con ${also}` : ""}`;
  const later = runs.filter((r) => r.run_number > run.run_number);
  const renamed = later.length > 1 ? " Las siguientes bajan un número." : later.length ? ` La Partida ${later[0].run_number} pasa a ser la ${later[0].run_number - 1}.` : "";
  return `${what}.${renamed}`;
}

function whole(runs) {
  const parts = STATES.map(([status, one, many]) => [runs.filter((r) => r.status === status).length, one, many]).filter(([n]) => n);
  if (parts.length === 1) return `Sus ${runs.length} partidas, ${runs.length === 2 ? "las dos" : "todas"} ${parts[0][2]}.`;
  return `Sus ${runs.length} partidas: ${list.format(parts.map(([n, one, many]) => `${n} ${n === 1 ? one : many}`))}.`;
}

// Hoja para eliminar, anclada al botón que la abre. Con varias partidas pregunta cuánto borrar:
// la ficha solo enseña las de su vista, y el juego entero se lleva también las que no se ven.
export function removeSheet({ onRun, onGame }) {
  const title = el("h2", { class: "leave__title", id: "remove-title" });
  const body = el("div", { class: "remove__body" });
  const node = el("div", { class: "popover popover--leave", style: "position-anchor: --remove", id: "remove", popover: "auto", role: "dialog", "aria-labelledby": "remove-title" },
    el("div", { class: "leave remove" }, title, body));

  const act = (run) => () => { node.hidePopover(); run(); };
  // El foco empieza en lo que no borra nada
  const cancel = () => el("button", { type: "button", class: "btn", autofocus: true, onclick: () => node.hidePopover() }, "Cancelar");
  const choice = (name, text, run) => el("button", { type: "button", class: "remove__choice", onclick: act(run) }, el("strong", {}, name), el("span", {}, text));

  return {
    node,
    open({ title: name, run, runs }, button) {
      title.textContent = `Eliminar ${name}`;
      body.replaceChildren(...(runs.length > 1
        ? [choice(`Solo la Partida ${run.run_number}`, oneOf(run, runs), () => onRun(run)), choice("El juego entero", whole(runs), onGame), cancel()]
        : [el("p", {}, onlyRun(runs[0])), el("div", { class: "remove__foot" }, el("button", { type: "button", class: "btn is-primary", onclick: act(onGame) }, "Eliminar"), cancel())]));
      button.style.anchorName = "--remove";
      node.showPopover({ source: button });
    },
  };
}
