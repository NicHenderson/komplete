// Edge Function (Deno): proxy seguro a IGDB.
// Requiere JWT válido (verify_jwt activado) y los secrets TWITCH_CLIENT_ID / TWITCH_CLIENT_SECRET.
// Dos modos:
//   Buscar:  POST { "query": "zelda", "limit": 10 } → { "results": [Juego, …] }
//   Detalle: POST { "igdb_id": 1942 }               → { "result": Juego | null }
// Juego: { igdb_id, title, year, cover_url, genres[], platforms[],
//          summary, developers[], trailer_youtube_id, time_to_beat_seconds }

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

let cachedToken: { value: string; expiresAt: number } | null = null;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

async function getToken(forceRefresh = false): Promise<string> {
  if (!forceRefresh && cachedToken && cachedToken.expiresAt > Date.now()) {
    return cachedToken.value;
  }
  const clientId = Deno.env.get("TWITCH_CLIENT_ID");
  const clientSecret = Deno.env.get("TWITCH_CLIENT_SECRET");
  if (!clientId || !clientSecret) throw new Error("missing_twitch_secrets");

  const res = await fetch("https://id.twitch.tv/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "client_credentials",
    }),
  });
  if (!res.ok) throw new Error("twitch_auth_failed");
  const data = await res.json();
  // Margen de 60 s antes de la expiración real
  cachedToken = {
    value: data.access_token,
    expiresAt: Date.now() + (data.expires_in - 60) * 1000,
  };
  return cachedToken.value;
}

async function queryIgdb(endpoint: string, body: string, token: string): Promise<Response> {
  return fetch(`https://api.igdb.com/v4/${endpoint}`, {
    method: "POST",
    headers: {
      "Client-ID": Deno.env.get("TWITCH_CLIENT_ID")!,
      Authorization: `Bearer ${token}`,
      "Content-Type": "text/plain",
    },
    body,
  });
}

// Reintenta una vez con un token nuevo si Twitch lo invalidó antes de tiempo
async function igdb<T>(endpoint: string, body: string): Promise<T> {
  let res = await queryIgdb(endpoint, body, await getToken());
  if (res.status === 401) res = await queryIgdb(endpoint, body, await getToken(true));
  if (!res.ok) throw new Error(`igdb_${endpoint}_${res.status}`);
  return await res.json();
}

interface IgdbGame {
  id: number;
  name: string;
  first_release_date?: number;
  cover?: { image_id?: string };
  genres?: { name: string }[];
  platforms?: { name: string }[];
  summary?: string;
  involved_companies?: { developer?: boolean; company?: { name?: string } }[];
  videos?: { name?: string; video_id?: string }[];
}

interface IgdbTimeToBeat {
  game_id: number;
  hastily?: number;
  normally?: number;
}

const FIELDS =
  "fields id,name,first_release_date,cover.image_id,genres.name,platforms.name,summary," +
  "involved_companies.developer,involved_companies.company.name,videos.name,videos.video_id;";

const YOUTUBE_ID = /^[A-Za-z0-9_-]{6,32}$/;

// Prefiere un video llamado «trailer»; si no hay, el primero
function pickTrailer(videos: IgdbGame["videos"] = []): string | null {
  const valid = videos.filter((v) => v.video_id && YOUTUBE_ID.test(v.video_id));
  const trailer = valid.find((v) => /trailer/i.test(v.name ?? "")) ?? valid[0];
  return trailer?.video_id ?? null;
}

// Duración de la historia principal. Si falla, el juego se devuelve igual sin duración.
async function timesToBeat(ids: number[]): Promise<Map<number, number>> {
  const map = new Map<number, number>();
  if (!ids.length) return map;
  try {
    const rows = await igdb<IgdbTimeToBeat[]>(
      "game_time_to_beats",
      `fields game_id,hastily,normally; where game_id = (${ids.join(",")}); limit ${ids.length};`,
    );
    for (const r of rows) {
      const seconds = r.normally || r.hastily;
      if (seconds && seconds > 0) map.set(r.game_id, Math.round(seconds));
    }
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
  }
  return map;
}

function normalize(g: IgdbGame, times: Map<number, number>) {
  const developers = (g.involved_companies ?? [])
    .filter((c) => c.developer && c.company?.name)
    .map((c) => c.company!.name!);
  return {
    igdb_id: g.id,
    title: g.name,
    year: g.first_release_date
      ? new Date(g.first_release_date * 1000).getUTCFullYear()
      : null,
    cover_url: g.cover?.image_id
      ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${g.cover.image_id}.jpg`
      : null,
    genres: (g.genres ?? []).map((x) => x.name),
    platforms: (g.platforms ?? []).map((x) => x.name),
    summary: g.summary?.trim() || null,
    developers: [...new Set(developers)],
    trailer_youtube_id: pickTrailer(g.videos),
    time_to_beat_seconds: times.get(g.id) ?? null,
  };
}

// verify_jwt también acepta la anon key (es un JWT válido). Aquí se exige una sesión de usuario real.
async function isLoggedInUser(req: Request): Promise<boolean> {
  const auth = req.headers.get("Authorization");
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  if (!auth || !url || !anon) return false;
  const res = await fetch(`${url}/auth/v1/user`, {
    headers: { Authorization: auth, apikey: anon },
  });
  return res.ok;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (!(await isLoggedInUser(req))) return json({ error: "unauthorized" }, 401);

  let payload: { query?: unknown; limit?: unknown; igdb_id?: unknown };
  try {
    payload = await req.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  try {
    // Detalle de un juego ya guardado (para completar los datos que le falten)
    if (payload.igdb_id !== undefined) {
      const id = Number(payload.igdb_id);
      if (!Number.isInteger(id) || id <= 0) return json({ error: "invalid_igdb_id" }, 400);
      const [game] = await igdb<IgdbGame[]>("games", `${FIELDS} where id = ${id}; limit 1;`);
      if (!game) return json({ result: null });
      return json({ result: normalize(game, await timesToBeat([game.id])) });
    }

    const query = typeof payload.query === "string" ? payload.query.trim() : "";
    if (query.length < 2 || query.length > 100) {
      return json({ error: "query_must_be_2_to_100_chars" }, 400);
    }
    const limit = Math.min(Math.max(Number(payload.limit) || 10, 1), 20);

    // Escapa para el literal de Apicalypse
    const safe = query.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    const games = await igdb<IgdbGame[]>(
      "games",
      `search "${safe}"; ${FIELDS} where version_parent = null; limit ${limit};`,
    );
    const times = await timesToBeat(games.map((g) => g.id));
    return json({ results: games.map((g) => normalize(g, times)) });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    console.error(detail);
    return json({ error: "upstream_error", detail }, 502);
  }
});
