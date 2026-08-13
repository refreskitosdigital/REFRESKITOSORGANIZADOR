# REFRESKITO PROOF — Fase 2 (backend)

API en Next.js (App Router) desplegado en Vercel, gratis, conectado a Supabase.
Sin servidor separado, sin gasto fijo mientras es beta.

## 1. Correr el bucket de Storage en Supabase

Panel de Supabase > SQL Editor > pega y corre `supabase/storage-evidencias.sql`.
Esto crea el bucket `evidencias` donde se guardan las imágenes que suba
la agencia o el cliente.

## 2. Subir este proyecto a GitHub

1. Crea un repo nuevo (ej. `refreskito-proof`) en github.com desde el navegador.
2. En la página del repo vacío, usa "uploading an existing file" y arrastra
   todo el contenido de esta carpeta (respetando las subcarpetas `app/`, `lib/`, `supabase/`).

## 3. Conectar el repo a Vercel

1. Entra a vercel.com con tu cuenta (o créala con GitHub).
2. "Add New" > "Project" > selecciona el repo `refreskito-proof`.
3. Antes de darle deploy, abre "Environment Variables" y agrega estas 3
   (los valores están en Supabase > Project Settings > API):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
4. Dale "Deploy". En ~1 minuto tendrás una URL tipo `refreskito-proof.vercel.app`.

## 4. Probar que los endpoints responden

Estos endpoints requieren sesión de Supabase Auth (cookie), así que para
probarlos ahora mismo sin frontend, la forma más simple es con el usuario
ya logueado desde el navegador una vez tengamos la pantalla de login en
la Fase 3. Por ahora, para validar que el deploy no tiene errores:

```
GET https://refreskito-proof.vercel.app/api/solicitudes?client=green-hair
```

Debe responder `{"error":"No autenticado"}` con status 401 — eso confirma
que el endpoint está vivo y la validación de sesión funciona. Un error 500
en cambio significa que falta alguna variable de entorno o la conexión a
Supabase está mal.

## Endpoints disponibles

| Método | Ruta | Qué hace |
|---|---|---|
| GET | `/api/solicitudes?client=green-hair` | Lista solicitudes del cliente con sus evidencias |
| POST | `/api/solicitudes` | Crea una solicitud (el origen cliente/agencia se calcula solo, no se manda desde el frontend) |
| PATCH | `/api/solicitudes/:id` | Cambia estado (agencia mueve a en_proceso/entregado, cliente solo aprueba/observa) |
| POST | `/api/evidencias` | Sube imagen a Storage o guarda un link, asociado a una solicitud |
| GET | `/api/dashboard/green-hair` | Resumen del mes: fee, publicaciones, ADS, DM, adicionales, total a pagar |

## Siguiente paso — Fase 3 (ya incluida en este ZIP)

Se agregó:
- `/login` — pantalla de login con Supabase Auth (correo + contraseña)
- `/app/[slug]` — la app real conectada a los endpoints (ej. `/app/green-hair`)
- `middleware.ts` — protege todo lo que esté bajo `/app` y redirige a `/login` si no hay sesión
- `/` (raíz) — si hay sesión te manda directo a `/app/green-hair`; si no, a `/login`

### Cómo subir estos cambios a GitHub

1. Descomprime este ZIP nuevo.
2. Entra a tu repo `refreskito-proof` en GitHub (el que ya existe).
3. Usa "Add file" > "Upload files" y arrastra las carpetas nuevas:
   `app/login`, `app/app`, y el archivo `middleware.ts` (en la raíz del repo).
   También sube de nuevo `app/page.tsx` — reemplaza el archivo existente.
4. Commit: "Fase 3 - frontend conectado + login".
5. Vercel va a redesplegar solo en cuanto detecte el push — no hace falta redeploy manual esta vez.

## Fase 4 — Edición con historial (ya incluida en este ZIP)

Se agregó:
- Botón **"Editar"** en cada solicitud (solo visible para el rol agencia) — permite corregir título, tipo, costo y **fecha de la solicitud**.
- Selector de fecha al crear una solicitud nueva, para registrar algo que pasó antes (ej. una llamada de hace 3 días) sin que quede con la fecha de hoy.
- **Historial de cambios** visible en cada tarjeta ("Ver historial de cambios (n)") — cada edición queda con el valor anterior, el valor nuevo, quién la hizo y cuándo.
- El origen de la solicitud (quién la creó, si fue en representación del cliente) sigue **intocable para siempre** — eso nunca cambia, pase lo que pase.

### Cómo aplicar este cambio

1. Corre `supabase/historial-ediciones.sql` en el SQL Editor de Supabase (crea la tabla de historial y reemplaza el trigger de bloqueo total por uno que registra cambios).
2. Sube el ZIP completo a GitHub igual que la vez pasada (Add file > Upload files > arrastra la carpeta, confirma reemplazar, commit).
3. Vercel redespliega solo.

## Registro de ADS y DM (ya incluido en este ZIP)

Antes solo se podían *ver* las campañas de ADS y los leads de DM (venían de la base de datos pero no había forma de cargarlos desde la app). Se agregó:

- Botón **"+ Registrar campaña"** junto a Gestión de ADS — nombre, monto, fecha de inicio.
- Botón **"+ Registrar leads"** junto a Gestión de DM — selecciona el servicio medular, cuántos leads se atendieron y cuántos pasaron a WhatsApp. Se puede registrar varias veces al mes; el resumen los suma automáticamente por servicio.
- Ambos exclusivos del rol agencia (mismo criterio que el resto de la carga de datos).

No requiere SQL nuevo — las políticas de `ads_campanas` y `dm_leads` que ya existen cubren tanto lectura como registro. Solo sube el ZIP a GitHub como siempre.



