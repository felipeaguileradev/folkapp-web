import { createClient } from "@/shared/lib/supabase/server";
import { SupabaseBailarinRepository } from "../../infrastructure/repositories/supabase-bailarin.repository";
import { SupabaseCuadroRepository } from "@/modules/cuadros/infrastructure/repositories/supabase-cuadro.repository";
import { BailarinProfile } from "../components/BailarinProfile";
import { notFound } from "next/navigation";
import { obtenerAccesoBailarin } from "../../infrastructure/acceso.queries";
import type { Prenda } from "@/modules/inventario/domain/entities";
import type { PlantillaItem } from "@/modules/cuadros/domain";
import {
  armarVestuarioBailarin,
  type VinculoPrendaPlantilla,
} from "@/modules/cuadros/domain/rules";
import {
  PlantillaMapper,
  type PlantillaRow,
} from "@/modules/cuadros/infrastructure/mappers";

interface BailarinProfilePageProps {
  bailarinId: string;
}

export async function BailarinProfilePage({
  bailarinId,
}: BailarinProfilePageProps) {
  const supabase = createClient();
  const repository = new SupabaseBailarinRepository(supabase);

  const bailarin = await repository.findById(bailarinId);

  if (!bailarin) {
    notFound();
  }

  // Cargar cuadros para resolver nombres
  let cuadrosMap: Record<string, string> = {};
  try {
    const cuadroRepository = new SupabaseCuadroRepository();
    const cuadros = await cuadroRepository.findAll();
    for (const cuadro of cuadros) {
      cuadrosMap[cuadro.id] = cuadro.nombre;
    }
  } catch {
    // Si falla la carga de cuadros, continuar con mapa vacío
  }

  // Cargar prendas asignadas al bailarín
  let prendasAsignadas: Prenda[] = [];
  try {
    const { PrendaMapper } =
      await import("@/modules/inventario/infrastructure/mappers");
    const { data } = await supabase
      .from("prendas")
      .select("*")
      .eq("bailarin_actual", bailarinId)
      .order("nombre");

    if (data) {
      prendasAsignadas = data.map(PrendaMapper.toDomain);
    }
  } catch {
    // Si falla la carga de prendas, continuar con array vacío
  }

  // Prendas obligatorias de los cuadros que baila (según su género)
  const plantillasPorCuadro: Record<string, PlantillaItem[]> = {};
  if (bailarin.cuadrosActivos.length > 0) {
    const { data } = await supabase
      .from("plantilla_vestuario")
      .select("*")
      .in("cuadro_id", bailarin.cuadrosActivos)
      .eq("genero", bailarin.genero)
      .order("orden");
    for (const row of (data ?? []) as PlantillaRow[]) {
      const item = PlantillaMapper.toDomain(row);
      (plantillasPorCuadro[item.cuadroId] ??= []).push(item);
    }
  }

  // Vínculos prenda → ítem de plantilla (si fallan se usa solo el nombre)
  let vinculos: VinculoPrendaPlantilla[] = [];
  if (prendasAsignadas.length > 0) {
    const { data } = await supabase
      .from("prendas_plantilla")
      .select("prenda_id, plantilla_item_id")
      .in(
        "prenda_id",
        prendasAsignadas.map((p) => p.id),
      );
    vinculos = (data ?? []).map((v) => ({
      prendaId: v.prenda_id,
      plantillaItemId: v.plantilla_item_id,
    }));
  }

  const vestuario = armarVestuarioBailarin({
    cuadrosActivos: bailarin.cuadrosActivos,
    plantillasPorCuadro,
    prendas: prendasAsignadas,
    vinculos,
  });

  const acceso = await obtenerAccesoBailarin(bailarinId).catch(() => null);

  return (
    <div className="container mx-auto py-6 space-y-6">
      <BailarinProfile
        bailarin={bailarin}
        cuadrosMap={cuadrosMap}
        prendasAsignadas={prendasAsignadas}
        vestuario={vestuario}
        accesoEmail={acceso?.email ?? null}
      />
    </div>
  );
}
