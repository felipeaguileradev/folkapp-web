import { redirect } from "next/navigation";
import { createClient } from "@/shared/lib/supabase/server";
import { getCurrentUser } from "@/shared/lib/auth/server";
import { logoutAction } from "@/modules/auth/presentation/actions";
import { Button } from "@/shared/components/ui/button";
import type { GeneroBailarin } from "@/shared/types";
import { cuadroParaAgrupar } from "@/modules/inventario/domain/rules";
import {
  PROPUESTA_PORTAL_SELECT,
  propuestaToDomain,
  type PropuestaRow,
} from "../../infrastructure/propuesta.mapper";
import {
  MisPrendasContent,
  type PrendaAsignadaResumen,
} from "../components/MisPrendasContent";

export async function MisPrendasPage() {
  const current = await getCurrentUser();
  if (!current) redirect("/login");

  const supabase = createClient();
  const { data: bailarin } = await supabase
    .from("bailarines")
    .select("id, nombre_completo, genero, cuadros_activos")
    .eq("user_id", current.user.id)
    .maybeSingle();

  if (!bailarin) {
    return (
      <div className="space-y-4 text-center py-12">
        <p className="text-muted-foreground">
          Tu cuenta no está vinculada a ningún bailarín. Contacta al equipo de
          vestuario.
        </p>
        <form
          action={async () => {
            "use server";
            await logoutAction();
            redirect("/login");
          }}
        >
          <Button variant="outline" type="submit">
            Cerrar sesión
          </Button>
        </form>
      </div>
    );
  }

  const [cuadrosRes, prendasRes, propuestasRes] = await Promise.all([
    supabase.from("cuadros").select("id, nombre").order("nombre"),
    supabase
      .from("prendas")
      .select(
        "id, nombre, codigo_identificador, categoria, cuadro_id, cuadros_adicionales, talla_o_numero",
      )
      .eq("bailarin_actual", bailarin.id)
      .order("nombre"),
    supabase
      .from("prendas_propuestas")
      .select(PROPUESTA_PORTAL_SELECT)
      .eq("bailarin_id", bailarin.id)
      .order("created_at", { ascending: false }),
  ]);

  const prendasAsignadas: PrendaAsignadaResumen[] = (prendasRes.data ?? []).map(
    (p) => ({
      id: p.id,
      nombre: p.nombre,
      codigo: p.codigo_identificador,
      categoria: p.categoria,
      // Prendas de varios cuadros: bajo el cuadro que baila el bailarín
      cuadroId: cuadroParaAgrupar(
        { cuadroId: p.cuadro_id, cuadrosAdicionales: p.cuadros_adicionales },
        (bailarin.cuadros_activos as string[] | null) ?? [],
      ),
      talla: p.talla_o_numero,
    }),
  );

  return (
    <MisPrendasContent
      nombreBailarin={bailarin.nombre_completo}
      genero={bailarin.genero as GeneroBailarin}
      cuadros={cuadrosRes.data ?? []}
      prendasAsignadas={prendasAsignadas}
      propuestas={((propuestasRes.data ?? []) as PropuestaRow[]).map(
        propuestaToDomain,
      )}
    />
  );
}
