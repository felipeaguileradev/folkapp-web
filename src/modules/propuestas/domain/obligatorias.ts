/**
 * Prendas obligatorias en el portal del bailarín ("Mis prendas").
 *
 * Reutiliza la regla del perfil admin (armarVestuarioBailarin) para saber
 * qué obligatorias cubren las prendas que tiene asignadas, y además marca
 * como "en revisión" las que cubriría una anotación pendiente.
 */
import { armarVestuarioBailarin } from "@/modules/cuadros/domain/rules";
import { prendaUsaCuadro } from "@/modules/inventario/domain/rules";

export type EstadoObligatoria = "tiene" | "revision" | "falta";

export interface ObligatoriaPortal {
  /** ID del ítem de plantilla */
  id: string;
  cuadroId: string;
  categoria: string;
  nombrePrenda: string;
  orden: number;
  estado: EstadoObligatoria;
  /** Código de la prenda que la cubre, o nombre de la anotación pendiente */
  detalle: string | null;
}

/** prendaId → IDs de ítems de plantilla que cubre */
export type VinculosPorPrenda = Record<string, string[]>;

interface PrendaConCuadros {
  id: string;
  nombre: string;
  categoria: string;
  cuadroId: string;
  cuadrosAdicionales?: readonly string[] | null;
}

interface AnotacionPendiente {
  id: string;
  nombre: string;
  categoria: string;
  cuadroId: string;
  prendaExistenteId: string | null;
}

interface ItemPlantilla {
  id: string;
  cuadroId: string;
  categoria: string;
  nombrePrenda: string;
  orden: number;
}

const normalizar = (nombre: string) => nombre.trim().toLowerCase();

export function armarObligatoriasPortal(input: {
  cuadrosActivos: readonly string[];
  items: readonly ItemPlantilla[];
  prendas: readonly (PrendaConCuadros & { codigo: string })[];
  vinculos: VinculosPorPrenda;
  anotacionesPendientes: readonly AnotacionPendiente[];
}): ObligatoriaPortal[] {
  const { cuadrosActivos, items, prendas, vinculos, anotacionesPendientes } =
    input;

  const plantillasPorCuadro: Record<string, ItemPlantilla[]> = {};
  for (const item of items) {
    (plantillasPorCuadro[item.cuadroId] ??= []).push(item);
  }

  const secciones = armarVestuarioBailarin({
    cuadrosActivos,
    plantillasPorCuadro,
    prendas,
    vinculos: Object.entries(vinculos).flatMap(([prendaId, itemIds]) =>
      itemIds.map((plantillaItemId) => ({ prendaId, plantillaItemId })),
    ),
  });

  const anotacionesUsadas = new Set<string>();
  const resultado: ObligatoriaPortal[] = [];

  for (const seccion of secciones) {
    for (const req of seccion.requeridos) {
      const item = req.item;
      const base = {
        id: item.id,
        cuadroId: item.cuadroId,
        categoria: item.categoria,
        nombrePrenda: item.nombrePrenda,
        orden: item.orden,
      };
      if (req.prenda) {
        resultado.push({ ...base, estado: "tiene", detalle: req.prenda.codigo });
        continue;
      }
      const anotacion = anotacionesPendientes.find(
        (a) =>
          !anotacionesUsadas.has(a.id) &&
          ((a.prendaExistenteId !== null &&
            (vinculos[a.prendaExistenteId] ?? []).includes(item.id)) ||
            (a.cuadroId === item.cuadroId &&
              a.categoria === item.categoria &&
              normalizar(a.nombre) === normalizar(item.nombrePrenda))),
      );
      if (anotacion) {
        anotacionesUsadas.add(anotacion.id);
        resultado.push({ ...base, estado: "revision", detalle: anotacion.nombre });
      } else {
        resultado.push({ ...base, estado: "falta", detalle: null });
      }
    }
  }

  return resultado;
}

/**
 * ¿Esta prenda del inventario cubre la obligatoria? Por vínculo explícito o,
 * si no está vinculada a otra obligatoria de ese cuadro, por categoría,
 * cuadro y nombre (misma regla que armarVestuarioBailarin).
 */
export function prendaCubreObligatoria(
  prenda: PrendaConCuadros,
  item: Pick<ObligatoriaPortal, "id" | "cuadroId" | "categoria" | "nombrePrenda">,
  vinculos: VinculosPorPrenda,
  itemsDelCuadro: ReadonlySet<string>,
): boolean {
  const vinculados = vinculos[prenda.id] ?? [];
  if (vinculados.includes(item.id)) return true;
  if (vinculados.some((id) => itemsDelCuadro.has(id))) return false;
  return (
    prendaUsaCuadro(prenda, item.cuadroId) &&
    prenda.categoria === item.categoria &&
    normalizar(prenda.nombre) === normalizar(item.nombrePrenda)
  );
}
