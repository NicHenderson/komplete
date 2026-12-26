import { el } from "../lib/dom.js";
import { formatScore } from "../lib/score.js";
import { normalizeTitle } from "../lib/backup.js";
import { genreLabel, platformLabel } from "../lib/genres.js";
import { fetchFinishedDates, fetchRows } from "../api/views.js";
import { openAdd } from "../ui/add.js";
import { coverArt } from "../ui/cover.js";
import { dateSpan } from "../ui/dates.js";
import { dropdown } from "../ui/dropdown.js";
import { viewHead } from "../ui/head.js";
import { icon } from "../ui/icons.js";
import { enter, fade, reflow } from "../ui/motion.js";
import { rememberGames } from "./game.js";

const byDate = (a, b) => (a.last_ended_at < b.last_ended_at ? -1 : a.last_ended_at > b.last_ended_at ? 1 : 0);
// Sin nota siempre al final, tanto en «mejor» como en «peor»
const byScore = (direction) => (a, b) => {
  if (a.last_score == null || b.last_score == null) return (a.last_score == null) - (b.last_score == null);
  return (a.last_score - b.last_score) * direction;
};

const SORTS = {
  recent: { label: "Más reciente", icon: "clock", why: "El último que terminaste", compare: (a, b) => byDate(b, a) },
  oldest: { label: "Más antiguo", icon: "history", why: "El primero que terminaste", compare: byDate },
  best: { label: "Mejor puntuación", icon: "trendUp", why: "Tu mejor nota", compare: byScore(-1) },
  worst: { label: "Peor puntuación", icon: "trendDown", why: "Tu peor nota", compare: byScore(1) },
  title: { label: "Título (A–Z)", icon: "az", why: "El primero de la A a la Z", compare: () => 0 },
};

const FILTERS = [
  { key: "year", label: "Año de término", all: "Todos", values: (r) => r.finished_years, text: (v) => v },
  { key: "genre", label: "Género", all: "Todos", values: (r) => r.genres ?? [], text: genreLabel },
  { key: "platform", label: "Plataforma", all: "Todas", values: (r) => r.platforms ?? [], text: platformLabel },
];

// Por qué va destacado el primero: depende del orden y, si hay filtros, de entre cuáles es el primero
const words = new Intl.ListFormat("es", { type: "conjunction" });
function reason(row) {
  const { icon: name, why } = SORTS[state.sort];
  const unrated = (state.sort === "best" || state.sort === "worst") && row.last_score == null;
  const [year, ...kinds] = FILTERS;
  const among = [...kinds, year].filter((f) => state[f.key]).map((f) => (f.key === "genre" ? f.text(state[f.key]).toLocaleLowerCase("es") : f.text(state[f.key])));
  return [icon(name, 16), el("span", {}, `${unrated ? "Todavía sin nota" : why}${among.length ? `, entre los de ${words.format(among)}` : ""}`)];
}

const CLEAR = { q: "", year: "", genre: "", platform: "" };
// Dura lo que la página: al volver a la vista siguen los mismos filtros
const state = { ...CLEAR, sort: "recent" };

const games = (n) => `${n} ${n === 1 ? "juego" : "juegos"}`;

export async function finishedView(root, view) {
  const head = viewHead(view, { add: true });
  const shelf = el("section", { class: "shelf", "aria-label": "Juegos terminados", "aria-busy": "true" }, skeleton());
  root.replaceChildren(head.node, shelf);

  let rows;
  try {
    rows = await load(view);
  } catch (err) {
    if (!shelf.isConnected) return;
    shelf.removeAttribute("aria-busy");
    shelf.replaceChildren(blank("No se pudieron cargar tus juegos", err.message,
      el("button", { type: "button", class: "btn", onclick: () => finishedView(root, view) }, "Reintentar")));
    return;
  }
  if (!shelf.isConnected) return; // se cambió de vista mientras cargaba

  mounted = { shelf, view, head };
  shelf.removeAttribute("aria-busy");
  fill(mounted, rows);
}

function fill(place, rows) {
  const { shelf, head } = place;
  head.setTotal(rows.reduce((sum, r) => sum + r.times_finished, 0)); // partidas, no juegos: igual que el menú
  if (!rows.length) {
    place.update = null;
    shelf.replaceChildren(blank("Aquí van los juegos que termines",
      "Cuando marques una partida como terminada aparecerá en esta lista. También puedes agregar los que ya terminaste.",
      el("button", { type: "button", class: "btn is-primary", onclick: () => openAdd("finished") }, icon("plus"), "Agregar juego")));
    return;
  }
  if (place.update) place.update(rows);
  else place.update = catalog(shelf, rows);
}

