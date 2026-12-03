"use server";

// Server actions del portal del bailarín.
// La seguridad real está en RLS (prendas_propuestas); aquí se valida el rol
// para devolver mensajes claros.

import { revalidatePath } from "next/cache";
import { createClient } from "@/shared/lib/supabase/server";
import { getCurrentUser } from "@/shared/lib/auth/server";
import { BAILARIN_HOME } from "@/shared/lib/auth/roles";
import { createPropuestaSchema } from "@/shared/lib/validations/propuesta.schema";
import type { Result } from "@/shared/types";

async function getBailarinIdActual(): Promise<string | null> {
  const current = await getCurrentUser();
  if (!current || current.role !== "bailarin") return null;

  const supabase = createClient();
  const { data } = await supabase
    .from("bailarines")
    .select("id")
    .eq("user_id", current.user.id)
    .maybeSingle();

  return data?.id ?? null;
}

export async function crearPropuestaAction(
  input: unknown,
): Promise<Result<void, string>> {
  const parsed = createPropuestaSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Datos inválidos",
    };
  }

  const bailarinId = await getBailarinIdActual();
  if (!bailarinId) {
    return { success: false, error: "Tu cuenta no está vinculada a un bailarín" };
  }

  const d = parsed.data;
  const supabase = createClient();
  const { error } = await supabase.from("prendas_propuestas").insert({
    bailarin_id: bailarinId,
    nombre: d.nombre,
    cuadro_id: d.cuadroId,
    genero: d.genero,
    categoria: d.categoria,
    propietario: d.propietario,
    color: d.color,
    talla_o_numero: d.tallaONumero,
    comentarios: d.comentarios,
  });

  if (error) {
    return { success: false, error: "No se pudo guardar la prenda" };
  }

  revalidatePath(BAILARIN_HOME);
  return { success: true, data: undefined };
}

export async function eliminarPropuestaAction(
  id: string,
): Promise<Result<void, string>> {
  const bailarinId = await getBailarinIdActual();
  if (!bailarinId) {
    return { success: false, error: "No autorizado" };
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("prendas_propuestas")
    .delete()
    .eq("id", id)
    .eq("bailarin_id", bailarinId)
    .eq("estado_revision", "pendiente")
    .select("id");

  if (error || !data?.length) {
    return {
      success: false,
      error: "Solo puedes eliminar prendas pendientes de revisión",
    };
  }

  revalidatePath(BAILARIN_HOME);
  return { success: true, data: undefined };
}
