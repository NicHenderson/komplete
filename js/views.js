// Lo que usan todas las filas de una partida: la lista, su ficha y la carta de evaluar
const RUN = "playthrough_id, game_id, run_number, status, title, cover_url, release_year, genres, platforms, developers, time_to_beat_seconds, ";

// Las 5 vistas. `source` es la vista SQL de la que salen las filas y el contador (`counts` cuenta partidas con ese
// estado en vez de filas: en Terminados, un juego rejugado es una sola fila); `columns` y `orderBy`, lo que
// js/api/views.js pide a la base.
export const VIEWS = [
  { id: "backlog", route: "quiero-jugar", label: "Quiero jugar", icon: "bookmark", source: "v_backlog",
    columns: `${RUN}created_at`, orderBy: "created_at" },
  { id: "playing", route: "jugando", label: "Jugando", icon: "gamepad", source: "v_playing",
    columns: `${RUN}started_at, paused_days`, orderBy: "started_at" },
  { id: "finished", route: "terminados", label: "Terminados", icon: "trophy", source: "v_finished_games", counts: "finished",
    columns: "game_id, title, cover_url, genres, platforms, last_started_at, last_ended_at, last_score, last_review, times_finished", orderBy: "last_ended_at" },
  { id: "abandoned", route: "abandonados", label: "Abandonados", icon: "circleX", source: "v_abandoned",
    columns: `${RUN}started_at, ended_at, paused_days, abandon_note`, orderBy: "ended_at" },
  { id: "pending", route: "por-resenar", label: "Por reseñar", icon: "pencil", source: "v_pending_reviews", alert: true,
    columns: `${RUN}started_at, ended_at, paused_days, score_story, score_gameplay, score_graphics, final_score, review`, orderBy: "ended_at" },
];

export const DEFAULT_VIEW = VIEWS.find((v) => v.id === "finished");

export const viewFromHash = () => VIEWS.find((v) => `#/${v.route}` === location.hash);
