import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getClientRole } from "@/lib/getClientRole";

// GET /api/solicitudes?client=green-hair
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
    .from("solicitudes")
    .select("*, evidencias(*), solicitudes_historial(*)")
    .eq("client_id", client.id)
    .order("fecha_solicitud", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data, role });
}

// POST /api/solicitudes
// body: { clientSlug, titulo, descripcion?, tipo, costoAdicional?, enRepresentacionCliente?, evidencia? }
export async function POST(req: NextRequest) {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const body = await req.json();
  const {
    clientSlug,
    titulo,
    descripcion,
    tipo,
    costoAdicional,
    enRepresentacionCliente,
    evidencia,
    fechaSolicitud,
  } = body;

  if (!clientSlug || !titulo || !tipo) {
    return NextResponse.json(
      { error: "Faltan campos obligatorios: clientSlug, titulo, tipo" },
      { status: 400 }
    );
  }
  if (!["estrategico", "adicional"].includes(tipo)) {
    return NextResponse.json({ error: "tipo inválido" }, { status: 400 });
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

  // El origen de la solicitud SIEMPRE se calcula server-side.
  // Nunca se confía en un campo "creadoPorRol" que venga del body,
  // porque eso es exactamente lo que se podría falsificar.
  const creado_por_rol = role === "ceo_agencia" ? "agencia" : "cliente";
  const en_representacion_cliente =
    role === "ceo_agencia" ? !!enRepresentacionCliente : false;

  const { data: solicitud, error } = await supabase
    .from("solicitudes")
    .insert({
      client_id: client.id,
      titulo,
      descripcion: descripcion || null,
      tipo,
      creado_por: user.id,
      creado_por_rol,
      en_representacion_cliente,
      costo_adicional: tipo === "adicional" ? costoAdicional ?? null : null,
      // Si se manda una fecha (ej. una solicitud que pasó por WhatsApp hace
      // días y se registra después), se respeta. Si no, queda "ahora mismo".
      fecha_solicitud: fechaSolicitud || new Date().toISOString(),
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (evidencia?.url) {
    await supabase.from("evidencias").insert({
      solicitud_id: solicitud.id,
      tipo: evidencia.tipo === "imagen" ? "imagen" : "link",
      url: evidencia.url,
    });
  }

  return NextResponse.json({ data: solicitud }, { status: 201 });
}
