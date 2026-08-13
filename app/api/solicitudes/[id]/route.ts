import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getClientRole } from "@/lib/getClientRole";

const ESTADOS_VALIDOS = [
  "solicitado",
  "en_proceso",
  "entregado",
  "aprobado",
  "observado",
];

// PATCH /api/solicitudes/:id
// body: { estado }
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { data: solicitud } = await supabase
    .from("solicitudes")
    .select("*")
    .eq("id", params.id)
    .single();

  if (!solicitud) {
    return NextResponse.json({ error: "Solicitud no encontrada" }, { status: 404 });
  }

  const role = await getClientRole(supabase, user.id, solicitud.client_id);
  if (!role) {
    return NextResponse.json({ error: "Sin acceso" }, { status: 403 });
  }

  const body = await req.json();
  const updates: Record<string, unknown> = {};

  // Edición de contenido: título, descripción, tipo, costo, fecha —
  // exclusiva de la agencia. El cliente nunca reescribe el registro,
  // solo aprueba u observa (ver bloque de estado más abajo).
  if (role === "ceo_agencia") {
    if (body.titulo !== undefined) updates.titulo = body.titulo;
    if (body.descripcion !== undefined) updates.descripcion = body.descripcion;
    if (body.tipo !== undefined) {
      if (!["estrategico", "adicional"].includes(body.tipo)) {
        return NextResponse.json({ error: "tipo inválido" }, { status: 400 });
      }
      updates.tipo = body.tipo;
    }
    if (body.costoAdicional !== undefined) updates.costo_adicional = body.costoAdicional;
    if (body.fechaSolicitud !== undefined) updates.fecha_solicitud = body.fechaSolicitud;
  }

  if (body.estado) {
    if (!ESTADOS_VALIDOS.includes(body.estado)) {
      return NextResponse.json({ error: "estado inválido" }, { status: 400 });
    }
    // El cliente solo puede aprobar u observar lo entregado.
    // Mover a en_proceso/entregado es trabajo exclusivo de la agencia.
    if (role === "ceo_cliente" && !["aprobado", "observado"].includes(body.estado)) {
      return NextResponse.json(
        { error: "El cliente solo puede aprobar u observar una entrega" },
        { status: 403 }
      );
    }
    updates.estado = body.estado;
    if (body.estado === "entregado") {
      updates.fecha_entrega = new Date().toISOString();
    }
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No hay nada para actualizar" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("solicitudes")
    .update(updates)
    .eq("id", params.id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data });
}
