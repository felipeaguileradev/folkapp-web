"use server";

// Server actions del portal del bailarín.
// La seguridad real está en RLS (prendas_propuestas); aquí se valida el rol
// para devolver mensajes claros.

import { revalidatePath } from "next/cache";
import { createClient } from "@/shared/lib/supabase/server";
import { getCurrentUser } from "@/shared/lib/auth/server";
import { BAILARIN_HOME } from "@/shared/lib/auth/roles";
import { createPropuestaSchema } from "@/shared/lib/validations/propuesta.schema";
import type { z } from "zod";
import type { Result } from "@/shared/types";

type CreatePropuestaData = z.output<typeof createPropuestaSchema>;

function toRow(d: CreatePropuestaData) {
  return {
    nombre: d.nombre,
    cuadro_id: d.cuadroId,
    genero: d.genero,
    categoria: d.categoria,
    propietario: d.propietario,
    color: d.color,
    talla_o_numero: d.tallaONumero,
    comentarios: d.comentarios,
  };
}

async function getBailarinActual(): Promise<{
  id: string;
  genero: string | null;
} | null> {
  const current = await getCurrentUser();
  if (!current || current.role !== "bailarin") return null;

  const supabase = createClient();
  const { data } = await supabase
    .from("bailarines")
    .select("id, genero")
    .eq("user_id", current.user.id)
    .maybeSingle();

  return data ? { id: data.id, genero: data.genero ?? null } : null;
}

async function getBailarinIdActual(): Promise<string | null> {
  return (await getBailarinActual())?.id ?? null;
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
    return {
      success: false,
      error: "Tu cuenta no está vinculada a un bailarín",
    };
  }

  const supabase = createClient();
  const { error } = await supabase.from("prendas_propuestas").insert({
    bailarin_id: bailarinId,
    ...toRow(parsed.data),
  });

  if (error) {
    return { success: false, error: "No se pudo guardar la prenda" };
  }

  revalidatePath(BAILARIN_HOME);
  return { success: true, data: undefined };
}

/**
 * Edita una anotación pendiente o rechazada. Al guardar vuelve a quedar
 * pendiente (si estaba rechazada, se reenvía a revisión).
 */
