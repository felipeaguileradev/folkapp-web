// Implementación del repositorio de bailarines con Supabase

import { SupabaseClient } from "@supabase/supabase-js";
import { PaginatedResult, Pagination } from "@/shared/types";
import {
  Bailarin,
  CreateBailarinDTO,
  UpdateBailarinDTO,
  BailarinRepository,
  BailarinFilters,
  BailarinOrden,
} from "../../domain";
import { BailarinMapper, BailarinRow } from "../mappers/bailarin.mapper";

const TABLE = "bailarines";

/**
 * Mínimo del query builder de PostgREST que usan los filtros.
 * Se usa con un cast interno: comparar estructuralmente el builder real
 * con un genérico hace que TypeScript se pierda (TS2589).
 */
interface FilterableQuery {
  eq(column: string, value: unknown): FilterableQuery;
  contains(column: string, value: string[]): FilterableQuery;
  ilike(column: string, pattern: string): FilterableQuery;
}

/**
 * Aplica los filtros del listado a una consulta sobre `bailarines`.
 * Compartido por el listado y los conteos para que ambos usen el mismo criterio.
 */
export function applyBailarinFilters<T>(query: T, filters: BailarinFilters): T {
  let q = query as unknown as FilterableQuery;
  if (filters.sinCuadro) {
    q = q.eq("cuadros_activos", "{}");
  } else if (filters.cuadroId) {
    q = q.contains("cuadros_activos", [filters.cuadroId]);
  }
  if (filters.genero) {
    q = q.eq("genero", filters.genero);
  }
  if (filters.activo !== undefined) {
    q = q.eq("activo", filters.activo);
  }
  const term = filters.q?.trim();
  if (term) {
    // Escapar comodines de LIKE para que se busquen literalmente
    const escaped = term.replace(/[\\%_]/g, (c) => `\\${c}`);
    q = q.ilike("nombre_completo", `%${escaped}%`);
  }
  return q as unknown as T;
}

export class SupabaseBailarinRepository implements BailarinRepository {
  constructor(private readonly client: SupabaseClient) {}

  async findById(id: string): Promise<Bailarin | null> {
    const { data, error } = await this.client
      .from(TABLE)
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      if (error.code === "PGRST116") return null;
      throw new Error(`Error al obtener bailarín: ${error.message}`);
    }

    return BailarinMapper.toDomain(data as BailarinRow);
  }

  async findAll(
    filters: BailarinFilters,
    pagination: Pagination,
    orden: BailarinOrden = "nombre",
  ): Promise<PaginatedResult<Bailarin>> {
    let query = applyBailarinFilters(
      this.client.from(TABLE).select("*", { count: "exact" }),
      filters,
    );

    if (orden === "ingreso") {
      query = query.order("fecha_ingreso", { ascending: false });
    } else if (orden === "prendas") {
      // Columna calculada public.prendas_asignadas(bailarines)
      query = query.order("prendas_asignadas", { ascending: false });
    }
    // Desempate estable por nombre en todos los órdenes
    query = query.order("nombre_completo", { ascending: true });

    const from = (pagination.page - 1) * pagination.pageSize;
    const to = from + pagination.pageSize - 1;

    const { data, error, count } = await query.range(from, to);

    if (error) {
      throw new Error(`Error al listar bailarines: ${error.message}`);
    }

    const total = count ?? 0;
    const items = (data as BailarinRow[]).map(BailarinMapper.toDomain);

    return {
      data: items,
      total,
      page: pagination.page,
      pageSize: pagination.pageSize,
      totalPages: Math.ceil(total / pagination.pageSize),
    };
  }

  async findByCuadro(cuadroId: string): Promise<Bailarin[]> {
    const { data, error } = await this.client
      .from(TABLE)
      .select("*")
      .contains("cuadros_activos", [cuadroId])
      .eq("activo", true)
      .order("nombre_completo", { ascending: true });

    if (error) {
      throw new Error(
        `Error al buscar bailarines por cuadro: ${error.message}`,
      );
    }

    return (data as BailarinRow[]).map(BailarinMapper.toDomain);
  }

  async create(bailarin: CreateBailarinDTO): Promise<Bailarin> {
    const row = BailarinMapper.toInsertRow(bailarin);

    const { data, error } = await this.client
      .from(TABLE)
      .insert(row)
      .select()
      .single();

    if (error) {
      throw new Error(`Error al crear bailarín: ${error.message}`);
    }

    return BailarinMapper.toDomain(data as BailarinRow);
  }

  async update(id: string, dto: UpdateBailarinDTO): Promise<Bailarin> {
    const row = BailarinMapper.toUpdateRow(dto);

    const { data, error } = await this.client
      .from(TABLE)
      .update(row)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      throw new Error(`Error al actualizar bailarín: ${error.message}`);
    }

    return BailarinMapper.toDomain(data as BailarinRow);
  }

  async setActivo(id: string, activo: boolean): Promise<void> {
    const { error } = await this.client
      .from(TABLE)
      .update({ activo })
      .eq("id", id);

    if (error) {
      throw new Error(`Error al cambiar estado del bailarín: ${error.message}`);
    }
  }
}
