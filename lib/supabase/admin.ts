import { createClient } from "@supabase/supabase-js";

// Usar SOLO para tareas administrativas (ej. seeds, scripts internos).
// Este cliente ignora RLS por completo — nunca llamarlo desde un endpoint
// que reciba input directo del navegador sin validar el rol primero.
export function createSupabaseAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}
