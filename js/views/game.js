import { formatDate } from "../lib/dates.js";
import { el, isHttpUrl } from "../lib/dom.js";
import {
  abandonPlaythrough, changeLeft, changeReason, changeStart, completeGameDetails, deletePlaythrough, fetchGameDetail, finishPlaythrough, needsGameDetails, removeGame, removeRun, replay,
  restoreGame, restoreRun, resumePlaythrough, retakePlaythrough, saveEvaluation, startPlaythrough, undoRetake, undoStart,
} from "../api/games.js";
import { openAgain } from "../ui/again.js";
import { coverArt, titleSize } from "../ui/cover.js";
import { lasted, playedDays } from "../ui/dates.js";
import { createDeck } from "../ui/deck.js";
import { describe } from "../ui/describe.js";
import { finalText, isComplete, keepDraft, openEvaluation } from "../ui/evaluation.js";
import { icon } from "../ui/icons.js";
import { leaveSheet } from "../ui/leave.js";
import { paintLight } from "../ui/light.js";
import { drop, dropCard, fly, morph, tick, toss } from "../ui/motion.js";
import { bump, navIcon } from "../ui/nav.js";
import { onOutside } from "../ui/outside.js";
import { reasonButton, reasonSheet } from "../ui/reason.js";
import { removeSheet } from "../ui/remove.js";
import { dateButton, dateSheet } from "../ui/since.js";
import { notBuilt, toast } from "../ui/toast.js";
import { VIEWS } from "../views.js";

// Lo que la lista ya sabe del juego: la ficha abre con portada y título sin esperar a la base
const known = new Map();
export const rememberGames = (rows) => rows.forEach((r) => known.set(r.game_id, r).set(`${r.game_id}/${r.run_number}`, r));

let open = null;

// La ficha va encima de la vista, que sigue viva debajo: al cerrar, la lista está donde estaba.
// `start`: el número de la partida pulsada, donde un juego puede repetirse en la lista
export function showGame(id, { back, label, prefer, start }) {
  if (open?.id === id && open.start === start) return;
  hideGame();
  open = mount(id, { back, label, prefer, start });
}

export function hideGame() {
  open?.close();
  open = null;
}

// Avisa de que cambiaron las partidas. El detalle dice que fue desde aquí: la lista de debajo se rehace
const changed = () => dispatchEvent(new CustomEvent("runschange", { detail: "game" }));

// Cada vista enseña solo sus partidas. Solo Terminados puede tener varias del mismo juego, y ahí van en baraja
const OWN = { backlog: "want_to_play", playing: "playing", finished: "finished", pending: "finished", abandoned: "abandoned" };

const whereIs = (run) => ({ view: run.status === "playing" ? "playing" : "backlog", run_number: run.run_number });
const isActive = (run) => run.status === "playing" || run.status === "want_to_play";

const originOf = (id, run) => document.querySelector(`#main [data-game="${CSS.escape(id)}"]${run ? `[data-run="${run}"]` : ""} .cover`);

