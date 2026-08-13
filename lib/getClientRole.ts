import type { SupabaseClient } from "@supabase/supabase-js";

// Un mismo usuario puede tener fila en client_members como ceo_agencia
// y como ceo_cliente (ej. Juan viendo su propio panel). Si tiene ambos,
// se prioriza ceo_agencia como rol operativo activo.
export async function getClientRole(
  supabase: SupabaseClient,
  userId: string,
  clientId: string
): Promise<"ceo_agencia" | "ceo_cliente" | null> {
  const { data, error } = await supabase
    .from("client_members")
    .select("role")
    .eq("user_id", userId)
    .eq("client_id", clientId);

  if (error) throw error;
  if (!data || data.length === 0) return null;

  if (data.some((r) => r.role === "ceo_agencia")) return "ceo_agencia";
  return "ceo_cliente";
}
