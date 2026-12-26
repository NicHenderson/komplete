import { formatDate, today } from "../lib/dates.js";

const utc = (iso) => Date.UTC(...iso.slice(0, 10).split("-").map((n, i) => Number(n) - (i === 1)));
// En UTC todos los días duran 24 horas: el cambio de hora no descuadra la cuenta
export const daysBetween = (from, to) => Math.round((utc(to) - utc(from)) / 864e5);
export const addDays = (iso, n) => new Date(utc(iso) + n * 864e5).toISOString().slice(0, 10);

// Días de juego, contando el primero y el último. Lo que estuvo abandonada antes de retomarse no cuenta
export const playedDays = ({ started_at, paused_days = 0 }, until = today()) => Math.max(1, daysBetween(started_at, until) + 1 - paused_days);

// La pausa acumulada si se retoma ese día: abandonada en el día 20, al volver va por el 21
export const pauseUntil = ({ ended_at, paused_days = 0 }, day) => paused_days + Math.max(0, daysBetween(ended_at, day) - 1);

// «Desde el 1 feb 2026»
export const sinceText = ({ started_at, paused_days }) => `Desde el ${formatDate(started_at)}${paused_days ? ", con una pausa" : ""}`;

// Cuánto duró una partida: [8, "días"]
export function lasted(run) {
  const days = playedDays(run, run.ended_at);
  return [days, days === 1 ? "día" : "días"];
}

// «Del 20 oct al 28 nov 2026», «Del 1 al 29 jun 2025»: mes y año solo se repiten si cambian
export function dateRange({ status, started_at: from, ended_at: to }) {
  if (!from) return "Sin fecha de inicio";
  if (!to) return `${status === "playing" ? "Desde el" : ""} ${formatDate(from)}`.trim();
  if (from === to) return formatDate(to);
  return `Del ${shortStart(from, to)} al ${formatDate(to)}`;
}

// Lo mismo donde hay poco sitio: «20 oct – 28 nov 2026»
export function dateSpan(from, to) {
  if (!from || from === to) return formatDate(to);
  return `${shortStart(from, to)} – ${formatDate(to)}`;
}

function shortStart(from, to) {
  if (from.slice(0, 7) === to.slice(0, 7)) return String(Number(from.slice(8, 10)));
  const start = formatDate(from);
  return from.slice(0, 4) === to.slice(0, 4) ? start.replace(/ \d{4}$/, "") : start;
}
