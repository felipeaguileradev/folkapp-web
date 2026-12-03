// Lectura de los parámetros de URL del listado de bailarines.
// La URL es la fuente de verdad: filtros, orden, vista y página se pueden compartir.

import {
  BAILARIN_ORDENES,
  type BailarinFilters,
  type BailarinOrden,
} from "../../domain";

export type BailarinVista = "tarjetas" | "tabla";

export const BAILARINES_PAGE_SIZE = 24;

export interface BailarinesSearchParams {
  page?: string;
  cuadroId?: string;
  sinCuadro?: string;
  genero?: string;
  activo?: string;
  q?: string;
  orden?: string;
  vista?: string;
}

export interface ListadoParams {
  page: number;
  filters: BailarinFilters;
  orden: BailarinOrden;
  vista: BailarinVista;
}

/**
 * Estado (`activo`): sin parámetro → solo activos (valor por defecto),
 * "false" → inactivos, "all" → todos. "true" se acepta por compatibilidad.
 */
export function parseListadoParams(
  sp: BailarinesSearchParams | undefined,
): ListadoParams {
  const page = Math.max(1, Math.floor(Number(sp?.page)) || 1);

  const filters: BailarinFilters = {};
  if (sp?.activo !== "all") filters.activo = sp?.activo !== "false";
  if (sp?.sinCuadro === "1") filters.sinCuadro = true;
  else if (sp?.cuadroId) filters.cuadroId = sp.cuadroId;
  if (sp?.genero === "Masculino" || sp?.genero === "Femenino") {
    filters.genero = sp.genero;
  }
  const q = sp?.q?.trim();
  if (q) filters.q = q.slice(0, 100);

  const orden = BAILARIN_ORDENES.includes(sp?.orden as BailarinOrden)
    ? (sp!.orden as BailarinOrden)
    : "nombre";
  const vista: BailarinVista = sp?.vista === "tabla" ? "tabla" : "tarjetas";

  return { page, filters, orden, vista };
}

/** Hay filtros distintos de los valores por defecto (para mostrar "Limpiar") */
export function tieneFiltrosActivos(filters: BailarinFilters): boolean {
  return (
    !!filters.q ||
    !!filters.genero ||
    !!filters.cuadroId ||
    !!filters.sinCuadro ||
    filters.activo !== true
  );
}
