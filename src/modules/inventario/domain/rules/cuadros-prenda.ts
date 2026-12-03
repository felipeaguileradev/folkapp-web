/**
 * Reglas sobre los cuadros de una prenda.
 * Una prenda tiene un cuadro principal (`cuadroId`, define el código) y
 * puede usarse además en otros cuadros (`cuadrosAdicionales`).
 */

interface ConCuadros {
  cuadroId: string;
  cuadrosAdicionales?: readonly string[] | null;
}

/** Todos los cuadros de la prenda: el principal primero */
export function cuadrosDePrenda(prenda: ConCuadros): string[] {
  return [
    prenda.cuadroId,
    ...normalizarCuadrosAdicionales(prenda.cuadroId, prenda.cuadrosAdicionales),
  ];
}

/** ¿La prenda se usa en este cuadro (principal o adicional)? */
export function prendaUsaCuadro(prenda: ConCuadros, cuadroId: string): boolean {
  return (
    prenda.cuadroId === cuadroId ||
    (prenda.cuadrosAdicionales ?? []).includes(cuadroId)
  );
}

/** Quita duplicados, vacíos y el cuadro principal de los adicionales */
export function normalizarCuadrosAdicionales(
  cuadroPrincipal: string,
  adicionales: readonly string[] | null | undefined,
): string[] {
  const vistos = new Set<string>();
  const result: string[] = [];
  for (const id of adicionales ?? []) {
    if (!id || id === cuadroPrincipal || vistos.has(id)) continue;
    vistos.add(id);
    result.push(id);
  }
  return result;
}

/**
 * Cuadro bajo el cual agrupar una prenda para alguien que participa en
 * `cuadrosPreferidos` (ej. los cuadros activos de un bailarín): el principal
 * si participa en él; si no, el primer adicional en que participa; si no
 * participa en ninguno, el principal.
 */
export function cuadroParaAgrupar(
  prenda: ConCuadros,
  cuadrosPreferidos: readonly string[],
): string {
  if (cuadrosPreferidos.includes(prenda.cuadroId)) return prenda.cuadroId;
  const adicional = (prenda.cuadrosAdicionales ?? []).find((id) =>
    cuadrosPreferidos.includes(id),
  );
  return adicional ?? prenda.cuadroId;
}
