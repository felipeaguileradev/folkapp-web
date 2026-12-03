import type { Categoria, Genero, Propietario } from "@/shared/types";
import type {
  EstadoRevision,
  MotivoBaja,
  Propuesta,
  PropuestaConDetalle,
  TipoPropuesta,
} from "../domain/propuesta.entity";

interface PrendaExistenteRow {
  codigo_identificador: string;
  estado?: string | null;
  bailarin_actual?: string | null;
  bailarines?: { nombre_completo: string } | null;
}

/** Fila de prendas_propuestas (snake_case) */
export interface PropuestaRow {
  id: string;
  bailarin_id: string;
  tipo?: TipoPropuesta;
  motivo_baja?: MotivoBaja | null;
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
  prenda_existente_id: string | null;
  prenda_existente?: PrendaExistenteRow | null;
  revisado_at: string | null;
  created_at: string;
}

export interface PropuestaDetalleRow extends PropuestaRow {
  bailarines: { nombre_completo: string } | null;
  cuadros: { nombre: string } | null;
}

const FK_PRENDA_EXISTENTE =
  "prendas!prendas_propuestas_prenda_existente_id_fkey";

/** Para el portal del bailarín (solo el código de la prenda elegida) */
export const PROPUESTA_PORTAL_SELECT = `*, prenda_existente:${FK_PRENDA_EXISTENTE}(codigo_identificador)`;

/** Para la revisión (staff): incluye estado y quién tiene la prenda */
export const PROPUESTA_DETALLE_SELECT = `*, bailarines(nombre_completo), cuadros(nombre), prenda_existente:${FK_PRENDA_EXISTENTE}(codigo_identificador, estado, bailarin_actual, bailarines(nombre_completo))`;

export function propuestaToDomain(row: PropuestaRow): Propuesta {
  return {
    id: row.id,
    bailarinId: row.bailarin_id,
    tipo: row.tipo ?? "alta",
    motivoBaja: row.motivo_baja ?? null,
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
    prendaExistenteId: row.prenda_existente_id ?? null,
    prendaExistente: row.prenda_existente
      ? {
          codigo: row.prenda_existente.codigo_identificador,
          estado: row.prenda_existente.estado ?? null,
          bailarinActualId: row.prenda_existente.bailarin_actual ?? null,
          bailarinActualNombre:
            row.prenda_existente.bailarines?.nombre_completo ?? null,
        }
      : null,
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
