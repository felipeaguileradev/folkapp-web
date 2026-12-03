"use server";

// Server actions de revisión de prendas propuestas (solo admin).

import { revalidatePath } from "next/cache";
import { createClient } from "@/shared/lib/supabase/server";
import { requireAdmin } from "@/shared/lib/auth/server";
import { BAILARIN_HOME } from "@/shared/lib/auth/roles";
import type { Result } from "@/shared/types";
import { crearPrenda } from "@/modules/inventario/application/use-cases";
import { SupabasePrendaRepository } from "@/modules/inventario/infrastructure/repositories";
import {
  PROPUESTA_DETALLE_SELECT,
  propuestaDetalleToDomain,
  type PropuestaDetalleRow,
} from "../propuesta.mapper";

type CuadroName = "Huaso" | "Norte" | "Rapa Nui";

function revalidar() {
  revalidatePath("/propuestas");
  revalidatePath("/inventario");
  revalidatePath(BAILARIN_HOME);
}

/**
 * Aprueba una propuesta: crea la prenda en el inventario asignada al
 * bailarín ("En uso") y marca la propuesta como aprobada.
 */
export async function aprobarPropuestaAction(
  id: string,
): Promise<Result<void, string>> {
  const admin = await requireAdmin();
  if (!admin) {
    return { success: false, error: "Solo un admin puede aprobar prendas" };
  }

  const supabase = createClient();

  // Reclamar la propuesta (evita aprobarla dos veces en paralelo)
  const { data: claimed, error: claimError } = await supabase
    .from("prendas_propuestas")
    .update({
      estado_revision: "aprobada",
      revisado_por: admin.user.id,
      revisado_at: new Date().toISOString(),
      motivo_rechazo: null,
    })
    .eq("id", id)
    .eq("estado_revision", "pendiente")
    .select(PROPUESTA_DETALLE_SELECT)
    .maybeSingle();

  if (claimError) {
    return { success: false, error: "No se pudo aprobar la prenda" };
  }
  if (!claimed) {
    return { success: false, error: "La prenda ya fue revisada" };
  }

  const propuesta = propuestaDetalleToDomain(claimed as PropuestaDetalleRow);

  const result = await crearPrenda(
    { prendaRepository: new SupabasePrendaRepository(supabase) },
    {
      cuadroName: propuesta.cuadroNombre as CuadroName,
      data: {
        nombre: propuesta.nombre,
        cuadroId: propuesta.cuadroId,
        genero: propuesta.genero,
        categoria: propuesta.categoria,
        propietario: propuesta.propietario,
        propietarioNombre:
          propuesta.propietario === "Personal"
            ? propuesta.bailarinNombre
            : null,
        bailarinActualId: propuesta.bailarinId,
        estado: "En uso",
        color: propuesta.color,
        tallaONumero: propuesta.tallaONumero,
        comentarios: propuesta.comentarios,
        fechaIngreso: new Date(),
      },
    },
  );

  if (!result.success) {
    // Devolver a pendiente para poder reintentar
    await supabase
      .from("prendas_propuestas")
      .update({
        estado_revision: "pendiente",
        revisado_por: null,
        revisado_at: null,
      })
      .eq("id", id);
    return { success: false, error: result.error };
  }

  await supabase
    .from("prendas_propuestas")
    .update({ prenda_id: result.data.id })
    .eq("id", id);

  revalidar();
  return { success: true, data: undefined };
}

export async function rechazarPropuestaAction(
  id: string,
  motivo: string,
): Promise<Result<void, string>> {
  const admin = await requireAdmin();
  if (!admin) {
    return { success: false, error: "Solo un admin puede rechazar prendas" };
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("prendas_propuestas")
    .update({
      estado_revision: "rechazada",
      motivo_rechazo: motivo.trim().slice(0, 500) || null,
      revisado_por: admin.user.id,
      revisado_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("estado_revision", "pendiente")
    .select("id");

  if (error) {
    return { success: false, error: "No se pudo rechazar la prenda" };
  }
  if (!data?.length) {
    return { success: false, error: "La prenda ya fue revisada" };
  }

  revalidar();
  return { success: true, data: undefined };
}
