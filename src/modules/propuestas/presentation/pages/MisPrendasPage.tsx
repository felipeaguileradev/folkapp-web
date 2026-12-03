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
  armarObligatoriasPortal,
  type VinculosPorPrenda,
} from "../../domain/obligatorias";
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

  const cuadrosActivos = (bailarin.cuadros_activos as string[] | null) ?? [];

  const [cuadrosRes, prendasRes, propuestasRes, plantillaRes, vinculosRes] =
    await Promise.all([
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
    // Prendas obligatorias de sus cuadros y qué prendas las cubren.
    // Si fallan (ej. migración sin aplicar) la vista sigue sin ellas.
    supabase.rpc("vestuario_requerido_portal"),
    supabase.rpc("vinculos_plantilla_portal"),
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
        cuadrosActivos,
      ),
      talla: p.talla_o_numero,
    }),
  );

  const propuestas = ((propuestasRes.data ?? []) as PropuestaRow[]).map(
    propuestaToDomain,
  );

  const vinculos: VinculosPorPrenda = {};
  for (const v of (vinculosRes.data ?? []) as {
    prenda_id: string;
    plantilla_item_id: string;
  }[]) {
    (vinculos[v.prenda_id] ??= []).push(v.plantilla_item_id);
  }

  const obligatorias = armarObligatoriasPortal({
    cuadrosActivos,
    items: (
      (plantillaRes.data ?? []) as {
        id: string;
        cuadro_id: string;
        categoria: string;
        nombre_prenda: string;
        orden: number;
      }[]
    ).map((r) => ({
      id: r.id,
      cuadroId: r.cuadro_id,
      categoria: r.categoria,
      nombrePrenda: r.nombre_prenda,
      orden: r.orden,
    })),
    prendas: (prendasRes.data ?? []).map((p) => ({
      id: p.id,
      nombre: p.nombre,
      codigo: p.codigo_identificador,
      categoria: p.categoria,
      cuadroId: p.cuadro_id,
      cuadrosAdicionales: p.cuadros_adicionales,
    })),
    vinculos,
    anotacionesPendientes: propuestas.filter(
      (p) => p.tipo === "alta" && p.estadoRevision === "pendiente",
    ),
  });

  return (
    <MisPrendasContent
      nombreBailarin={bailarin.nombre_completo}
      genero={bailarin.genero as GeneroBailarin}
      cuadros={cuadrosRes.data ?? []}
      prendasAsignadas={prendasAsignadas}
      propuestas={propuestas}
      obligatorias={obligatorias}
      vinculos={vinculos}
    />
  );
}