function mount(id, { back, label, prefer, start }) {
  const hint = (start && known.get(`${id}/${start}`)) ?? known.get(id);
  const cover = el("div", { class: "game__cover" });
  const mark = el("p", { class: "latest", hidden: true });
  const day = el("p", { class: "game__day" });
  const title = el("h1", { class: "game__title", id: "game-title" });
  const facts = el("p", { class: "game__facts" });
  const since = dateButton(askDate);
  since.node.hidden = true;
  const reason = reasonButton(() => reasons.open(only, title.textContent, reason.node), "game__note");
  const note = reason.node;
  note.hidden = true;
  const actions = el("div", { class: "game__actions" });
  const stage = el("div", { class: "game__stage", "aria-busy": "true" }, el("div", { class: "counter" }), el("div", { class: "deck" }, el("div", { class: "run is-ghost", "data-slot": 0 })));
  const light = el("canvas", { class: "game__light", width: 1, height: 1, "aria-hidden": "true" });
  // La misma luz sin color, para una partida abandonada
  const cold = el("canvas", { class: "game__light is-cold", width: 1, height: 1, "aria-hidden": "true" });

  const node = el("dialog", { class: "game", "aria-labelledby": "game-title" },
    cold, light,
    el("div", { class: "game__body" },
      el("header", { class: "game__bar" },
        el("button", { type: "button", class: "btn is-square", "aria-label": `Volver a ${label}`, onclick: back }, icon("back", 20))),
      el("div", { class: "game__info" }, cover, el("div", { class: "game__text" }, mark, day, title, since.node, facts), note, actions),
      stage));

  let deck = null;
  let closing = false;
  let leaving = false; // se va a Jugando o se eliminó: la portada no vuelve a la lista
  let solo = false; // sin carta: la única partida está en curso (encendida) o abandonada (apagada)
  let off = false;
  let shown = false;
  let only = null;
  let followed = null; // la partida que se abrió: sigue siendo la misma aunque aquí se termine o se abandone
  let repeated = false;
  let everything = null; // todas las partidas del juego, también las que esta vista no enseña
  let loading = null;
  let completing = false;
  let glowing = "";

  const leaveForm = leaveSheet((run, endedAt, note) => settle(run, () => abandonPlaythrough(run.id, endedAt, note), `${run.title} pasó a Abandonados.`));
  const removal = removeSheet({ onRun: (run) => removeOne(run), onGame: () => removeAll() });
  const calendar = dateSheet((run, date) => redate(run, date));
  const reasons = reasonSheet((run, text) => rewrite(run, text));
  node.append(leaveForm.node, removal.node, calendar.node, reasons.node);

  function glow(url) {
    const key = `${solo} ${url}`;
    if (key === glowing || !isHttpUrl(url)) return;
    glowing = key;
    paintLight(light, url, solo ? { size: [190, 120], alpha: 0.46, saturate: 1.5 } : {});
  }
  let chilled = "";
  function chill(url) {
    if (url === chilled || !isHttpUrl(url)) return;
    chilled = url;
    paintLight(cold, url, { size: [190, 120], alpha: 0.3, saturate: 0.1 });
  }

  function head(game) {
    if (title.textContent === game.title) return;
    title.textContent = game.title;
    title.dataset.size = titleSize(game.title);
    cover.replaceChildren(coverArt(game.cover_url, game.title, { sizes: "(width >= 900px) 318px, 92px", eager: true }));
    document.title = `${game.title} · Komplete`;
  }

  function evaluate(game, run) {
    openEvaluation({
      game,
      run,
      runs: everything,
      save: (values) => saveEvaluation(run.id, values),
      onClose: async ({ saved, values, closed }) => {
        await closed;
        if (closing) return;
        if (!saved) return;
        changed();
        await load(run.id);
        toast(isComplete(values) ? "Cambios guardados." : `Guardado. ${values.scores ? "Falta la reseña" : values.review ? "Faltan las notas" : "Faltan las notas y la reseña"}: sigue en Por reseñar.`);
      },
    });
  }

  // Terminar y abandonar no sacan de la ficha: la partida estrena su carta aquí mismo
  function finish(game, run) {
    openEvaluation({
      game,
      run,
      from: cover,
      over: true,
      // La carta nueva se coloca antes de que se vaya la de evaluar: una releva a la otra en el mismo sitio
      save: async (values) => { await finishPlaythrough(run.id, values.endedAt, values); changed(); await load(run.id); },
      onClose: async ({ saved, values, draft, closed }) => {
        if (!saved) return;
        await closed;
        if (closing) return;
        deck?.deck.querySelector('[data-slot="0"]').focus({ preventScroll: true });
        offerUndo(run, isComplete(values) ? `${game.title}, terminado con ${finalText(values.scores)}.` : `${game.title} está en Terminados y en Por reseñar.`,
          () => { if (values.scores || values.review) keepDraft(run.id, { ...draft, endedAt: null }); });
      },
    });
  }

  async function settle(run, write, message) {
    try { await write(); } catch (err) { toast(`No se pudo guardar. ${err.message}`); return; }
    changed();
    await load(run.id);
    offerUndo(run, message);
  }

  function offerUndo(run, message, undone) {
    toast(message, {
      duration: 7000,
      action: {
        label: "Deshacer",
        run: async () => {
          try { await resumePlaythrough(run.id); } catch (err) { toast(`No se pudo deshacer. ${err.message}`); return; }
          undone?.();
          changed();
          if (!closing) load(run.id);
        },
      },
    });
  }

  function paintSolo(game, run, active) {
    since.node.hidden = run.status !== "playing" && run.status !== "abandoned";
    solo = true;
    off = run.status === "abandoned";
    // Que quede claro cuál de las partidas es
    mark.hidden = !(repeated || (off && active) || run.run_number > 1);
    mark.textContent = `Partida ${run.run_number}`;
    node.classList.add("is-solo");
    node.classList.toggle("is-off", off);
    glow(game.cover_url);
    if (off) return paintOff(game, run, active);
    note.hidden = true;
    if (run.status === "want_to_play") return paintWish(game);
    day.textContent = `Día ${playedDays(run)}`;
    since.show(run, game.title);
    facts.textContent = describe(game);
    actions.replaceChildren(
      el("div", { class: "game__row" },
        el("button", { type: "button", class: "btn is-primary", onclick: () => finish(game, run) }, icon("trophy", 18), "Terminar"),
        el("button", { type: "button", class: "btn", "aria-haspopup": "dialog", onclick: (e) => leaveForm.open({ ...run, title: game.title }, e.currentTarget) }, "Abandonar")),
      el("div", { class: "game__row is-quiet" }, trailerButton(), deleteButton()));
  }

  // Corregir el día en que se empezó o, si está abandonada, en que se dejó
  async function askDate() {
    await loading; // sus límites dependen de las otras partidas
    if (closing || !everything) return;
    calendar.open(only, everything, since.node);
  }

  async function redate(run, date) {
    const left = run.status === "abandoned";
    const key = left ? "ended_at" : "started_at";
    const before = run[key];
    const count = () => playedDays(run, left ? run.ended_at : undefined);
    const write = async (value) => {
      const days = count();
      await (left ? changeLeft : changeStart)(run.id, value);
      run[key] = value;
      changed();
      if (closing) return;
      since.show(run, title.textContent);
      tick(day, left ? lasted(run).join(" ") : `Día ${count()}`, count() > days);
    };
    try { await write(date); } catch (err) { toast(`No se pudo guardar. ${err.message}`); return; }
    toast(left ? `Abandonaste ${title.textContent} el ${formatDate(date)}.` : `${title.textContent} va por el día ${count()}.`, {
      duration: 7000,
      action: { label: "Deshacer", run: () => write(before).catch((err) => toast(`No se pudo deshacer. ${err.message}`)) },
    });
  }

  // Corregir por qué se dejó
  async function rewrite(run, text) {
    const before = run.abandon_note;
    const write = async (value) => {
      await changeReason(run.id, value);
      run.abandon_note = value;
      changed();
      if (!closing) reason.show(run, title.textContent);
    };
    try { await write(text); } catch (err) { toast(`No se pudo guardar. ${err.message}`); return; }
    toast(text ? "Motivo guardado." : "Motivo borrado.", {
      duration: 7000,
      action: { label: "Deshacer", run: () => write(before).catch((err) => toast(`No se pudo deshacer. ${err.message}`)) },
    });
  }

  // Abandonada: la luz apagada, lo que duró y por qué se dejó. Acercarse a «Volver a jugar» la enciende
  function paintOff(game, run, active) {
    chill(game.cover_url);
    day.textContent = lasted(run).join(" ");
    since.show(run, game.title);
    facts.textContent = [`Desde el ${formatDate(run.started_at)}.`, describe(game)].filter(Boolean).join(" ");
    note.hidden = false;
    reason.show(run, game.title);
    const where = active && VIEWS.find((v) => v.id === active.view);
    actions.replaceChildren(
      el("div", { class: "game__row" }, where
        ? el("p", { class: `elsewhere is-${active.view}` }, `Partida ${active.run_number} en ${where.label}`)
        : el("button", { type: "button", class: "btn is-primary", "aria-haspopup": "dialog", onclick: () => again(game) }, icon("replay", 18), "Volver a jugar")),
      el("div", { class: "game__row is-quiet" }, trailerButton(), deleteButton()));
  }

  // Quiero jugar: lo que dura, en el sitio de los días, y empezar
  function paintWish(game) {
    const hours = Math.round((game.time_to_beat_seconds ?? 0) / 3600);
    day.textContent = hours ? `${hours} ${hours === 1 ? "hora" : "horas"}` : "";
    facts.textContent = describe({ ...game, time_to_beat_seconds: null });
    actions.replaceChildren(
      el("div", { class: "game__row" },
        el("button", { type: "button", class: "btn is-primary", "aria-haspopup": "dialog", onclick: () => again(game) }, icon("play", 18), "Empezar")),
      el("div", { class: "game__row is-quiet" }, trailerButton(), deleteButton()));
  }

  function paintActions(game, replayable) {
    actions.replaceChildren(...[
      replayable && el("button", { type: "button", class: "btn is-primary", "aria-haspopup": "dialog", onclick: () => again(game) }, icon("replay", 18), "Rejugar"),
      trailerButton(),
      deleteButton(),
    ].filter(Boolean));
  }

  // Al empezar se cierra todo y la portada viaja a Jugando. Una partida nueva no toca las anteriores
  async function again(game) {
    await loading; // hace falta saber qué partidas tiene
    if (closing || !everything || document.querySelector(".again")) return;
    const run = solo ? only : null;
    const waiting = run?.status === "want_to_play";
    openAgain({
      game,
      run,
      runs: everything,
      from: cover,
      over: true,
      onRetake: (paused) => retakePlaythrough(run.id, paused),
      onStart: (date) => (waiting ? startPlaythrough(run.id, date) : replay(id, date)),
      onClose: async ({ done, result, cover: flying, closed }) => {
        if (!done) {
          await closed;
          if (!closing) actions.querySelector(".is-primary")?.focus({ preventScroll: true });
          return;
        }
        const flight = toss(flying, navIcon("playing"));
        leaving = true;
        back();
        await closed;
        // La lista se pone al día mientras la portada vuela; el contador sube cuando llega
        dispatchEvent(new CustomEvent("runschange", { detail: "list" }));
        await flight;
        changed();
        bump("playing");
        const retaken = done === "retake";
        toast(retaken ? `Retomaste ${game.title}.` : waiting ? `Empezaste ${game.title}.` : `Empezaste la Partida ${result.run_number} de ${game.title}.`, {
          duration: 7000,
          action: {
            label: "Deshacer",
            run: async () => {
              try { await (retaken ? undoRetake(run.id, run) : waiting ? undoStart(run.id) : deletePlaythrough(result.id, id)); } catch (err) { toast(`No se pudo deshacer. ${err.message}`); return; }
              changed();
              document.getElementById("main").focus({ preventScroll: true });
            },
          },
        });
      },
    });
  }

  const trailerButton = () => el("button", { type: "button", class: "btn", onclick: () => notBuilt("El tráiler") }, icon("play", 18), el("span", {}, el("span", { class: "game__verb" }, "Ver "), "tráiler"));
  const deleteButton = () => el("button", { type: "button", class: "btn", "data-remove": "", "aria-haspopup": "dialog", onclick: askRemove }, icon("trash", 18), "Eliminar");

  // Eliminar. La ficha solo enseña las partidas de su vista: hace falta conocerlas todas para decir qué se borra
  async function askRemove() {
    await loading;
    if (closing || actions.inert) return;
    if (!everything) { toast("No se pudo cargar el juego. Inténtalo de nuevo."); return; }
    deck?.rest();
    const run = solo ? only : deck.run;
    removal.open({ title: title.textContent, run, runs: everything }, actions.querySelector("[data-remove]")); // al cargar, el botón es otro
  }

  async function attempt(write) {
    actions.inert = true;
    try {
      return await write();
    } catch (err) {
      toast(`No se pudo eliminar. ${err.message}`);
      actions.inert = false;
      if (!closing) actions.querySelector("[data-remove]").focus({ preventScroll: true });
      return null;
    }
  }

  async function removeAll() {
    const name = title.textContent;
    const gone = await attempt(() => removeGame(id));
    if (gone) goodbye(`Eliminaste ${name}.`, () => restoreGame(gone));
  }

  async function removeOne(run) {
    const name = title.textContent;
    const next = !solo && deck.next;
    const gone = await attempt(() => removeRun(run));
    if (!gone) return;
    const message = `Eliminaste la Partida ${run.run_number} de ${name}.`;
    const undo = () => restoreRun(gone);
    if (!next) { goodbye(message, undo); return; }
    // Quedan más en esta vista: cae la carta y las otras se recolocan
    changed();
    await dropCard(deck.card);
    actions.inert = false;
    if (!closing) await load(next.id);
    offerRestore(message, undo, () => { if (!closing) load(run.id); });
  }

  // Aquí ya no queda nada que ver: la portada cae y se vuelve a la lista, que cierra el hueco
  async function goodbye(message, undo) {
    if (!closing) {
      const fall = drop(cover);
      leaving = true;
      const returned = new Promise((resolve) => { addEventListener("hashchange", resolve, { once: true }); setTimeout(resolve, 500); });
      back();
      await returned; // al cambiar de ruta se retiran los avisos
      changed();
      await fall;
    } else changed();
    offerRestore(message, undo, () => document.getElementById("main").focus({ preventScroll: true }));
  }

  // Si restaurar falla, lo borrado sigue en memoria: se puede volver a intentar
  function offerRestore(message, undo, done) {
    toast(message, {
      duration: 10000,
      action: {
        label: "Deshacer",
        run: async function again() {
          try { await undo(); } catch (err) { toast(`No se pudo deshacer. ${err.message}`, { duration: 20000, action: { label: "Reintentar", run: again } }); return; }
          changed();
          done();
        },
      },
    });
  }

  // `stay`: la partida que se acaba de evaluar. La baraja se rehace con ella al frente
  async function load(stay) {
    try {
      const { game, runs: all } = await fetchGameDetail(id);
      if (closing) return;
      everything = all;
      const own = all.filter((r) => r.status === OWN[prefer]);
      const one = prefer !== "finished" && (all.find((r) => (followed ? r.id === followed : r.run_number === start)) ?? own.at(-1));
      if (one) followed = one.id;
      repeated = prefer === "abandoned" && own.length > 1;
      const runs = one ? [one] : own.length ? own : all; // sin ninguna suya, se entró por el enlace
      const active = all.find(isActive);
      node.classList.remove("is-lost");
      head(game);
      const alone = runs.length === 1 && runs[0].status !== "finished";
      const turned = (shown && !alone && node.classList.contains("has-one") !== (runs.length === 1)) || alone !== solo || (alone && off !== (runs[0].status === "abandoned"));
      const update = () => arrange(game, runs, { alone, active: active && whereIs(active), stay });
      if (turned && shown) morph(cover, [day, title, since.node, facts, note, actions, stage], update);
      else update();
      shown = true;
      complete(game, active);
    } catch (err) {
      if (closing) return;
      node.classList.toggle("is-lost", !title.textContent);
      node.classList.remove("is-solo", "is-off");
      stage.replaceChildren(el("div", { class: "blank" }, el("strong", {}, "No se pudo abrir la ficha"), el("p", {}, err.message),
        el("button", { type: "button", class: "btn", onclick: () => load() }, "Reintentar")));
    }
    stage.removeAttribute("aria-busy");
  }

  // Un juego guardado sin todos sus datos los pide a IGDB una sola vez. Si falla, se intentará otro día
  async function complete(game, active) {
    if (completing || !needsGameDetails(game)) return;
    completing = true;
    const full = await completeGameDetails(game).catch((err) => console.error(err));
    if (!full || closing || document.querySelector(".again, .evaluation")) return;
    if (!solo) { facts.textContent = describe(full); return; }
    const focused = actions.contains(document.activeElement);
    paintSolo(full, only, active && whereIs(active));
    if (focused) actions.querySelector(".btn").focus({ preventScroll: true });
  }

  function arrange(game, runs, { alone, active, stay }) {
    if (alone) {
      deck = null;
      only = runs[0];
      paintSolo(game, only, active);
      if (stay) actions.querySelector(".btn").focus({ preventScroll: true });
      return;
    }
    solo = off = false;
    since.node.hidden = true;
    mark.hidden = true;
    node.classList.remove("is-solo", "is-off");
    glow(game.cover_url);
    facts.textContent = describe(game);
    const newest = runs.toReversed();
    // Se abre por la partida que muestra la tarjeta: la última terminada
    const last = newest.filter((r) => r.status === "finished").sort((a, b) => b.ended_at.localeCompare(a.ended_at) || b.run_number - a.run_number)[0];
    deck = createDeck({ runs: newest, cover: game.cover_url, start: Math.max(0, newest.indexOf(newest.find((r) => r.id === stay) ?? last)), onEvaluate: (run) => evaluate(game, run) });

    paintActions(game, !active);
    node.classList.toggle("has-one", runs.length === 1);

    // Las cartas salen juntas del mazo y se abren en abanico
    deck.deck.classList.add("is-stacked");
    stage.replaceChildren(deck.counter, deck.deck);
    deck.deck.getBoundingClientRect();
    deck.deck.classList.remove("is-stacked");
    if (stay) deck.deck.querySelector('[data-slot="0"]').focus({ preventScroll: true });
    else deck.teach();
  }

  // En móvil ocupa la pantalla entera y no hay un «fuera»: ahí se vuelve con el botón de arriba o el gesto del teléfono
  onOutside(node, ".toast, .popover, .game__cover, .game__text, .game__note, .game__actions, .counter, .run, .blank", () => {
    if (!closing && matchMedia("(width >= 900px)").matches) back();
  });
  node.addEventListener("cancel", (e) => { if (e.target === node) { e.preventDefault(); back(); } });
  node.addEventListener("close", () => { if (!closing) back(); });
  node.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest(".popover")) return;
    // La derecha recorre hacia el fondo de la baraja, igual que tocar la carta que asoma
    if (e.key === "ArrowRight") deck?.step(1);
    else if (e.key === "ArrowLeft") deck?.step(-1);
    else return;
    e.preventDefault();
  });

  if (hint) {
    head(hint);
    // Desde Jugando y Abandonados ya se sabe si lleva carta: se abre directamente en su sitio
    const run = { ...hint, id: hint.playthrough_id };
    if (prefer !== "abandoned" && hint.status === OWN[prefer]) paintSolo(hint, only = run);
    else if (prefer === "abandoned" && hint.status === "abandoned") {
      repeated = hint.repeated;
      paintSolo(hint, only = run, hint.active);
    }
    else glow(hint.cover_url);
  }
  node.classList.toggle("has-one", (hint?.times_finished ?? hint?.run_number) === 1);
  document.body.append(node);
  node.showModal();
  node.scrollTop = 0; // al abrir, el navegador se desplaza hasta el primer botón
  node.focus({ preventScroll: true });
  if (hint) fly(cover, originOf(id, start));
  loading = load();
  // Con la ficha ya encima, la lista deja de pintarse y sus animaciones no gastan fotogramas
  const covered = setTimeout(() => document.documentElement.classList.add("is-covered"), 600);

  function close() {
    closing = true;
    clearTimeout(covered);
    deck?.rest();
    document.documentElement.classList.remove("is-covered");
    node.classList.add("is-closing");
    if (leaving) {
      node.classList.add("is-leaving");
      setTimeout(() => { node.close(); node.remove(); document.getElementById("main").focus({ preventScroll: true }); }, document.documentElement.dataset.input === "keyboard" ? 0 : 240);
      return;
    }
    const origin = originOf(id, start);
    const done = () => { node.close(); node.remove(); origin?.closest("[data-game]").parentElement.querySelector("a").focus({ preventScroll: true }); };
    const flight = fly(cover, origin, { back: true });
    if (!flight) return done();
    flight.finished.then(done, done);
  }
  return { id, start, close };
}
