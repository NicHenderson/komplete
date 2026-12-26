import { createClient } from "https://esm.sh/@supabase/supabase-js@2.119.2";

let client = null;

export async function initClient() {
  let config;
  try {
    config = await import("../../config.js");
  } catch {
    throw new Error("config_missing");
  }

  const { SUPABASE_URL, SUPABASE_ANON_KEY } = config;
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || SUPABASE_URL.includes("TU-PROYECTO")) {
    throw new Error("config_placeholder");
  }

  client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true },
  });
  return client;
}

export function db() {
  if (!client) throw new Error("client_not_initialized");
  return client;
}
