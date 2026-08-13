import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getClientRole } from "@/lib/getClientRole";

// POST /api/dm-leads
// body: { clientSlug, servicioMedularId, fecha?, atendidos, pasadosWhatsapp }
export async function POST(req: NextRequest) {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const body = await req.json();
  const { clientSlug, servicioMedularId, fecha, atendidos, pasadosWhatsapp } = body;

  if (!clientSlug || !servicioMedularId || atendidos === undefined) {
    return NextResponse.json(
      { error: "Faltan campos obligatorios: clientSlug, servicioMedularId, atendidos" },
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
      { error: "Solo la agencia puede registrar leads de DM" },
      { status: 403 }
    );
  }

  const { data, error } = await supabase
    .from("dm_leads")
    .insert({
      client_id: client.id,
      servicio_medular_id: servicioMedularId,
      fecha: fecha || new Date().toISOString().slice(0, 10),
      atendidos,
      pasados_whatsapp: pasadosWhatsapp || 0,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data }, { status: 201 });
}
