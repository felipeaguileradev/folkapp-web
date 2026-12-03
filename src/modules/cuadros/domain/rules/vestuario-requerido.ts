/**
 * Vestuario requerido de un bailarín: cruza las prendas que tiene con la
 * plantilla (prendas obligatorias) de cada cuadro que baila.
 *
 * Una prenda cubre un ítem de plantilla si está vinculada a él
 * explícitamente (tabla prendas_plantilla) o, como respaldo, si se usa en
 * ese cuadro y coincide en categoría y nombre. Cada prenda cubre a lo más un
 * ítem por cuadro, y cada ítem lo cubre a lo más una prenda.
 */
import {
  cuadroParaAgrupar,
  prendaUsaCuadro,
} from "@/modules/inventario/domain/rules";

interface ItemPlantilla {
  id: string;
  cuadroId: string;
  categoria: string;
  nombrePrenda: string;
  orden: number;
}

interface PrendaConCuadros {
  id: string;
  cuadroId: string;
  cuadrosAdicionales?: readonly string[] | null;
  categoria: string;
  nombre: string;
}

export interface VinculoPrendaPlantilla {
  prendaId: string;
  plantillaItemId: string;
}

export interface RequeridoEstado<I, P> {
  item: I;
  /** Prenda que lo cubre, o null si falta */
  prenda: P | null;
  /** Cómo se determinó: vínculo explícito o coincidencia de nombre */
  via: "vinculo" | "nombre" | null;
}

export interface SeccionVestuario<I, P> {
  cuadroId: string;
  /** ¿El bailarín baila este cuadro? */
  activo: boolean;
  requeridos: RequeridoEstado<I, P>[];
  /** Prendas del bailarín en este cuadro que no cubren ningún ítem */
  otras: P[];
  cubiertos: number;
  total: number;
}

const normalizarNombre = (nombre: string) => nombre.trim().toLowerCase();

export function armarVestuarioBailarin<
  I extends ItemPlantilla,
  P extends PrendaConCuadros,
>(input: {
  cuadrosActivos: readonly string[];
  plantillasPorCuadro: Record<string, readonly I[]>;
  prendas: readonly P[];
  vinculos: readonly VinculoPrendaPlantilla[];
}): SeccionVestuario<I, P>[] {
  const { cuadrosActivos, plantillasPorCuadro, prendas, vinculos } = input;

  const itemsVinculados = new Map<string, Set<string>>(); // prendaId → itemIds
  for (const v of vinculos) {
    const set = itemsVinculados.get(v.prendaId) ?? new Set<string>();
    set.add(v.plantillaItemId);
    itemsVinculados.set(v.prendaId, set);
  }

  const usadas = new Set<string>(); // prendas que cubren algún ítem
  const secciones: SeccionVestuario<I, P>[] = [];

  for (const cuadroId of cuadrosActivos) {
    const items = [...(plantillasPorCuadro[cuadroId] ?? [])].sort(
      (a, b) => a.orden - b.orden,
    );
    const idsDelCuadro = new Set(items.map((i) => i.id));
    const usadasEnCuadro = new Set<string>();
    const requeridos: RequeridoEstado<I, P>[] = items.map((item) => ({
      item,
      prenda: null,
      via: null,
    }));

    // 1. Vínculos explícitos
    for (const req of requeridos) {
      const prenda = prendas.find(
        (p) =>
          !usadasEnCuadro.has(p.id) &&
          itemsVinculados.get(p.id)?.has(req.item.id),
      );
      if (prenda) {
        req.prenda = prenda;
        req.via = "vinculo";
        usadasEnCuadro.add(prenda.id);
      }
    }

    // 2. Respaldo: categoría + nombre, solo prendas sin vínculo a otro
    //    ítem de este cuadro
    for (const req of requeridos) {
      if (req.prenda) continue;
      const prenda = prendas.find(
        (p) =>
          !usadasEnCuadro.has(p.id) &&
          prendaUsaCuadro(p, cuadroId) &&
          p.categoria === req.item.categoria &&
          normalizarNombre(p.nombre) ===
            normalizarNombre(req.item.nombrePrenda) &&
          !Array.from(itemsVinculados.get(p.id) ?? []).some((id) =>
            idsDelCuadro.has(id),
          ),
      );
      if (prenda) {
        req.prenda = prenda;
        req.via = "nombre";
        usadasEnCuadro.add(prenda.id);
      }
    }

    usadasEnCuadro.forEach((id) => usadas.add(id));
    secciones.push({
      cuadroId,
      activo: true,
      requeridos,
      otras: [],
      cubiertos: requeridos.filter((r) => r.prenda).length,
      total: requeridos.length,
    });
  }

  // Prendas que no cubren ningún ítem: bajo el cuadro que corresponda
  for (const prenda of prendas) {
    if (usadas.has(prenda.id)) continue;
    const cuadroId = cuadroParaAgrupar(prenda, cuadrosActivos);
    let seccion = secciones.find((s) => s.cuadroId === cuadroId);
    if (!seccion) {
      seccion = {
        cuadroId,
        activo: false,
        requeridos: [],
        otras: [],
        cubiertos: 0,
        total: 0,
      };
      secciones.push(seccion);
    }
    seccion.otras.push(prenda);
  }

  return secciones;
}
