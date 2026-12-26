import { addGame, deletePlaythrough, searchIgdb } from "../api/games.js";
import { fetchLibrary } from "../api/views.js";
import { normalizeTitle } from "../lib/backup.js";
import { formatDate, today } from "../lib/dates.js";
import { el, isHttpUrl } from "../lib/dom.js";
import { VIEWS } from "../views.js";
import { coverArt, titleSize } from "./cover.js";
import { daysBetween } from "./dates.js";
import { dayPicker } from "./day.js";
import { describe } from "./describe.js";
import { openEvaluation } from "./evaluation.js";
import { icon } from "./icons.js";
import { paintLight } from "./light.js";
import { toss } from "./motion.js";
import { wave } from "./nav.js";
import { onOutside } from "./outside.js";
import { createReel } from "./reel.js";
import { dismissToast, toast } from "./toast.js";

const STATUS = { backlog: "want_to_play", playing: "playing", finished: "finished" };
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Agregar juego a una vista. Los resultados son una baraja: se elige pasándola. Según la vista, después pide las
// fechas. Al terminar vuelve al buscador vacío, para seguir con el siguiente.
export function openAdd(viewId) {
  if (document.querySelector(".add")) return;
  const view = VIEWS.find((v) => v.id === viewId);
  const status = STATUS[viewId];

  let library = [];
  let results = [];
  let item = null; // el juego del frente
  let state = "blank"; // blank | busy | results | none | error
  let step = null; // el paso abierto sobre la baraja
  let added = 0;
  let saving = false;
  let closing = false;

  // Buscador y baraja -----------------------------------------------------------

  const destination = icon(view.icon, 20);
  const total = el("span", { class: "add__total", hidden: true });
  // No es `search`: ahí Escape borra el texto en vez de cerrar
  const input = el("input", { type: "text", inputmode: "search", placeholder: "Escribe el nombre de un juego", autocomplete: "off", autocapitalize: "none", spellcheck: "false", enterkeyhint: "search", "aria-label": "Buscar un juego" });
  const title = el("h2", { class: "add__title" });
  const facts = el("p", { class: "add__facts" });
  const note = el("p", { class: "add__note" });
  const words = el("div", { class: "add__words" }, title, facts, note);
  const spoken = el("p", { class: "sr-only", "aria-live": "polite" });
  const hint = el("p", { class: "add__hint" });
  const again = el("button", { type: "button", class: "btn", onclick: () => { input.focus({ preventScroll: true }); search(input.value.trim(), true); } }, "Reintentar");
  const choose = el("button", { type: "button", class: "btn is-primary add__pick", onclick: () => pick() }, icon("check", 20), viewId === "backlog" ? "Agregar" : "Es este");
  const byHand = el("button", { type: "button", class: "link", onclick: () => writeByHand() }, "No está, lo escribo a mano");

  const reel = createReel({
    onIndex(i) { show(results[i]); reel.refocus(); },
    onMove({ frac, shown }) {
      // El texto va con la carta: se apaga a medio camino, que es cuando cambia
      words.style.opacity = (shown * Math.max(0, 1 - Math.abs(frac) * 2.3)).toFixed(3);
      words.style.transform = `translate3d(${(-frac * 70).toFixed(1)}px, 0, 0)`;
    },
    onPick: () => pick(),
  });

  const panel = el("div", { class: "add__step" });
  const deck = el("div", { class: "add__deck" },
    el("label", { class: "add__search" }, icon("search", 20), input),
    reel.node,
    el("div", { class: "add__below" }, words, el("div", { class: "add__blank" }, hint, again)),
    el("div", { class: "add__foot" }, choose, byHand));
  const node = el("dialog", { class: "add", "aria-label": `Agregar juego a ${view.label}` },
    el("header", { class: "add__head" },
      el("p", { class: "add__where" }, destination, el("span", {}, `Agregar a ${view.label}`), total),
      el("button", { type: "button", class: "btn is-square", "aria-label": "Cerrar", onclick: () => close() }, icon("x", 20))),
    deck, panel, spoken);

  const runsOf = (g) => library.filter((r) => (g.igdb_id ? r.igdb_id === g.igdb_id : !r.igdb_id && normalizeTitle(r.title) === normalizeTitle(g.title)));
  const nextRun = (g) => Math.max(0, ...runsOf(g).map((r) => r.run_number)) + 1;
  // Solo puede haber una partida activa por juego
  function taken(g) {
    const active = runsOf(g).find((r) => r.status === "playing" || r.status === "want_to_play");
    if (!active || status === "finished") return null;
    return active.status === "playing" ? "Ya lo estás jugando." : "Ya está en Quiero jugar.";
  }

  function show(game) {
    item = game;
    if (!game) return;
    title.textContent = game.title;
    title.dataset.size = titleSize(game.title);
    facts.textContent = describe(game);
    const busy = taken(game);
    note.textContent = busy ?? (runsOf(game).length ? `Ya lo tienes: sería la Partida ${nextRun(game)}.` : "");
    choose.setAttribute("aria-disabled", Boolean(busy));
    spoken.textContent = [game.title, game.release_year, note.textContent].filter(Boolean).join(", ");
    light(game.cover_url);
  }

  // La luz de la carta del frente. Espera a que la baraja se pare un poco: pasando rápido no se pinta cada una
  let lighting = 0;
  let lit = null;
  function light(url) {
    clearTimeout(lighting);
    lighting = setTimeout(async () => {
      const old = lit;
      lit = null;
      if (isHttpUrl(url)) {
        const canvas = el("canvas", { class: "add__light", width: 1, height: 1, "aria-hidden": "true" });
        lit = canvas;
        node.prepend(canvas);
        canvas.getBoundingClientRect();
        await paintLight(canvas, url, { size: [190, 120], alpha: 0.46, saturate: 1.5 });
      }
      old?.classList.remove("is-lit");
      setTimeout(() => old?.remove(), 600);
    }, 110);
  }

  function become(next, text = "") {
    state = next;
    node.dataset.state = next;
    if (text) hint.textContent = text;
    again.hidden = next !== "error";
    choose.inert = next !== "results";
  }

  // Buscar ----------------------------------------------------------------------

  const answers = new Map(); // volver a una búsqueda anterior no la repite
  let token = 0;
  let timer = 0;
  let asked = "";

  input.addEventListener("input", () => {
    const query = input.value.trim();
    clearTimeout(timer);
    if (query.length < 2) { token++; asked = ""; blank(); return; }
    if (query === asked) return;
    timer = setTimeout(() => search(query), answers.has(query) ? 60 : 280);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const query = input.value.trim();
      if (state === "results" && query === asked) pick();
      else if (query.length >= 2) { clearTimeout(timer); search(query); }
    } else if (e.key === "ArrowDown" && state === "results") {
      e.preventDefault();
      reel.focus();
    }
  });

  function blank() {
    results = [];
    item = null;
    light(null);
    become("blank", "¿Qué juego buscas?");
    reel.rest();
  }

  async function search(query, force = false) {
    if (query === asked && !force) return;
    asked = query;
    const mine = ++token;
    become("busy");
    reel.shuffle();
    // Una respuesta rápida no llega a decir que está buscando
    const slow = setTimeout(() => { if (mine === token) hint.textContent = "Buscando…"; node.classList.add("is-slow"); }, 350);
    const gathered = wait(calm() ? 0 : 340);
    let list = null;
    let problem = "";
    try {
      list = answers.get(query) ?? (await searchIgdb(query)).map(({ year, ...g }) => ({ ...g, release_year: year, source: "igdb" }));
      answers.set(query, list);
      // Las portadas de delante llegan antes de repartir: ninguna carta sale en blanco
      await Promise.race([Promise.all([...list.slice(0, 3), ...list.slice(-2)].map(ready)), wait(900)]);
    } catch (err) {
      problem = err.message;
      list = null;
    }
    await gathered;
    clearTimeout(slow);
    if (mine !== token || closing) return;
    node.classList.remove("is-slow");
    if (!list) { asked = ""; light(null); reel.fold(); become("error", problem); return; }
    if (!list.length) { results = []; item = null; light(null); reel.fold(); become("none", `No encontré «${query}»`); spoken.textContent = hint.textContent; return; }
    results = list;
    become("results");
    if (matchMedia("(width < 900px)").matches) dismissToast(); // ahí van los botones
    reel.deal(list.map((g) => ({ ...g, chip: runsOf(g).length ? "Ya lo tienes" : null })));
  }

  function ready({ cover_url: url }) {
    if (!isHttpUrl(url)) return null;
    const img = new Image();
    img.src = url.replace("/t_cover_big/", "/t_cover_big_2x/");
    return img.decode().catch(() => {});
  }

  // Elegir ----------------------------------------------------------------------

  function pick() {
    if (state !== "results" || !item || saving || step) return;
    if (choose.getAttribute("aria-disabled") === "true") {
      if (!calm()) note.animate({ translate: ["0 0", "-6px 0", "5px 0", "-3px 0", "0 0"] }, { duration: 300, easing: "ease-out" });
      return;
    }
    ask(item);
  }

  // Quiero jugar no pide nada más
  function ask(game) {
    if (status === "want_to_play") { save(game, { status }); return; }
    open(status === "playing" ? startStep(game) : finishedStep(game));
  }

  function open(next) {
    step?.node.remove();
    step = next;
    panel.replaceChildren(next.node);
    node.classList.add("is-picked");
    deck.inert = true;
    node.scrollTop = 0;
    reel.take(next.slot);
    next.focus();
  }

  function back() {
    step = null;
    node.classList.remove("is-picked");
    deck.inert = false;
    reel.giveBack();
  }

  // Cada paso: a un lado el hueco donde cae la carta, al otro lo que se pregunta
  function frame(game, body, actions, focus) {
    const slot = el("div", { class: "add__slot" });
    const problem = el("p", { class: "add__problem", role: "alert" });
    const heading = el("h2", { class: "add__title", "data-size": titleSize(game.title) }, game.title);
    const form = el("form", { class: "add__form", novalidate: true }, body, problem, el("div", { class: "add__actions" }, actions));
    return { slot, form, problem, heading, focus, node: el("div", { class: "add__pair" }, slot, el("div", { class: "add__name" }, heading, el("p", { class: "add__facts" }, describe(game)), !game.blank && runsOf(game).length > 0 && el("p", { class: "add__note" }, `Será la Partida ${nextRun(game)}.`)), form) };
  }
  const backButton = (text = "Volver a la baraja") => el("button", { type: "button", class: "link add__back", onclick: () => back() }, text);

  // Jugando: desde qué día, igual que al volver a jugar
  function startStep(game) {
    const until = runsOf(game).reduce((max, r) => (r.ended_at > max ? r.ended_at : max), "");
    const count = el("strong", { class: "path__day" });
    const since = el("p", {});
    const day = dayPicker({
      label: "Día en que empezaste", inline: true,
      onChange(value) {
        count.textContent = `Día ${daysBetween(value, today()) + 1}`;
        since.textContent = value === today() ? "Empiezas hoy" : `Desde el ${formatDate(value)}`;
      },
    });
    day.reset(today(), { min: until || null, max: today(), note: until ? `La anterior llegó hasta el ${formatDate(until)}` : "" });
    const it = frame(game, [el("div", { class: "add__count" }, count, since), day.node],
      [el("button", { type: "submit", class: "btn is-primary" }, icon("play", 18), "Empezar"), backButton()], () => day.focus());
    it.form.classList.add("is-start");
    it.form.addEventListener("submit", (e) => { e.preventDefault(); save(game, { status, startedAt: day.value }); });
    return it;
  }

  // Terminados: las dos fechas, sin suponer ninguna. Luego, evaluar ahora o dejarlo en Por reseñar
  function finishedStep(game) {
    const took = el("p", { class: "add__took", "aria-live": "polite" });
    const started = dayPicker({ label: "Empezado", onChange: sync });
    const ended = dayPicker({ label: "Terminado", onChange: sync });
    function sync() {
      const [a, b] = [started.value, ended.value];
      took.textContent = a && b ? (a === b ? "Lo terminaste en un día" : `Te llevó ${daysBetween(a, b) + 1} días`) : "";
      it.problem.textContent = "";
    }
    // Cada fecha limita a la otra
    const limits = () => {
      started.reset(started.value, { max: ended.value ?? today(), note: ended.value ? `Terminaste el ${formatDate(ended.value)}` : "" });
      ended.reset(ended.value, { min: started.value, max: today() });
    };
    const it = frame(game, [el("div", { class: "add__days" }, started.node, ended.node), took],
      [el("button", { type: "submit", class: "btn is-primary" }, icon("pencil", 18), "Agregar y evaluar"),
        el("button", { type: "button", class: "btn", onclick: () => submit(false) }, icon("plus", 18), "Solo agregar"), backButton()],
      () => started.focus());
    for (const day of [started, ended]) day.node.addEventListener("beforetoggle", (e) => { if (e.newState === "open") limits(); }, true);
    started.reset(null, { max: today() });
    ended.reset(null, { max: today() });

    function submit(evaluate) {
      const missing = [started, ended].find((d) => !d.value);
      if (missing) {
        it.problem.textContent = missing === started ? "Elige qué día lo empezaste." : "Elige qué día lo terminaste.";
        missing.focus();
        return;
      }
      const dates = { startedAt: started.value, endedAt: ended.value };
      if (evaluate) rate(game, dates);
      else save(game, { status, ...dates });
    }
    it.form.addEventListener("submit", (e) => { e.preventDefault(); submit(true); });
    return it;
  }

  function rate(game, { startedAt, endedAt }) {
    let run = null;
    openEvaluation({
      game,
      run: { id: `nuevo-${game.igdb_id ?? normalizeTitle(game.title)}`, run_number: nextRun(game), status: "finished", started_at: startedAt, ended_at: endedAt },
      from: reel.front,
      over: true,
      save: async (values) => { run = await addGame(game, { status, startedAt, endedAt: values.endedAt, scores: values.scores, review: values.review }); },
      onClose: ({ saved, cover, closed }) => { if (saved) landed(game, run, cover, closed); },
    });
  }

  // A mano: la carta se va escribiendo a la vez
  function writeByHand() {
    if (saving) return;
    const before = state === "results" ? results : null;
    clearTimeout(timer);
    token++;
    const name = el("input", { class: "add__input", id: "add-title", maxlength: 200, autocomplete: "off", required: true, value: state === "results" ? "" : input.value.trim() });
    const url = el("input", { class: "add__input", id: "add-cover", type: "url", placeholder: "https://…", autocomplete: "off", spellcheck: "false" });
    const year = el("input", { class: "add__input", id: "add-year", inputmode: "numeric", maxlength: 4, autocomplete: "off" });
    const field = (label, control, optional) => el("div", { class: "add__field" }, el("label", { class: "field__label", for: control.id }, label, optional && " ", optional && el("span", {}, "(opcional)")), control);
    const read = () => ({ source: "manual", title: name.value.trim(), cover_url: isHttpUrl(url.value.trim()) ? url.value.trim() : null, release_year: Number(year.value) || null, genres: [], platforms: [], developers: [] });

    results = [read()];
    reel.deal(results);
    become("results");
    const it = frame({ title: "Escríbelo a mano", blank: true }, [field("Título", name), field("Enlace de la portada", url, true), field("Año", year, true)],
      [el("button", { type: "submit", class: "btn is-primary" }, viewId === "backlog" ? [icon("plus", 18), "Agregar"] : ["Continuar", icon("next", 18)]),
        el("button", { type: "button", class: "link add__back", onclick: () => leaveHand() }, "Volver al buscador")],
      () => name.focus({ preventScroll: true }));
    let drawn = 0;
    const draw = () => {
      it.problem.textContent = "";
      clearTimeout(drawn);
      drawn = setTimeout(() => {
        const game = read();
        reel.front?.replaceChildren(coverArt(game.cover_url, game.title || "Tu juego", { sizes: "300px", eager: true }));
        light(game.cover_url);
      }, 160);
    };
    it.form.addEventListener("input", draw);
    it.form.addEventListener("submit", (e) => {
      e.preventDefault();
      const game = read();
      const bad = !game.title ? [name, "Escribe el título."]
        : url.value.trim() && !game.cover_url ? [url, "El enlace debe empezar por https://"]
          : year.value.trim() && !(game.release_year >= 1950 && game.release_year <= 2100) ? [year, "Escribe un año entre 1950 y 2100."]
            : taken(game) ? [name, taken(game)] : null;
      if (bad) { it.problem.textContent = bad[1]; bad[0].focus(); return; }
      // El mismo título escrito a mano es el mismo juego
      const known = runsOf(game)[0];
      if (known) game.game_id = known.game_id;
      results = [game];
      item = game;
      ask(game);
    });
    function leaveHand() {
      back();
      if (before) { results = before; reel.deal(before.map((g) => ({ ...g, chip: runsOf(g).length ? "Ya lo tienes" : null }))); } else { asked = ""; blank(); }
      input.focus({ preventScroll: true });
    }
    open(it);
    draw();
  }

  // Guardar ---------------------------------------------------------------------

  async function save(game, values) {
    if (saving) return;
    saving = true;
    panel.inert = deck.inert = true;
    node.classList.add("is-saving");
    try {
      const run = await addGame(game, values);
      landed(game, run, reel.front, Promise.resolve());
    } catch (err) {
      const text = `No se pudo agregar. ${err.message}`;
      if (step) step.problem.textContent = text;
      else toast(text);
    } finally {
      saving = false;
      panel.inert = false;
      deck.inert = Boolean(step);
      node.classList.remove("is-saving");
    }
  }

  // La portada cae en el destino, arriba, y el buscador queda listo para el siguiente
  async function landed(game, run, cover, closed) {
    dispatchEvent(new CustomEvent("runschange", { detail: "game" }));
    const flight = toss(cover, destination);
    await closed;
    if (step) back();
    input.value = "";
    asked = "";
    blank();
    if (matchMedia("(hover: hover) and (pointer: fine)").matches) input.focus({ preventScroll: true });
    fetchLibrary().then((rows) => { library = rows; }, () => {});
    await flight;
    if (closing) return;
    count(1);
    wave(destination, node);
    toast(`${game.title}${run.run_number > 1 ? `, Partida ${run.run_number},` : ""} está en ${view.label}.`, {
      duration: 6000,
      action: {
        label: "Deshacer",
        run: async () => {
          try { await deletePlaythrough(run.id, run.game_id); } catch (err) { toast(`No se pudo deshacer. ${err.message}`); return; }
          dispatchEvent(new CustomEvent("runschange", { detail: "game" }));
          fetchLibrary().then((rows) => { library = rows; }, () => {});
          count(-1);
        },
      },
    });
  }

  function count(by) {
    added += by;
    total.hidden = !added;
    total.textContent = added === 1 ? "1 agregado" : `${added} agregados`;
  }

  // Cerrar ----------------------------------------------------------------------

  function close() {
    if (closing || saving) return;
    closing = true;
    token++;
    clearTimeout(timer);
    clearTimeout(lighting);
    removeEventListener("hashchange", close);
    node.classList.add("is-closing");
    setTimeout(() => {
      reel.stop();
      node.close();
      node.remove();
      document.querySelector(".view__add")?.focus({ preventScroll: true });
    }, document.documentElement.dataset.input === "keyboard" ? 0 : 220);
  }
  onOutside(node, ".add__head .btn, .add__search, .reel, .add__below, .add__foot, .add__pair, .toast, .popover", close);
  // Con Enter mantenido, la repetición caería en lo que acaba de recibir el foco
  node.addEventListener("keydown", (e) => { if (e.repeat && e.key === "Enter") { e.preventDefault(); e.stopPropagation(); } }, true);
  node.addEventListener("cancel", (e) => { if (e.target === node) { e.preventDefault(); close(); } });
  node.addEventListener("close", () => { if (!closing) close(); });
  addEventListener("hashchange", close);

  document.body.append(node);
  node.showModal();
  node.scrollTop = 0;
  blank();
  input.focus({ preventScroll: true });
  fetchLibrary().then((rows) => { library = rows; if (item && state === "results") show(item); }, () => {});
}
