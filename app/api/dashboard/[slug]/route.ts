import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getClientRole } from "@/lib/getClientRole";

// GET /api/dashboard/green-hair
export async function GET(
  _req: NextRequest,
  { params }: { params: { slug: string } }
) {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { data: client } = await supabase
    .from("clients")
    .select("id, name, brand_color")
    .eq("slug", params.slug)
    .single();

  if (!client) {
    return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
  }

  const role = await getClientRole(supabase, user.id, client.id);
  if (!role) {
    return NextResponse.json({ error: "Sin acceso" }, { status: 403 });
  }

  const { data: plan } = await supabase
    .from("client_plans")
    .select("*")
    .eq("client_id", client.id)
    .order("effective_from", { ascending: false })
    .limit(1)
    .single();

  const { count: publicacionesHechas } = await supabase
    .from("solicitudes")
    .select("id", { count: "exact", head: true })
    .eq("client_id", client.id)
    .eq("tipo", "estrategico")
    .in("estado", ["entregado", "aprobado"]);

  const { data: adicionales } = await supabase
    .from("solicitudes")
    .select("costo_adicional")
    .eq("client_id", client.id)
    .eq("tipo", "adicional");

  const totalAdicionales = (adicionales || []).reduce(
    (sum, a) => sum + (a.costo_adicional || 0),
    0
  );

  const { data: ads } = await supabase
    .from("ads_campanas")
    .select("nombre, monto, fecha_inicio")
    .eq("client_id", client.id);

  const totalAds = (ads || []).reduce((sum, a) => sum + (a.monto || 0), 0);

  const { data: leadsRaw } = await supabase
    .from("dm_leads")
    .select("atendidos, pasados_whatsapp, servicio_medular_id, servicios_medulares(nombre)")
    .eq("client_id", client.id);

  // Se agrupa por servicio para que varios registros del mismo mes se sumen
  // en vez de aparecer como filas sueltas.
  const leadsPorServicio: Record<string, { servicio: string; atendidos: number; pasados_whatsapp: number }> = {};
  for (const l of leadsRaw || []) {
    const nombre = (l as any).servicios_medulares?.nombre || "Sin especificar";
    if (!leadsPorServicio[nombre]) {
      leadsPorServicio[nombre] = { servicio: nombre, atendidos: 0, pasados_whatsapp: 0 };
    }
    leadsPorServicio[nombre].atendidos += l.atendidos || 0;
    leadsPorServicio[nombre].pasados_whatsapp += l.pasados_whatsapp || 0;
  }
  const leads = Object.values(leadsPorServicio);

  const feeMensual = plan?.fee_monthly || 0;

  return NextResponse.json({
    client,
    plan,
    publicacionesHechas: publicacionesHechas || 0,
    publicacionesIncluidas: plan?.publicaciones_incluidas || 0,
    ads,
    totalAds,
    leads,
    totalAdicionales,
    totalAPagar: feeMensual + totalAdicionales,
  });
}
