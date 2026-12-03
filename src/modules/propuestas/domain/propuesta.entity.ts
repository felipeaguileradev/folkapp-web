import type { Categoria, Genero, Propietario } from "@/shared/types";

export type EstadoRevision = "pendiente" | "aprobada" | "rechazada";

/** alta: anotar una prenda que tengo · baja: ya no tengo esta prenda */
export type TipoPropuesta = "alta" | "baja";

export type MotivoBaja = "devuelta" | "traspasada" | "perdida" | "otro";

export const MOTIVOS_BAJA: Record<MotivoBaja, string> = {
  devuelta: "La devolví al ballet",
  traspasada: "La tiene otro bailarín",
  perdida: "Se perdió / no la encuentro",
  otro: "Otro motivo",
};

/** Datos de la prenda del inventario que el bailarín eligió */
export interface PrendaExistenteResumen {
  codigo: string;
  estado: string | null;
  /** Solo visible para staff */
  bailarinActualId: string | null;
  bailarinActualNombre: string | null;
}

/** Prenda anotada por un bailarín, pendiente de revisión por un admin */
export interface Propuesta {
  id: string;
  bailarinId: string;
  tipo: TipoPropuesta;
  motivoBaja: MotivoBaja | null;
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
  /** Si viene, es una prenda que ya existe en el inventario */
  prendaExistenteId: string | null;
  prendaExistente: PrendaExistenteResumen | null;
  revisadoAt: Date | null;
  createdAt: Date;
}

/** Propuesta con datos para la pantalla de revisión */
export interface PropuestaConDetalle extends Propuesta {
  bailarinNombre: string;
  cuadroNombre: string;
}
