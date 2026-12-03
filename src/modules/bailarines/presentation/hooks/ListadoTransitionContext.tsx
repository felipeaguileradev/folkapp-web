"use client";

import { createContext, useContext, useTransition, type TransitionStartFunction } from "react";

interface ListadoTransition {
  isPending: boolean;
  startTransition: TransitionStartFunction;
}

const ListadoTransitionContext = createContext<ListadoTransition | null>(null);

/**
 * Comparte una sola transición entre filtros, orden, vista y paginación,
 * para que todo el listado sepa que se está cargando un cambio
 * (Next mantiene la vista anterior mientras la transición está pendiente).
 */
export function ListadoTransitionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isPending, startTransition] = useTransition();
  return (
    <ListadoTransitionContext.Provider value={{ isPending, startTransition }}>
      {children}
    </ListadoTransitionContext.Provider>
  );
}

/** Transición compartida del listado; si no hay provider, una local */
export function useListadoTransition(): ListadoTransition {
  const shared = useContext(ListadoTransitionContext);
  const [isPending, startTransition] = useTransition();
  return shared ?? { isPending, startTransition };
}
