"use server";

// Server actions de revisión de prendas propuestas (solo admin).

import { revalidatePath } from "next/cache";
import { createClient } from "@/shared/lib/supabase/server";
import { requireAdmin } from "@/shared/lib/auth/server";
import { BAILARIN_HOME } from "@/shared/lib/auth/roles";
import type { Result } from "@/shared/types";
import { crearPrenda } from "@/modules/inventario/application/use-cases";
import { SupabasePrendaRepository } from "@/modules/inventario/infrastructure/repositories";
import { desasignarPrendaAction } from "@/modules/movimientos/infrastructure/actions";
import {
  PROPUESTA_DETALLE_SELECT,
  propuestaDetalleToDomain,
  type PropuestaDetalleRow,
} from "../propuesta.mapper";
import type { PropuestaConDetalle } from "../../domain/propuesta.entity";

type CuadroName = string;

function revalidar() {
  revalidatePath("/propuestas");
  revalidatePath("/inventario");
  revalidatePath(BAILARIN_HOME);
}

type SupabaseServer = ReturnType<typeof createClient>;

/** Prenda nueva: se crea en el inventario asignada al bailarín ("En uso") */
async function crearPrendaNueva(
  supabase: SupabaseServer,
  propuesta: PropuestaConDetalle,
): Promise<Result<string, string>> {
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
  return result.success
    ? { success: true, data: result.data.id }
    : { success: false, error: result.error };
}

const OBSERVACION_PORTAL = "Declarada por el bailarín en el portal";

/**
 * Prenda existente: se asigna al bailarín con un movimiento (queda en el
 * historial). Si la tenía otro bailarín, se registra un traspaso.
 */
async function asignarPrendaExistente(
  supabase: SupabaseServer,
  propuesta: PropuestaConDetalle,
  adminId: string,
): Promise<Result<string, string>> {
  const prendaId = propuesta.prendaExistenteId as string;
  const { data: prenda, error } = await supabase
    .from("prendas")
    .select("id, estado, bailarin_actual")
    .eq("id", prendaId)
    .maybeSingle();

  if (error || !prenda) {
    return { success: false, error: "La prenda ya no existe en el inventario" };
  }

  if (prenda.bailarin_actual === propuesta.bailarinId) {
    return { success: true, data: prenda.id };
  }

  let rpcError: { message: string } | null = null;
  if (prenda.bailarin_actual) {
    ({ error: rpcError } = await supabase.rpc("traspasar_prenda", {
      p_prenda_id: prenda.id,
      p_bailarin_origen_id: prenda.bailarin_actual,
      p_bailarin_destino_id: propuesta.bailarinId,
      p_registrado_por: adminId,
      p_observacion: OBSERVACION_PORTAL,
    }));
  } else if (prenda.estado === "Disponible") {
    ({ error: rpcError } = await supabase.rpc("asignar_prenda", {
      p_prenda_id: prenda.id,
      p_bailarin_id: propuesta.bailarinId,
      p_tipo: "Asignación",
      p_registrado_por: adminId,
      p_observacion: OBSERVACION_PORTAL,
      p_fecha_devolucion_esperada: null,
    }));
  } else {
    return {
      success: false,
      error: `La prenda está "${prenda.estado}". Cámbiala a Disponible antes de aprobar.`,
    };
  }

  if (rpcError) {
    return {
      success: false,
      error: `No se pudo asignar la prenda: ${rpcError.message}`,
    };
  }
  return { success: true, data: prenda.id };
}

/**
 * Baja: el bailarín ya no tiene la prenda. Se desasigna igual que desde la
 * ficha del bailarín (cierra el movimiento si lo hay). Si se perdió, queda
 * "Faltante" en vez de "Disponible".
 */
async function aplicarBaja(
  supabase: SupabaseServer,
  propuesta: PropuestaConDetalle,
): Promise<Result<string, string>> {
  const prendaId = propuesta.prendaExistenteId as string;
  const { data: prenda, error } = await supabase
    .from("prendas")
    .select("id, bailarin_actual")
    .eq("id", prendaId)
    .maybeSingle();

  if (error || !prenda) {
    return { success: false, error: "La prenda ya no existe en el inventario" };
  }

  // Si ya no la tiene asignada (p.ej. alguien la desasignó antes), solo se aprueba
  if (prenda.bailarin_actual === propuesta.bailarinId) {
    const result = await desasignarPrendaAction({
      prendaId,
      bailarinId: propuesta.bailarinId,
    });
    if (!result.success) return { success: false, error: result.error };
  }

  if (propuesta.motivoBaja === "perdida") {
    const { error: estadoError } = await supabase
      .from("prendas")
      .update({ estado: "Faltante" })
      .eq("id", prendaId)
      .is("bailarin_actual", null);
    if (estadoError) {
      return {
        success: false,
        error: "Se desasignó, pero no se pudo marcar como Faltante",
      };
    }
  }

  return { success: true, data: prendaId };
}

/**
 * Aprueba una propuesta. Si es una prenda nueva, la crea en el inventario;
 * si es una prenda existente, se la asigna al bailarín.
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

  const result =
    propuesta.tipo === "baja"
      ? await aplicarBaja(supabase, propuesta)
      : propuesta.prendaExistenteId
        ? await asignarPrendaExistente(supabase, propuesta, admin.user.id)
        : await crearPrendaNueva(supabase, propuesta);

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
    .update({ prenda_id: result.data })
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
