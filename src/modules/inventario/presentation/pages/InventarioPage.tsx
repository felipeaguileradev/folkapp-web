import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/shared/lib/supabase/server";
import { SupabasePrendaRepository } from "../../infrastructure/repositories";
import { SupabaseCuadroRepository } from "@/modules/cuadros/infrastructure/repositories";
import { InventarioContent } from "../components/InventarioContent";
import type { Prenda } from "../../domain/entities";
import type { EstadoCounts, PrendaFilters } from "../../domain/ports";
import type { Pagination } from "@/shared/types";

interface InventarioPageProps {
  searchParams?: {
    page?: string;
    cuadroId?: string;
    genero?: string;
    categoria?: string;
    estado?: string;
    propietario?: string;
    q?: string;
  };
}

export async function InventarioPage({ searchParams }: InventarioPageProps) {
  const supabase = createClient();
  const repository = new SupabasePrendaRepository(supabase);
  const cuadroRepository = new SupabaseCuadroRepository();

  const page = Number(searchParams?.page) || 1;
  const pageSize = 10;

  const filters: PrendaFilters = {};
  if (searchParams?.cuadroId) filters.cuadroId = searchParams.cuadroId;
  if (searchParams?.genero)
    filters.genero = searchParams.genero as PrendaFilters["genero"];
  if (searchParams?.categoria)
    filters.categoria = searchParams.categoria as PrendaFilters["categoria"];
  if (searchParams?.estado)
    filters.estado = searchParams.estado as PrendaFilters["estado"];
  if (searchParams?.propietario)
    filters.propietario =
      searchParams.propietario as PrendaFilters["propietario"];

  const pagination: Pagination = { page, pageSize };

  // Si hay búsqueda, usar search; si no, usar findAll con paginación
  const searchQuery = (searchParams?.q ?? "").trim();

  const [cuadros, summary] = await Promise.all([
    cuadroRepository.findAll(),
    repository.getSummary(),
  ]);

  if (searchQuery.length >= 2) {
    // Se busca sin el filtro de estado para poder contar por estado
    // y luego se filtra en memoria por el estado seleccionado.
    const { estado: _estado, ...filtersSinEstado } = filters;
    const allResults = await repository.search(searchQuery, filtersSinEstado);
    const estadoCounts = countEstados(allResults);
    const results = filters.estado
      ? allResults.filter((p) => p.estado === filters.estado)
      : allResults;
    const bailarinNombres = await getBailarinNombres(supabase, results);

    return (
      <InventarioContent
        prendas={results}
        total={results.length}
        page={1}
        totalPages={1}
        pageSize={pageSize}
        filters={filters}
        searchQuery={searchQuery}
        cuadros={cuadros}
        summary={summary}
        estadoCounts={estadoCounts}
        bailarinNombres={bailarinNombres}
      />
    );
  }

  const [result, estadoCounts] = await Promise.all([
    repository.findAll(filters, pagination),
    repository.countByEstado(filters),
  ]);
  const bailarinNombres = await getBailarinNombres(supabase, result.data);

  return (
    <InventarioContent
      prendas={result.data}
      total={result.total}
      page={result.page}
      totalPages={result.totalPages}
      pageSize={result.pageSize}
      filters={filters}
      searchQuery={searchQuery}
      cuadros={cuadros}
      summary={summary}
      estadoCounts={estadoCounts}
      bailarinNombres={bailarinNombres}
    />
  );
}

function countEstados(prendas: Prenda[]): EstadoCounts {
  const counts: EstadoCounts = {
    Disponible: 0,
    "En uso": 0,
    "En reparación": 0,
    Faltante: 0,
    Prestada: 0,
    "Dada de baja": 0,
  };
  for (const prenda of prendas) counts[prenda.estado] += 1;
  return counts;
}

/** Obtiene los nombres de los bailarines asignados a las prendas visibles */
async function getBailarinNombres(
  supabase: SupabaseClient,
  prendas: Prenda[],
): Promise<Record<string, string>> {
  const ids = Array.from(
    new Set(
      prendas
        .map((p) => p.bailarinActualId)
        .filter((id): id is string => !!id),
    ),
  );
  if (ids.length === 0) return {};

  const { data, error } = await supabase
    .from("bailarines")
    .select("id, nombre_completo")
    .in("id", ids);

  // Si falla, la tabla se muestra igual, solo sin los nombres
  if (error || !data) return {};

  return Object.fromEntries(
    (data as Array<{ id: string; nombre_completo: string }>).map((b) => [
      b.id,
      b.nombre_completo,
    ]),
  );
}
