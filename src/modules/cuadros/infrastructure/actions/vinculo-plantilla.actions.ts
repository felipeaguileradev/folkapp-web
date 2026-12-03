"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/shared/lib/supabase/server";
import type { Result } from "@/shared/types";

interface VinculoInput {
  prendaId: string;
  plantillaItemId: string;
}

/**
 * Server Action: Vincular una prenda a un ítem de plantilla (la prenda pasa
 * a cubrir esa prenda obligatoria del cuadro para quien la tenga).
 * Reemplaza el vínculo anterior de la prenda en el mismo cuadro-género.
 */
export async function vincularPrendaPlantillaAction(
  input: VinculoInput,
): Promise<Result<void, string>> {
  const supabase = createClient();
  const { error } = await supabase.rpc("vincular_prenda_plantilla", {
    p_prenda_id: input.prendaId,
    p_plantilla_item_id: input.plantillaItemId,
  });

  if (error) {
    return { success: false, error: "No se pudo vincular la prenda" };
  }

  revalidatePath("/bailarines");
  revalidatePath("/inventario");
  return { success: true, data: undefined };
}

/** Server Action: Quitar el vínculo entre una prenda y un ítem de plantilla */
export async function desvincularPrendaPlantillaAction(
  input: VinculoInput,
): Promise<Result<void, string>> {
  const supabase = createClient();
  const { error } = await supabase.rpc("desvincular_prenda_plantilla", {
    p_prenda_id: input.prendaId,
    p_plantilla_item_id: input.plantillaItemId,
  });

  if (error) {
    return { success: false, error: "No se pudo desvincular la prenda" };
  }

  revalidatePath("/bailarines");
  return { success: true, data: undefined };
}
