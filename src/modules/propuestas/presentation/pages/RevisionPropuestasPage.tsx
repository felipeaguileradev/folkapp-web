import { createClient } from "@/shared/lib/supabase/server";
import {
  PROPUESTA_DETALLE_SELECT,
  propuestaDetalleToDomain,
  type PropuestaDetalleRow,
} from "../../infrastructure/propuesta.mapper";
import {
  RevisionPropuestasContent,
  type VistaRevision,
} from "../components/RevisionPropuestasContent";

const LIMITE_REVISADAS = 100;

interface RevisionPropuestasPageProps {
  vista: VistaRevision;
}

export async function RevisionPropuestasPage({
  vista,
}: RevisionPropuestasPageProps) {
  const supabase = createClient();

  const listaQuery =
    vista === "revisadas"
      ? supabase
          .from("prendas_propuestas")
          .select(PROPUESTA_DETALLE_SELECT)
          .in("estado_revision", ["aprobada", "rechazada"])
          .order("revisado_at", { ascending: false, nullsFirst: false })
          .limit(LIMITE_REVISADAS)
      : supabase
          .from("prendas_propuestas")
          .select(PROPUESTA_DETALLE_SELECT)
          .eq("estado_revision", "pendiente")
          .order("created_at", { ascending: true });

  const [{ data }, { count }] = await Promise.all([
    listaQuery,
    supabase
      .from("prendas_propuestas")
      .select("id", { count: "exact", head: true })
      .eq("estado_revision", "pendiente"),
  ]);

  const propuestas = ((data ?? []) as PropuestaDetalleRow[]).map(
    propuestaDetalleToDomain,
  );

  return (
    <div className="py-6">
      <RevisionPropuestasContent
        vista={vista}
        propuestas={propuestas}
        totalPendientes={count ?? 0}
        limiteRevisadas={LIMITE_REVISADAS}
      />
    </div>
  );
}
