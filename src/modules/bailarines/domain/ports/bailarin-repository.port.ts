// Puerto del repositorio de bailarines

import { GeneroBailarin, Pagination, PaginatedResult } from "@/shared/types";
import {
  Bailarin,
  CreateBailarinDTO,
  UpdateBailarinDTO,
} from "../entities/bailarin.entity";

/** Filtros disponibles para buscar bailarines */
export interface BailarinFilters {
  cuadroId?: string;
  genero?: GeneroBailarin;
  activo?: boolean;
  /** Texto a buscar en el nombre completo (coincidencia parcial, sin distinguir mayúsculas) */
  q?: string;
  /** Solo bailarines sin ningún cuadro asignado (excluye a cuadroId) */
  sinCuadro?: boolean;
}

/** Criterios de orden del listado */
export type BailarinOrden = "nombre" | "ingreso" | "prendas";

export const BAILARIN_ORDENES: readonly BailarinOrden[] = [
  "nombre",
  "ingreso",
  "prendas",
];

/** Contrato del repositorio de bailarines */
export interface BailarinRepository {
  findById(id: string): Promise<Bailarin | null>;
  findAll(
    filters: BailarinFilters,
    pagination: Pagination,
    /** Por defecto "nombre" (alfabético) */
    orden?: BailarinOrden,
  ): Promise<PaginatedResult<Bailarin>>;
  findByCuadro(cuadroId: string): Promise<Bailarin[]>;
  create(bailarin: CreateBailarinDTO): Promise<Bailarin>;
  update(id: string, data: UpdateBailarinDTO): Promise<Bailarin>;
  setActivo(id: string, activo: boolean): Promise<void>;
}
