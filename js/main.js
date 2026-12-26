import { onSessionChange } from "./api/auth.js";
import { initClient } from "./api/client.js";
import { fetchCounts, fetchRows, forgetRows } from "./api/views.js";
import { loginScreen } from "./ui/login.js";
import { trackInput } from "./ui/motion.js";
import { mountNav, setCounts, setCurrent } from "./ui/nav.js";
import { dismissToast } from "./ui/toast.js";
import { DEFAULT_VIEW, VIEWS, viewFromHash } from "./views.js";
import { abandonedView, refreshAbandoned } from "./views/abandoned.js";
import { backlogView, refreshBacklog } from "./views/backlog.js";
import { finishedView, forgetFinished } from "./views/finished.js";
import { hideGame, showGame } from "./views/game.js";
import { pendingView, refreshPending } from "./views/pending.js";
import { playingView, refreshPlaying } from "./views/playing.js";

const boot = document.getElementById("boot");
const app = document.getElementById("app");
const main = document.getElementById("main");

let user; // undefined: aún no se sabe; null: sin sesión
let counts = {};
let shown = null;
let inside = false; // la ficha se abrió desde la app: volver es retroceder, no navegar

async function start() {
  window.appStarted = true;
  trackInput();
  try {
    await initClient();
  } catch (err) {
    window.bootFailed(err.message === "config_missing"
      ? "Falta config.js. Copia config.example.js como config.js y pon la URL y la clave de tu proyecto."
      : "config.js tiene valores de ejemplo. Pon la URL y la clave de tu proyecto de Supabase.");
    return;
  }
  mountNav(document.getElementById("nav"), document.getElementById("rail-actions"));
  const login = loginScreen(document.getElementById("login"));

  onSessionChange((session) => {
    boot.hidden = true;
    const next = session?.user?.id ?? null;
    if (next === user) return; // p. ej. se renovó el token: nada cambia en pantalla
    user = next;
    if (user) enter(login);
    else leave(login);
  });
}

function enter(login) {
  app.hidden = false;
  route();
  refreshCounts();
  // Las demás vistas se piden ya: al cambiar de una a otra no hay espera
  for (const view of VIEWS) fetchRows(view).catch(() => {});
  login.hide();
}

function leave(login) {
  for (const dialog of document.querySelectorAll("dialog[open]")) { dialog.close(); dialog.remove(); }
  hideGame();
  dismissToast();
  main.replaceChildren();
  forgetRows();
  forgetFinished();
  shown = null;
  inside = false;
  counts = {};
  setCounts(counts);
  app.hidden = true;
  document.title = "Komplete";
  login.show();
}

async function refreshCounts() {
  counts = await fetchCounts(VIEWS);
  if (!user) return;
  setCounts(counts);
}

const refreshLists = () => { refreshBacklog(); refreshPlaying(); refreshAbandoned(); refreshPending(); };

addEventListener("runschange", (e) => {
  // La ficha se está cerrando: primero las listas, y los contadores cuando llegue la portada
  if (e.detail === "list") { refreshLists(); return; }
  forgetFinished();
  if (e.detail === "game") refreshLists(); // desde la ficha; la propia vista ya mueve sus paneles
  refreshCounts();
});

const backFromGame = () => (inside ? history.back() : location.replace(`#/${shown.route}`));

function route() {
  if (!user) return;
  // #/juego/<id> es el juego; #/juego/<id>/<n>, una sola partida suya: así enlaza Abandonados
  const [, game, run] = /^#\/juego\/([\w-]+)(?:\/(\d+))?$/.exec(location.hash) ?? [];
  let view = game ? shown ?? (run ? VIEWS.find((v) => v.id === "abandoned") : DEFAULT_VIEW) : viewFromHash();
  if (!view) {
    if (location.hash === "#main" && shown) return; // «Saltar al contenido»
    location.replace(`#/${DEFAULT_VIEW.route}`);
    view = DEFAULT_VIEW;
  }
  dismissToast();
  if (view !== shown) render(view);
  else if (game) inside = true;
  document.title = `${view.label} · Komplete`;
  if (game) showGame(game, { back: backFromGame, label: view.label, prefer: view.id, start: Number(run) || null });
  else { hideGame(); inside = false; }
}

function render(view) {
  shown = view;
  setCurrent(view);
  scrollTo(0, 0);
  const screens = { backlog: backlogView, playing: playingView, finished: finishedView, abandoned: abandonedView, pending: pendingView };
  screens[view.id](main, view);
}

addEventListener("hashchange", route);

// Un fallo al montar la app se muestra en pantalla en vez de dejarla cargando
start().catch((err) => {
  console.error(err);
  window.bootFailed(`La app no pudo arrancar: ${err.message}`);
});
