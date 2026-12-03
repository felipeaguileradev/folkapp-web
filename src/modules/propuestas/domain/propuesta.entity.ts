import type { Categoria, Genero, Propietario } from "@/shared/types";

export type EstadoRevision = "pendiente" | "aprobada" | "rechazada";

/** Prenda anotada por un bailarín, pendiente de revisión por un admin */
export interface Propuesta {
  id: string;
  bailarinId: string;
  nombre: string;
  cuadroId: string;
  genero: Genero;
  categoria: Categoria;
  propietario: Propietario;
  color: string | null;
  tallaONumero: string | null;
  comentarios: string | null;
  estadoRevision: EstadoRevision;
  motivoRechazo: string | null;
  prendaId: string | null;
  revisadoAt: Date | null;
  createdAt: Date;
}

/** Propuesta con datos para la pantalla de revisión */
export interface PropuestaConDetalle extends Propuesta {
  bailarinNombre: string;
  cuadroNombre: string;
}
