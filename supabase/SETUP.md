# Setup manual de Supabase (tu otra cuenta)

Todo se hace desde el dashboard web de Supabase y el SQL Editor. No se usa CLI ni MCP.

## 1. Crear el proyecto
1. En https://supabase.com/dashboard crea un proyecto nuevo (con tu otra cuenta).
2. Guarda la contraseña de la base de datos en tu gestor de contraseñas.

## 2. Cerrar el registro y crear tu usuario
1. **Authentication → Sign In / Providers** (en versiones antiguas: *Settings*): desactiva **Allow new users to sign up**. Deja activo el proveedor **Email**.
2. **Authentication → Users → Add user → Create new user**: tu correo y contraseña, marcando **Auto Confirm User**.
3. Copia el **User UID** del usuario (lo necesitas para `tests/verify.sql`).

## 3. Crear tablas, vistas y RLS
En **SQL Editor** ejecuta, en este orden y uno por vez (pega el contenido completo):
1. `migrations/0001_schema.sql`
2. `migrations/0002_views.sql`
3. `migrations/0003_rls.sql`
4. `migrations/0004_game_details.sql`
5. `migrations/0005_paused_days.sql`

Cada uno debe terminar con "Success. No rows returned".

## 4. Verificar la base de datos
1. Abre `tests/verify.sql`, reemplaza `<TU_USER_UUID>` por tu User UID y ejecútalo completo.
2. Debe terminar mostrando `TODAS LAS PRUEBAS PASARON`. Necesita las cinco migraciones aplicadas. Todo se revierte (`ROLLBACK`), no deja datos.
3. En **Database → Tables** confirma que `games` y `playthroughs` muestran RLS activado.

## 5. Credenciales de Twitch / IGDB
1. Entra a https://dev.twitch.tv/console con una cuenta Twitch (activa 2FA si te lo pide).
2. **Register Your Application**: nombre libre, OAuth Redirect URL `https://localhost` (Twitch exige HTTPS; no se usa de verdad, pulsa *Agregar*), categoría *Application Integration*, tipo de cliente **Confidential**.
3. Abre la app creada: copia el **Client ID** y genera un **Client Secret**.

## 6. Desplegar la Edge Function
1. En Supabase: **Edge Functions → Deploy a new function → Via Editor**.
2. Nombre exacto: `igdb-search`. Pega el contenido de `functions/igdb-search/index.ts` y despliega.
3. En los ajustes de la función confirma que **Verify JWT** está **activado**.
4. **Edge Functions → Secrets** (o *Manage secrets*): agrega
   - `TWITCH_CLIENT_ID` = tu Client ID
   - `TWITCH_CLIENT_SECRET` = tu Client Secret

## 7. Probar la función
Necesitas la URL del proyecto, la anon key (**Project Settings → API**) y un JWT de tu usuario:

```bash
SUPABASE_URL="https://TU-PROYECTO.supabase.co"
ANON_KEY="TU_ANON_KEY"

# Obtener un JWT (access_token) con tu usuario
TOKEN=$(curl -s "$SUPABASE_URL/auth/v1/token?grant_type=password" \
  -H "apikey: $ANON_KEY" -H "Content-Type: application/json" \
  -d '{"email":"TU_CORREO","password":"TU_PASSWORD"}' | python3 -c "import sys,json;print(json.load(sys.stdin)['access_token'])")

# Con JWT: debe devolver { "results": [...] }
curl -s "$SUPABASE_URL/functions/v1/igdb-search" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"query":"zelda breath of the wild"}'

# Solo con la anon key (sin sesión de usuario): debe devolver 401
curl -i "$SUPABASE_URL/functions/v1/igdb-search" \
  -H "Authorization: Bearer $ANON_KEY" -H "Content-Type: application/json" \
  -d '{"query":"zelda"}'
```

## 8. Configurar el frontend
```bash
cp config.example.js config.js
```
Edita `config.js` con tu `SUPABASE_URL` y tu `SUPABASE_ANON_KEY` (la anon/publishable; **nunca** la `service_role`). `config.js` está en `.gitignore`.

## 9. Actualización: ficha de Quiero jugar con datos de IGDB
Si tu base ya tenía 0001–0003 aplicadas, haz esto **antes** de recargar la app (sin estos pasos la app no puede agregar juegos ni abrir la ficha):

1. **SQL Editor**: ejecuta `migrations/0004_game_details.sql` (agrega descripción, desarrolladores, tráiler y duración a `games`). Debe terminar con "Success. No rows returned".
2. **Edge Functions → igdb-search → Code**: reemplaza todo el código por el nuevo `functions/igdb-search/index.ts` y pulsa **Deploy**. Los secrets de Twitch no cambian; confirma que **Verify JWT** sigue activado.
3. Prueba el modo nuevo (con el `TOKEN` del paso 7). Debe devolver `{ "result": { …, "summary": "…", "developers": [...] } }`:

```bash
curl -s "$SUPABASE_URL/functions/v1/igdb-search" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"igdb_id":1942}'
```

Los juegos que ya tenías se completan solos: la primera vez que abres su ficha en Quiero jugar, la app pide esos datos a IGDB una vez y los guarda en `games`.

## 10. Actualización: retomar partidas abandonadas
La interfaz la necesita: sin ella no cargan Quiero jugar, Jugando ni Abandonados. Requiere 0001–0004.

1. **SQL Editor**: pega y ejecuta `migrations/0005_paused_days.sql` completo. Agrega a `playthroughs` los días de pausa (`paused_days`, 0 en todas tus partidas) y los suma a las vistas, junto con el estudio y la duración del juego. No borra ni cambia ningún dato, y ejecutarla dos veces no hace daño.
2. Comprueba con `tests/verify.sql` (paso 4). Debe terminar con `TODAS LAS PRUEBAS PASARON`.

La Edge Function y los secrets no cambian.
