// Reglas de dominio sobre las tallas de un bailarín

import type { Tallas } from "../entities/bailarin.entity";

/** Tallas básicas que se esperan de todo bailarín, con su etiqueta legible */
export const TALLAS_BASICAS = [
  { key: "camisa", label: "Camisa" },
  { key: "pantalon", label: "Pantalón" },
  { key: "sombrero", label: "Sombrero" },
  { key: "calzado", label: "Calzado" },
] as const satisfies ReadonlyArray<{ key: keyof Tallas; label: string }>;

/** Etiquetas de las tallas básicas sin registrar (vacías o solo espacios) */
export function tallasFaltantes(tallas: Tallas): string[] {
  return TALLAS_BASICAS.filter(({ key }) => !tallas[key]?.trim()).map(
    ({ label }) => label,
  );
}
