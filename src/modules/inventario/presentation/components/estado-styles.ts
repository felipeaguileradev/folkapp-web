import type { EstadoPrenda } from "@/shared/types";

/** Orden en que se muestran los estados */
export const ESTADO_ORDER: EstadoPrenda[] = [
  "Disponible",
  "En uso",
  "En reparación",
  "Faltante",
  "Prestada",
  "Dada de baja",
];

/** Estilo del badge de estado */
export const ESTADO_STYLES: Record<EstadoPrenda, string> = {
  Disponible: "bg-green-100 text-green-800 border-green-200",
  "En uso": "bg-blue-100 text-blue-800 border-blue-200",
  "En reparación": "bg-yellow-100 text-yellow-800 border-yellow-200",
  Faltante: "bg-red-100 text-red-800 border-red-200",
  Prestada: "bg-purple-100 text-purple-800 border-purple-200",
  "Dada de baja": "bg-gray-100 text-gray-800 border-gray-200",
};

/** Color del punto indicador de cada estado */
export const ESTADO_DOT: Record<EstadoPrenda, string> = {
  Disponible: "bg-green-500",
  "En uso": "bg-blue-500",
  "En reparación": "bg-yellow-500",
  Faltante: "bg-red-500",
  Prestada: "bg-purple-500",
  "Dada de baja": "bg-gray-400",
};
