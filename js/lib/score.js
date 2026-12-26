// Puntuación con enteros para evitar errores de coma flotante.
// Las notas se manejan en décimas (9.5 → 95). Misma fórmula que final_score en SQL:
// round(0.50·H + 0.35·G + 0.15·Gr, 2), redondeo half-up.

export const CATEGORIES = [
  { key: "story", column: "score_story", label: "Historia", weight: 50 },
  { key: "gameplay", column: "score_gameplay", label: "Gameplay", weight: 35 },
  { key: "graphics", column: "score_graphics", label: "Gráficos", weight: 15 },
];

const SCORE_RE = /^(\d{1,2})?(?:[.,](\d))?$/;

// Texto del usuario → décimas. null si está vacío, NaN si no es válido.
// Acepta coma o punto y como máximo 1 decimal, entre 0.1 y 10.0.
export function parseScore(text) {
  const value = String(text ?? "").trim();
  if (!value) return null;
  const match = SCORE_RE.exec(value);
  if (!match || (match[1] == null && match[2] == null)) return NaN;
  const tenths = Number(match[1] ?? 0) * 10 + Number(match[2] ?? 0);
  return tenths >= 1 && tenths <= 100 ? tenths : NaN;
}

// Décimas de las 3 notas → puntuación final en centésimas (8975 milésimas → 898 = 8.98).
export function finalHundredths(story, gameplay, graphics) {
  const thousandths = 50 * story + 35 * gameplay + 15 * graphics;
  return Math.floor((thousandths + 5) / 10);
}

export function formatHundredths(hundredths) {
  return `${Math.floor(hundredths / 100)}.${String(hundredths % 100).padStart(2, "0")}`;
}

// Valor ya redondeado que viene de la base (numeric(4,2)) → texto con 2 decimales.
export function formatScore(value) {
  if (value == null) return "";
  return formatHundredths(Math.round(Number(value) * 100));
}

// Nota de categoría que viene de la base (numeric(3,1)) → décimas.
export function toTenths(value) {
  return value == null ? null : Math.round(Number(value) * 10);
}

export function formatTenths(tenths) {
  return `${Math.floor(tenths / 10)}.${tenths % 10}`;
}
