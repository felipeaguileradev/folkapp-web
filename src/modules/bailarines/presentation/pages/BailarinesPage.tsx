import { createClient } from "@/shared/lib/supabase/server";
import { SupabaseBailarinRepository } from "../../infrastructure/repositories/supabase-bailarin.repository";
import { SupabaseCuadroRepository } from "@/modules/cuadros/infrastructure/repositories/supabase-cuadro.repository";
import {
  obtenerResumenTarjetas,
  type ResumenTarjetaBailarin,
} from "../../infrastructure/resumen-tarjetas.queries";
import {
  obtenerConteosBailarines,
  type ConteosBailarines,
} from "../../infrastructure/conteos-bailarines.queries";
import { BailarinesContent } from "../components/BailarinesContent";
import {
  BAILARINES_PAGE_SIZE,
  parseListadoParams,
  type BailarinesSearchParams,
} from "../lib/listado-params";
import type { BailarinOrden } from "../../domain";

interface BailarinesPageProps {
  searchParams?: BailarinesSearchParams;
}

export async function BailarinesPage({ searchParams }: BailarinesPageProps) {
  const supabase = createClient();
  const repository = new SupabaseBailarinRepository(supabase);
  const { page, filters, orden: ordenPedido, vista } =
    parseListadoParams(searchParams);
  const pagination = { page, pageSize: BAILARINES_PAGE_SIZE };

  const listar = async () => {
    try {
      return {
        result: await repository.findAll(filters, pagination, ordenPedido),
        orden: ordenPedido,
      };
    } catch (error) {
      // El orden por prendas depende de la migración prendas_asignadas;
      // si aún no está aplicada, se vuelve al orden alfabético.
      if (ordenPedido !== "prendas") throw error;
      console.error("Orden por prendas no disponible:", error);
      return {
        result: await repository.findAll(filters, pagination, "nombre"),
        orden: "nombre" as BailarinOrden,
      };
    }
  };

  const cargarCuadros = async (): Promise<Record<string, string>> => {
    try {
      const cuadros = await new SupabaseCuadroRepository().findAll();
      return Object.fromEntries(cuadros.map((c) => [c.id, c.nombre]));
    } catch {
      return {}; // Continuar sin nombres de cuadros
    }
  };

  const cargarConteos = async (): Promise<ConteosBailarines | null> => {
    try {
      return await obtenerConteosBailarines(supabase, filters);
    } catch {
      return null; // Los filtros rápidos se muestran sin números
    }
  };

  const [{ result, orden }, cuadrosMap, conteos] = await Promise.all([
    listar(),
    cargarCuadros(),
    cargarConteos(),
  ]);

  // Resumen de prendas y acceso por bailarín; si falla, se muestra sin él
  let resumenes: Record<string, ResumenTarjetaBailarin> = {};
  try {
    resumenes = await obtenerResumenTarjetas(
      supabase,
      result.data.map((b) => b.id),
    );
  } catch {
    // Continuar sin resumen
  }

  return (
    <BailarinesContent
      bailarines={result.data}
      total={result.total}
      page={result.page}
      totalPages={result.totalPages}
      pageSize={result.pageSize}
      filters={filters}
      orden={orden}
      ordenNoDisponible={orden !== ordenPedido}
      vista={vista}
      conteos={conteos}
      cuadrosMap={cuadrosMap}
      resumenes={resumenes}
    />
  );
}