export async function actualizarPropuestaAction(
  id: string,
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
    return { success: false, error: "No autorizado" };
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("prendas_propuestas")
    .update({
      ...toRow(parsed.data),
      estado_revision: "pendiente",
      motivo_rechazo: null,
      revisado_por: null,
      revisado_at: null,
    })
    .eq("id", id)
    .eq("bailarin_id", bailarinId)
    .in("estado_revision", ["pendiente", "rechazada"])
    // Las elegidas del inventario no se editan (sus datos son los de la prenda)
    .is("prenda_existente_id", null)
    .eq("tipo", "alta")
    .select("id");

  if (error || !data?.length) {
    return {
      success: false,
      error: "Esta prenda no se puede editar",
    };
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
    .in("estado_revision", ["pendiente", "rechazada"])
    .select("id");

  if (error || !data?.length) {
    return {
      success: false,
      error: "Esta prenda ya fue aprobada y no se puede eliminar",
    };
  }

  revalidatePath(BAILARIN_HOME);
  return { success: true, data: undefined };
}

/** Prenda del inventario tal como la ve el bailarín al elegir */
export interface CatalogoPrenda {
  id: string;
  codigo: string;
  nombre: string;
  cuadroId: string;
  /** Otros cuadros en que se usa (además del principal) */
  cuadrosAdicionales: string[];
  genero: string;
  categoria: string;
  color: string | null;
  talla: string | null;
  identificadorFisico: string | null;
  estado: string;
  /** Ya está asignada a este bailarín */
  esMia: boolean;
  /** Ya la anotó y está pendiente de revisión */
  yaAnotada: boolean;
}

interface CatalogoRow {
  id: string;
  codigo_identificador: string;
  nombre: string;
  cuadro_id: string;
  /** Puede faltar si la migración aún no se aplicó */
  cuadros_adicionales?: string[] | null;
  genero: string;
  categoria: string;
  color: string | null;
  talla_o_numero: string | null;
  identificador_fisico: string | null;
  propietario: string;
  estado: string;
  es_mia: boolean;
}

async function idsAnotadosPendientes(bailarinId: string): Promise<Set<string>> {
  const supabase = createClient();
  const { data } = await supabase
    .from("prendas_propuestas")
    .select("prenda_existente_id")
    .eq("bailarin_id", bailarinId)
    .eq("estado_revision", "pendiente")
    .eq("tipo", "alta")
    .not("prenda_existente_id", "is", null);
  return new Set((data ?? []).map((r) => r.prenda_existente_id as string));
}

/** Inventario del ballet para que el bailarín elija las prendas que tiene */
export async function obtenerCatalogoAction(): Promise<
  Result<CatalogoPrenda[], string>
> {
  const bailarin = await getBailarinActual();
  if (!bailarin) return { success: false, error: "No autorizado" };

  const supabase = createClient();
  const [{ data, error }, anotadas] = await Promise.all([
    supabase.rpc("catalogo_prendas_portal"),
    idsAnotadosPendientes(bailarin.id),
  ]);

  if (error) {
    return { success: false, error: "No se pudo cargar el inventario" };
  }

  // Solo prendas de su género (y unisex); sin género asignado, todas
  const delGenero = (r: CatalogoRow) =>
    !bailarin.genero || r.genero === bailarin.genero || r.genero === "Unisex";

  return {
    success: true,
    data: ((data ?? []) as CatalogoRow[]).filter(delGenero).map((r) => ({
      id: r.id,
      codigo: r.codigo_identificador,
      nombre: r.nombre,
      cuadroId: r.cuadro_id,
      cuadrosAdicionales: r.cuadros_adicionales ?? [],
      genero: r.genero,
      categoria: r.categoria,
      color: r.color,
      talla: r.talla_o_numero,
      identificadorFisico: r.identificador_fisico,
      estado: r.estado,
      esMia: r.es_mia,
      yaAnotada: anotadas.has(r.id),
    })),
  };
}

const MAX_SELECCION = 50;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Anota prendas existentes del inventario como "las tengo yo".
 * Quedan pendientes de revisión; se omiten las que ya tiene asignadas
 * o ya anotó.
 */
export async function elegirPrendasInventarioAction(
  prendaIds: string[],
): Promise<Result<{ agregadas: number; omitidas: number }, string>> {
  const ids = Array.from(new Set(prendaIds)).filter((id) => UUID_RE.test(id));
  if (ids.length === 0) {
    return { success: false, error: "Selecciona al menos una prenda" };
  }
  if (ids.length > MAX_SELECCION) {
    return {
      success: false,
      error: `Puedes agregar hasta ${MAX_SELECCION} prendas a la vez`,
    };
  }

  const bailarinId = await getBailarinIdActual();
  if (!bailarinId) return { success: false, error: "No autorizado" };

  const supabase = createClient();
  const [{ data, error }, anotadas] = await Promise.all([
    supabase.rpc("catalogo_prendas_portal", { p_ids: ids }),
    idsAnotadosPendientes(bailarinId),
  ]);
  if (error) {
    return { success: false, error: "No se pudo cargar el inventario" };
  }

  const elegibles = ((data ?? []) as CatalogoRow[]).filter(
    (r) => !r.es_mia && !anotadas.has(r.id),
  );

  if (elegibles.length > 0) {
    const { error: insertError } = await supabase
      .from("prendas_propuestas")
      .insert(
        elegibles.map((r) => ({
          bailarin_id: bailarinId,
          prenda_existente_id: r.id,
          nombre: r.nombre,
          cuadro_id: r.cuadro_id,
          genero: r.genero,
          categoria: r.categoria,
          propietario: r.propietario,
          color: r.color,
          talla_o_numero: r.talla_o_numero,
        })),
      );

    if (insertError) {
      return { success: false, error: "No se pudieron agregar las prendas" };
    }
  }

  revalidatePath(BAILARIN_HOME);
  return {
    success: true,
    data: {
      agregadas: elegibles.length,
      omitidas: ids.length - elegibles.length,
    },
  };
}

const MOTIVOS_BAJA_VALIDOS = ["devuelta", "traspasada", "perdida", "otro"];

/**
 * El bailarín avisa que ya no tiene una prenda asignada. Queda pendiente;
 * al aprobarla el admin, la prenda se desasigna.
 */
export async function solicitarBajaAction(input: {
  prendaId: string;
  motivo: string;
  comentario?: string;
}): Promise<Result<void, string>> {
  const comentario = (input.comentario ?? "").trim().slice(0, 500) || null;
  if (!UUID_RE.test(input.prendaId)) {
    return { success: false, error: "Prenda inválida" };
  }
  if (!MOTIVOS_BAJA_VALIDOS.includes(input.motivo)) {
    return { success: false, error: "Elige un motivo" };
  }
  if (input.motivo === "otro" && !comentario) {
    return { success: false, error: "Cuéntanos qué pasó con la prenda" };
  }

  const bailarinId = await getBailarinIdActual();
  if (!bailarinId) return { success: false, error: "No autorizado" };

  const supabase = createClient();
  const { data: prenda } = await supabase
    .from("prendas")
    .select(
      "id, nombre, cuadro_id, genero, categoria, propietario, color, talla_o_numero",
    )
    .eq("id", input.prendaId)
    .eq("bailarin_actual", bailarinId)
    .maybeSingle();

  if (!prenda) {
    return { success: false, error: "Esta prenda no está asignada a ti" };
  }

  const { error } = await supabase.from("prendas_propuestas").insert({
    bailarin_id: bailarinId,
    tipo: "baja",
    motivo_baja: input.motivo,
    prenda_existente_id: prenda.id,
    nombre: prenda.nombre,
    cuadro_id: prenda.cuadro_id,
    genero: prenda.genero,
    categoria: prenda.categoria,
    propietario: prenda.propietario,
    color: prenda.color,
    talla_o_numero: prenda.talla_o_numero,
    comentarios: comentario,
  });

  if (error) {
    return {
      success: false,
      // 23505 = índice único: ya hay una solicitud pendiente para esta prenda
      error:
        error.code === "23505"
          ? "Ya pediste la baja de esta prenda"
          : "No se pudo enviar la solicitud",
    };
  }

  revalidatePath(BAILARIN_HOME);
  return { success: true, data: undefined };
}
