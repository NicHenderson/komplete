// Supabase devuelve como máximo 1000 filas por consulta: se leen por páginas hasta agotar.
const PAGE = 1000;

export async function fetchAllPages(buildQuery) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await buildQuery().range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}
