// Conteos para los filtros rápidos del listado. Solo importar desde server components.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { BailarinFilters } from "../domain";
import { applyBailarinFilters } from "./repositories/supabase-bailarin.repository";

export interface ConteosBailarines {
  /** Bailarines registrados, sin ningún filtro */
  registrados: number;
  /** Activos / inactivos dentro del resto de filtros (ignora el filtro de estado) */
  activos: number;
  inactivos: number;
  /** Sin cuadro dentro del resto de filtros (ignora el filtro de cuadro) */
  sinCuadro: number;
}

/**
 * Cada conteo ignora el filtro que él mismo controla, así el número indica
 * cuántos resultados habría al elegir esa opción (como EstadoCountsBar en inventario).
 */
export async function obtenerConteosBailarines(
  client: SupabaseClient,
  filters: BailarinFilters,
): Promise<ConteosBailarines> {
  const { activo: _activo, ...sinEstado } = filters;
  const { sinCuadro: _sinCuadro, cuadroId: _cuadroId, ...sinFiltroCuadro } =
    filters;

  const contar = async (f: BailarinFilters): Promise<number> => {
    const { count, error } = await applyBailarinFilters(
      client.from("bailarines").select("id", { count: "exact", head: true }),
      f,
    );
    if (error) throw new Error(`Error al contar bailarines: ${error.message}`);
    return count ?? 0;
  };

  const [registrados, activos, inactivos, sinCuadro] = await Promise.all([
    contar({}),
    contar({ ...sinEstado, activo: true }),
    contar({ ...sinEstado, activo: false }),
    contar({ ...sinFiltroCuadro, sinCuadro: true }),
  ]);

  return { registrados, activos, inactivos, sinCuadro };
}
