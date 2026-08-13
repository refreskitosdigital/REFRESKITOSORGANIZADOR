import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// POST /api/evidencias
// form-data: solicitudId, y uno de: file (imagen) o link (texto)
export async function POST(req: NextRequest) {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const formData = await req.formData();
  const solicitudId = formData.get("solicitudId") as string | null;
  const file = formData.get("file") as File | null;
  const link = formData.get("link") as string | null;

  if (!solicitudId) {
    return NextResponse.json({ error: "Falta solicitudId" }, { status: 400 });
  }
  if (!file && !link) {
    return NextResponse.json({ error: "Sube una imagen o pega un link" }, { status: 400 });
  }

  let url: string;
  let tipo: "imagen" | "link";

  if (file) {
    const arrayBuffer = await file.arrayBuffer();
    const path = `${solicitudId}/${Date.now()}-${file.name}`;

    const { error: uploadError } = await supabase.storage
      .from("evidencias")
      .upload(path, Buffer.from(arrayBuffer), { contentType: file.type });

    if (uploadError) {
      return NextResponse.json({ error: uploadError.message }, { status: 500 });
    }

    const { data: publicUrlData } = supabase.storage.from("evidencias").getPublicUrl(path);
    url = publicUrlData.publicUrl;
    tipo = "imagen";
  } else {
    url = link as string;
    tipo = "link";
  }

  const { data, error } = await supabase
    .from("evidencias")
    .insert({ solicitud_id: solicitudId, tipo, url })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data }, { status: 201 });
}
