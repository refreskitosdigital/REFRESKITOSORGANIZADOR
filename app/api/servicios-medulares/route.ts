import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getClientRole } from "@/lib/getClientRole";

// GET /api/servicios-medulares?client=green-hair
export async function GET(req: NextRequest) {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const clientSlug = req.nextUrl.searchParams.get("client");
  if (!clientSlug) {
    return NextResponse.json({ error: "Falta el parámetro client" }, { status: 400 });
  }

  const { data: client } = await supabase
    .from("clients")
    .select("id")
    .eq("slug", clientSlug)
    .single();

  if (!client) {
    return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
  }

  const role = await getClientRole(supabase, user.id, client.id);
  if (!role) {
    return NextResponse.json({ error: "Sin acceso a este cliente" }, { status: 403 });
  }

  const { data, error } = await supabase
    .from("servicios_medulares")
    .select("id, nombre")
    .eq("client_id", client.id)
    .eq("activo", true)
    .order("nombre");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data });
}
