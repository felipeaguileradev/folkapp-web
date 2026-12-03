// Helpers de presentación compartidos por la vista de tarjetas y la de tabla

/**
 * Hasta 2 iniciales del nombre. Tolera espacios repetidos o al borde,
 * nombres de una sola palabra y caracteres fuera del BMP (emoji).
 */
export function getInitials(name: string): string {
  const initials = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase();
  return initials || "?";
}

export const ORDEN_LABELS = {
  nombre: "Nombre (A–Z)",
  ingreso: "Ingreso más reciente",
  prendas: "Más prendas",
} as const;
