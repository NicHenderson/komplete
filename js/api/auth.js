import { db } from "./client.js";

export async function signIn(email, password) {
  const { error } = await db().auth.signInWithPassword({ email, password });
  if (error) throw new Error(loginErrorMessage(error));
}

export async function signOut() {
  await db().auth.signOut();
}

// supabase-js emite INITIAL_SESSION al suscribirse, así que esto también cubre el arranque.
// No se deben esperar otras llamadas a Supabase dentro del callback (puede bloquearse),
// por eso el aviso se difiere con setTimeout.
export function onSessionChange(callback) {
  db().auth.onAuthStateChange((_event, session) => {
    setTimeout(() => callback(session), 0);
  });
}

function loginErrorMessage(error) {
  if (error.status === 429) return "Demasiados intentos. Espera un momento y vuelve a probar.";
  const msg = (error.message || "").toLowerCase();
  if (msg.includes("invalid login credentials")) return "Correo o contraseña incorrectos.";
  if (msg.includes("email not confirmed")) return "El correo de esta cuenta no está confirmado.";
  if (msg.includes("fetch") || msg.includes("network")) return "No se pudo conectar. Revisa tu conexión.";
  return "No se pudo iniciar sesión. Inténtalo de nuevo.";
}
