import { createClient } from "@/shared/lib/supabase/server";
import {
  PROPUESTA_DETALLE_SELECT,
  propuestaDetalleToDomain,
  type PropuestaDetalleRow,
} from "../../infrastructure/propuesta.mapper";
import { RevisionPropuestasContent } from "../components/RevisionPropuestasContent";

export async function RevisionPropuestasPage() {
  const supabase = createClient();
  const { data } = await supabase
    .from("prendas_propuestas")
    .select(PROPUESTA_DETALLE_SELECT)
    .eq("estado_revision", "pendiente")
    .order("created_at", { ascending: true });

  const propuestas = ((data ?? []) as PropuestaDetalleRow[]).map(
    propuestaDetalleToDomain,
  );

  return (
    <div className="py-6">
      <RevisionPropuestasContent propuestas={propuestas} />
    </div>
  );
}
