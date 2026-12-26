import { formatDate, today } from "../lib/dates.js";
import { el } from "../lib/dom.js";
import { addDays, sinceText } from "./dates.js";
import { dayPicker } from "./day.js";
import { icon } from "./icons.js";

// La fecha de una partida que se puede corregir: cuándo empezó, si está en curso; cuándo se dejó, si se abandonó.
// El texto es el botón.
export function dateButton(onclick) {
  const text = el("span", {});
  const node = el("button", { type: "button", class: "since", "aria-haspopup": "dialog", onclick }, text, icon("pencil", 16));
  return {
    node,
    show(run, title) {
      const left = run.status === "abandoned";
      text.replaceChildren(...(left ? ["Abandonado el ", el("strong", {}, formatDate(run.ended_at))] : [sinceText(run)]));
      node.setAttribute("aria-label", `${text.textContent}. Cambiar la fecha ${left ? "en que abandonaste" : "de inicio de"} ${title}`);
    },
  };
}

// Entre que acabó la partida anterior y hoy, o el día en que acabó esta. Si estuvo en pausa, esos días tienen que caber
export function startLimits(run, runs, until = today()) {
  const before = runs.filter((r) => r.run_number < run.run_number && r.ended_at).sort((a, b) => b.ended_at.localeCompare(a.ended_at))[0];
  const paused = run.paused_days ?? 0;
  return {
    min: before?.ended_at ?? null,
    max: addDays(until, -paused),
    note: paused ? pauseNote(paused) : before ? `La Partida ${before.run_number} acabó el ${formatDate(before.ended_at)}` : "",
  };
}

// Entre que empezó, contando su pausa, y que empezó la partida siguiente
function endLimits(run, runs) {
  const after = runs.filter((r) => r.run_number > run.run_number && r.started_at).sort((a, b) => a.started_at.localeCompare(b.started_at))[0];
  const paused = run.paused_days ?? 0;
  const next = after && after.started_at < today() ? after : null;
  return {
    min: addDays(run.started_at, paused),
    max: next?.started_at ?? today(),
    note: next ? `La Partida ${next.run_number} empezó el ${formatDate(next.started_at)}` : paused ? pauseNote(paused) : `Empezaste el ${formatDate(run.started_at)}`,
  };
}
const pauseNote = (days) => `Estuvo ${days} ${days === 1 ? "día" : "días"} en pausa`;

// El calendario, uno por pantalla: se ancla al botón que lo abre. Elegir un día ya lo guarda
export function dateSheet(onPick) {
  let run = null;
  let current = null;
  const day = dayPicker({ label: "Día", sheet: true, onPick: (value) => { if (value !== current) onPick(run, value); } });
  return {
    node: day.node,
    open(next, runs, button) {
      run = next;
      const left = run.status === "abandoned";
      current = left ? run.ended_at : run.started_at;
      const limits = (left ? endLimits : startLimits)(run, runs);
      day.node.setAttribute("aria-label", left ? "Día en que la dejaste" : "Día en que empezaste");
      // Una fecha que ya incumplía los límites se enseña sin elegir
      day.reset((limits.min && current < limits.min) || current > limits.max ? null : current, limits);
      day.open(button);
    },
  };
}
