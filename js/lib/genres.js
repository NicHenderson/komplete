// IGDB entrega géneros y algunas plataformas en inglés. En la base se guardan tal cual
// (así los filtros y el respaldo no dependen de la traducción); aquí solo se traducen para mostrar.
const GENRES_ES = {
  "Adventure": "Aventura",
  "Arcade": "Arcade",
  "Card & Board Game": "Cartas y tablero",
  "Fighting": "Lucha",
  "Hack and slash/Beat 'em up": "Hack and slash",
  "Indie": "Indie",
  "MOBA": "MOBA",
  "Music": "Música",
  "Pinball": "Pinball",
  "Platform": "Plataformas",
  "Point-and-click": "Aventura gráfica",
  "Puzzle": "Puzles",
  "Quiz/Trivia": "Preguntas",
  "Racing": "Carreras",
  "Real Time Strategy (RTS)": "Estrategia en tiempo real",
  "Role-playing (RPG)": "Rol",
  "Shooter": "Disparos",
  "Simulator": "Simulación",
  "Sport": "Deportes",
  "Strategy": "Estrategia",
  "Tactical": "Táctico",
  "Turn-based strategy (TBS)": "Estrategia por turnos",
  "Visual Novel": "Novela visual",
};

const PLATFORMS_SHORT = {
  "PC (Microsoft Windows)": "PC",
  "Mac": "macOS",
};

export function genreLabel(name) {
  return GENRES_ES[name] ?? name;
}

export function platformLabel(name) {
  return PLATFORMS_SHORT[name] ?? name;
}

// Segundos → «≈ 27 h» (o minutos si es menos de una hora)
export function formatDuration(seconds) {
  if (!seconds || seconds <= 0) return "";
  const hours = seconds / 3600;
  if (hours < 1) return `≈ ${Math.max(1, Math.round(seconds / 60))} min`;
  return `≈ ${Math.round(hours)} h`;
}