// Filas de v_finished_games más todos los años en que se terminó cada juego, no solo el último
let mounted = null;
export async function forgetFinished() {
  // Se evaluó desde la ficha con la lista debajo: al cerrarla ya tiene la nota nueva
  if (!mounted?.shelf.isConnected) return;
  const rows = await load(mounted.view).catch(() => null);
  if (rows && mounted.shelf.isConnected) fill(mounted, rows);
}

async function load(view) {
  const [rows, dates] = await Promise.all([fetchRows(view), fetchFinishedDates()]);
  const years = Map.groupBy(dates, (d) => d.game_id);
  const games = rows.map((row) => ({
    ...row,
    finished_years: [...new Set((years.get(row.game_id) ?? []).map((d) => d.ended_at.slice(0, 4)))],
  }));
  rememberGames(games);
  return games;
}

function catalog(shelf, rows) {
  const cards = new Map(); // se reutilizan entre renders: las portadas no vuelven a cargar
  const list = el("ul", { class: "grid" });
  const none = el("div", { hidden: true });
  let { node, sync } = controls(rows, render);

  function render(animate = false) {
    const query = normalizeTitle(state.q);
    const found = rows
      .filter((r) => !query || normalizeTitle(r.title).includes(query))
      .filter((r) => FILTERS.every((f) => !state[f.key] || f.values(r).includes(state[f.key])))
      .sort((a, b) => SORTS[state.sort].compare(a, b) || a.title.localeCompare(b.title, "es"));
    const filtered = Boolean(query || FILTERS.some((f) => state[f.key]));

    const nodes = found.map((row, i) => {
      // Mientras se busca por nombre, la lista cambia con cada letra: ahí no se destaca ninguno
      const lead = i === 0 && !query && (!filtered || found.length > 1);
      const key = `${row.game_id}${lead ? "-lead" : ""}`;
      if (!cards.has(key)) cards.set(key, lead ? leadCard(row) : card(row));
      const node = cards.get(key);
      if (lead) node.querySelector(".lead__why").replaceChildren(...reason(row));
      return node;
    });
    const update = () => list.replaceChildren(...nodes);
    if (animate) reflow(list, update);
    else update();

    none.hidden = found.length > 0;
    if (!found.length) {
      none.replaceChildren(blank(state.q.trim() ? `No hay juegos que coincidan con «${state.q.trim()}»` : "Ningún juego coincide con esos filtros",
        "Prueba con otro nombre o quita los filtros.",
        el("button", { type: "button", class: "btn", onclick: () => { Object.assign(state, CLEAR); render(true); } }, "Ver todos los juegos")));
    }
    sync(found.length, filtered);
  }

  render();
  shelf.replaceChildren(node, list, none);
  enter(list.children);

  // Cambió algo desde un modal: solo se rehacen las tarjetas distintas, y las demás ocupan su sitio
  let latest = 0;
  return async (fresh) => {
    const mine = ++latest;
    const text = new Map(fresh.map((r) => [r.game_id, JSON.stringify(r)]));
    const old = rows.filter((r) => text.get(r.game_id) !== JSON.stringify(r));
    const covered = Boolean(document.querySelector("dialog[open]:not(.is-closing)"));
    const nodesOf = (r) => [r.game_id, `${r.game_id}-lead`].map((key) => cards.get(key)).filter((n) => n?.isConnected);
    if (!covered) await Promise.all(old.filter((r) => !text.has(r.game_id)).flatMap(nodesOf).map(fade));
    if (mine !== latest) return; // llegó otra lista más nueva mientras tanto
    for (const r of old) { cards.delete(r.game_id); cards.delete(`${r.game_id}-lead`); }
    rows = fresh;
    // Los filtros ofrecen lo que hay en la lista
    const next = controls(rows, render);
    node.replaceWith(next.node);
    ({ node, sync } = next);
    render(!covered);
  };
}

