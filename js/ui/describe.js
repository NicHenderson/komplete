import { genreLabel, platformLabel } from "../lib/genres.js";

const list = new Intl.ListFormat("es", { type: "conjunction" });

// Los datos de un juego en una frase: estudio y año, de qué es y en qué se juega, y cuánto dura
export function describe(game) {
  const parts = [];
  const made = [list.format(game.developers ?? []), game.release_year].filter(Boolean).join(", ");
  if (made) parts.push(made);
  const genres = list.format((game.genres ?? []).map((g) => genreLabel(g).toLocaleLowerCase("es")));
  const names = (game.platforms ?? []).map(platformLabel);
  // Algunos juegos salieron en más de diez plataformas
  const platforms = list.format(names.length > 4 ? [...names.slice(0, 3), `${names.length - 3} más`] : names);
  const what = [genres, platforms && `en ${platforms}`].filter(Boolean).join(" ");
  if (what) parts.push(what[0].toLocaleUpperCase("es") + what.slice(1));
  const hours = Math.round((game.time_to_beat_seconds ?? 0) / 3600);
  if (hours) parts.push(hours === 1 ? "Alrededor de 1 hora" : `Unas ${hours} horas`);
  return parts.map((p) => `${p}.`).join(" ");
}
