// Consultas de servidor para el resumen que muestra cada tarjeta del listado.
// Solo importar desde server components.

import type { SupabaseClient } from "@supabase/supabase-js";

export interface ResumenTarjetaBailarin {
  /** Prendas que el bailarín tiene en su poder (prendas.bailarin_actual) */
  prendas: number;
  /** De esas, cuántas están en un préstamo con fecha de devolución vencida */
  prestamosVencidos: number;
  /** Tiene una cuenta del portal vinculada */
  tieneAcceso: boolean;
}

const TIPOS_PRESTAMO = ["Préstamo interno", "Préstamo externo"];

/** Fecha local de hoy (YYYY-MM-DD) para comparar con columnas `date` */
function hoyISO(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/**
 * Resumen por bailarín para las tarjetas de una página del listado.
 * Hace 3 consultas en total (no una por bailarín).
 * El criterio de "vencido" es el mismo que usan las alertas (prestamo_vencido).
 */
export async function obtenerResumenTarjetas(
  client: SupabaseClient,
  bailarinIds: string[],
): Promise<Record<string, ResumenTarjetaBailarin>> {
  const resumen: Record<string, ResumenTarjetaBailarin> = {};
  if (bailarinIds.length === 0) return resumen;

  for (const id of bailarinIds) {
    resumen[id] = { prendas: 0, prestamosVencidos: 0, tieneAcceso: false };
  }

  const [prendasRes, accesoRes] = await Promise.all([
    client
      .from("prendas")
      .select("id, bailarin_actual")
      .in("bailarin_actual", bailarinIds),
    client.from("bailarines").select("id, user_id").in("id", bailarinIds),
  ]);

  if (prendasRes.error) {
    throw new Error(`Error al contar prendas: ${prendasRes.error.message}`);
  }
  if (accesoRes.error) {
    throw new Error(`Error al leer accesos: ${accesoRes.error.message}`);
  }

  for (const row of accesoRes.data as { id: string; user_id: string | null }[]) {
    if (resumen[row.id]) resumen[row.id].tieneAcceso = !!row.user_id;
  }

  const prendas = prendasRes.data as { id: string; bailarin_actual: string }[];
  const duenoPorPrenda = new Map<string, string>();
  for (const prenda of prendas) {
    duenoPorPrenda.set(prenda.id, prenda.bailarin_actual);
    resumen[prenda.bailarin_actual].prendas += 1;
  }

  if (prendas.length === 0) return resumen;

  const { data: vencidos, error } = await client
    .from("movimientos")
    .select("prenda_id")
    .eq("devuelta", false)
    .in("tipo", TIPOS_PRESTAMO)
    .lt("fecha_devolucion_esperada", hoyISO())
    .in("prenda_id", Array.from(duenoPorPrenda.keys()));

  if (error) {
    throw new Error(`Error al leer préstamos vencidos: ${error.message}`);
  }

  // Una prenda cuenta una sola vez aunque tuviera varios movimientos abiertos
  const prendasVencidas = new Set(
    (vencidos as { prenda_id: string }[]).map((m) => m.prenda_id),
  );
  prendasVencidas.forEach((prendaId) => {
    const dueno = duenoPorPrenda.get(prendaId);
    if (dueno) resumen[dueno].prestamosVencidos += 1;
  });

  return resumen;
}
