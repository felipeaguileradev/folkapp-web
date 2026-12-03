import type { Categoria, Genero, Propietario } from "@/shared/types";
import type {
  EstadoRevision,
  Propuesta,
  PropuestaConDetalle,
} from "../domain/propuesta.entity";

/** Fila de prendas_propuestas (snake_case) */
export interface PropuestaRow {
  id: string;
  bailarin_id: string;
  nombre: string;
  cuadro_id: string;
  genero: Genero;
  categoria: Categoria;
  propietario: Propietario;
  color: string | null;
  talla_o_numero: string | null;
  comentarios: string | null;
  estado_revision: EstadoRevision;
  motivo_rechazo: string | null;
  prenda_id: string | null;
  revisado_at: string | null;
  created_at: string;
}

export interface PropuestaDetalleRow extends PropuestaRow {
  bailarines: { nombre_completo: string } | null;
  cuadros: { nombre: string } | null;
}

export const PROPUESTA_DETALLE_SELECT =
  "*, bailarines(nombre_completo), cuadros(nombre)";

export function propuestaToDomain(row: PropuestaRow): Propuesta {
  return {
    id: row.id,
    bailarinId: row.bailarin_id,
    nombre: row.nombre,
    cuadroId: row.cuadro_id,
    genero: row.genero,
    categoria: row.categoria,
    propietario: row.propietario,
    color: row.color,
    tallaONumero: row.talla_o_numero,
    comentarios: row.comentarios,
    estadoRevision: row.estado_revision,
    motivoRechazo: row.motivo_rechazo,
    prendaId: row.prenda_id,
    revisadoAt: row.revisado_at ? new Date(row.revisado_at) : null,
    createdAt: new Date(row.created_at),
  };
}

export function propuestaDetalleToDomain(
  row: PropuestaDetalleRow,
): PropuestaConDetalle {
  return {
    ...propuestaToDomain(row),
    bailarinNombre: row.bailarines?.nombre_completo ?? "—",
    cuadroNombre: row.cuadros?.nombre ?? "—",
  };
}