function controls(rows, render) {
  const input = el("input", { type: "search", placeholder: "Buscar por nombre", autocomplete: "off", enterkeyhint: "search", "aria-label": "Buscar por nombre" });
  const wipe = el("button", { type: "button", "aria-label": "Borrar búsqueda", hidden: true }, icon("x", 18));
  // Al escribir, el resultado es inmediato: aquí el movimiento solo estorbaría
  input.addEventListener("input", () => { state.q = input.value; render(); });
  wipe.addEventListener("click", () => { state.q = ""; render(); input.focus(); });

  const badge = el("span", { class: "filters-toggle__count", hidden: true });
  const toggle = el("button", { type: "button", class: "btn filters-toggle", popovertarget: "filters" }, icon("sliders"), "Filtros", badge);
  const show = el("button", { type: "button", class: "btn is-primary", popovertarget: "filters", popovertargetaction: "hide" });
  const reset = el("button", { type: "button", class: "btn", onclick: clearFilters }, "Quitar filtros");
  const form = el("form", { class: "filters", onsubmit: (e) => e.preventDefault() }, FILTERS.map((f) => chipGroup(f, rows)));
  form.addEventListener("change", (e) => { state[e.target.name] = e.target.value; render(true); });
  const panel = el("div", { class: "popover popover--filters", id: "filters", popover: "auto", role: "dialog", "aria-label": "Filtros" },
    form, el("div", { class: "filters__foot" }, reset, show));

  const sort = dropdown({
    id: "sort", label: "Ordenar por",
    options: Object.entries(SORTS).map(([value, { label, icon }]) => ({ value, label, icon })),
    onChange: (value) => { state.sort = value; render(true); },
  });

  const count = el("p", { "aria-live": "polite" });
  const active = el("span", { class: "status__active" });
  const status = el("div", { class: "status" }, count, active);

  function clearFilters() {
    Object.assign(state, CLEAR, { q: state.q });
    render(true);
  }

  function sync(found, filtered) {
    if (input.value !== state.q) input.value = state.q;
    wipe.hidden = !state.q;
    sort.set(state.sort);
    const applied = FILTERS.filter((f) => state[f.key]);
    for (const radio of form.elements) if (radio.name) radio.checked = radio.value === state[radio.name];
    badge.textContent = applied.length;
    badge.hidden = reset.hidden = !applied.length;
    show.textContent = found ? `Ver ${games(found)}` : "Sin resultados";
    count.textContent = filtered ? `${found} de ${games(rows.length)}` : games(rows.length);
    status.classList.toggle("is-filtered", filtered);
    active.replaceChildren(...applied.map((f) => el("button", {
      type: "button", class: "active-filter", "aria-label": `Quitar filtro ${f.label}: ${f.text(state[f.key])}`,
      onclick: () => { state[f.key] = ""; render(true); toggle.focus({ preventScroll: true }); },
    }, f.text(state[f.key]), icon("x", 15))));
  }

  const node = el("div", { class: "controls", role: "search" },
    el("div", { class: "search" }, icon("search", 18), input, wipe),
    toggle, panel, status, sort.node);
  return { node, sync };
}

function chipGroup(filter, rows) {
  const values = [...new Set(rows.flatMap(filter.values))];
  if (filter.key === "year") values.sort().reverse();
  else values.sort((a, b) => filter.text(a).localeCompare(filter.text(b), "es"));
  return el("fieldset", {}, el("legend", {}, filter.label),
    el("div", { class: "chips" }, [["", filter.all], ...values.map((v) => [v, filter.text(v)])].map(([value, text]) =>
      el("label", { class: "chip" }, el("input", { type: "radio", name: filter.key, value }), el("span", {}, text)))));
}

function cover(row, options) {
  const score = row.last_score != null && formatScore(row.last_score);
  const times = row.times_finished > 1 && `×${row.times_finished}`;
  return el("span", {
    class: `cover${score ? " has-score" : ""}${times ? " has-times" : ""}`,
    style: `--score-chars: ${score.length ?? 0}; --times-chars: ${times.length ?? 0}`,
  },
    coverArt(row.cover_url, row.title, options),
    score && el("span", { class: "notch notch--score" }, el("span", { class: "sr-only" }, "Nota "), score),
    times && el("span", { class: "notch notch--times", "aria-hidden": "true" }, times));
}

const replays = (row) => row.times_finished > 1 && el("span", { class: "sr-only" }, `, terminado ${row.times_finished} veces`);
const link = (row, name) => ({ class: name, href: `#/juego/${row.game_id}`, "data-game": row.game_id });

function card(row) {
  return el("li", {}, el("a", link(row, "card"),
    cover(row, { sizes: "(width >= 900px) 210px, 45vw" }),
    el("span", { class: "card__title" }, row.title, replays(row)),
    el("span", { class: "card__date" }, dateSpan(row.last_started_at, row.last_ended_at))));
}

function leadCard(row) {
  return el("li", { class: "grid__lead" }, el("a", link(row, "card lead"),
    cover(row, { sizes: "(width >= 900px) 250px, 36vw", eager: true }),
    el("span", { class: "lead__text" },
      el("span", { class: "lead__why" }),
      el("span", { class: "lead__title" }, row.title, replays(row)),
      el("span", { class: "lead__dates" }, dateSpan(row.last_started_at, row.last_ended_at)),
      row.last_review?.trim() && el("span", { class: "lead__review" }, row.last_review))));
}

function skeleton() {
  const ghost = () => el("li", { class: "ghost" }, el("span", { class: "cover" }, el("span", { class: "cover__art" })), el("i"), el("i"));
  return el("ul", { class: "grid", "aria-hidden": "true" }, Array.from({ length: 12 }, ghost));
}

function blank(title, text, action) {
  return el("div", { class: "blank" }, el("strong", {}, title), el("p", {}, text), action);
}
