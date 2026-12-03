"use client";

import { useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useListadoTransition } from "./ListadoTransitionContext";

type Cambios = Record<string, string | undefined>;

interface Opciones {
  /** router.replace en vez de push (no agrega entradas al historial) */
  replace?: boolean;
  /** Conservar la página actual (por defecto se vuelve a la 1) */
  keepPage?: boolean;
}

/**
 * Actualiza parámetros de la URL del listado de bailarines.
 * Un valor `undefined` o vacío elimina el parámetro.
 */
export function useListadoUrl() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isPending, startTransition } = useListadoTransition();

  const hrefCon = useCallback(
    (cambios: Cambios, { keepPage = false }: Opciones = {}) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(cambios)) {
        if (value) params.set(key, value);
        else params.delete(key);
      }
      if (!keepPage && !("page" in cambios)) params.delete("page");
      const qs = params.toString();
      return qs ? `/bailarines?${qs}` : "/bailarines";
    },
    [searchParams],
  );

  const actualizar = useCallback(
    (cambios: Cambios, opciones: Opciones = {}) => {
      const href = hrefCon(cambios, opciones);
      startTransition(() => {
        if (opciones.replace) router.replace(href);
        else router.push(href);
      });
    },
    [hrefCon, router, startTransition],
  );

  /** Vuelve a los valores por defecto, conservando la vista elegida */
  const limpiar = useCallback(() => {
    const vista = searchParams.get("vista");
    startTransition(() => {
      router.push(vista ? `/bailarines?vista=${vista}` : "/bailarines");
    });
  }, [router, searchParams, startTransition]);

  return { actualizar, limpiar, isPending };
}
