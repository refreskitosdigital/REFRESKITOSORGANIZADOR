import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getClientRole } from "@/lib/getClientRole";

// POST /api/ads-campanas
// body: { clientSlug, nombre, monto, fechaInicio, fechaFin?, estado? }
export async function POST(req: NextRequest) {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const body = await req.json();
  const { clientSlug, nombre, monto, fechaInicio, fechaFin, estado } = body;

  if (!clientSlug || !nombre || monto === undefined) {
    return NextResponse.json(
      { error: "Faltan campos obligatorios: clientSlug, nombre, monto" },
      { status: 400 }
    );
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
  if (role !== "ceo_agencia") {
    return NextResponse.json(
      { error: "Solo la agencia puede registrar campañas de ADS" },
      { status: 403 }
    );
  }

  const { data, error } = await supabase
    .from("ads_campanas")
    .insert({
      client_id: client.id,
      nombre,
      monto,
      fecha_inicio: fechaInicio || null,
      fecha_fin: fechaFin || null,
      estado: estado || "activa",
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data }, { status: 201 });
}
