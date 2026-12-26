// Fechas como 'YYYY-MM-DD' en hora local (toISOString usaría UTC y podría cambiar el día).
export function today() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const formatter = new Intl.DateTimeFormat("es", { day: "numeric", month: "short", year: "numeric" });

export function formatDate(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return formatter.format(new Date(y, m - 1, d));
}
