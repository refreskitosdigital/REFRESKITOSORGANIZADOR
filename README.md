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

## Siguiente paso — Fase 3

Con esto vivo, la Fase 3 es tomar el mockup de la Fase 1 y conectarlo
a estos endpoints reales (reemplazando los `useState` con mock data por
`fetch` a estas rutas), más la pantalla de login con Supabase Auth.
