import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function HomePage() {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Beta de un solo cliente: hoy siempre manda a Green Hair.
  // El día que haya 2+ clientes, aquí se lista a cuáles pertenece el usuario
  // y se le deja elegir en vez de redirigir directo.
  redirect("/app/green-hair");
}
