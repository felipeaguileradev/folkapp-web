"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Info, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/shared/components/ui/button";
import type { Bailarin, BailarinFilters, BailarinOrden } from "../../domain";
import type { ResumenTarjetaBailarin } from "../../infrastructure/resumen-tarjetas.queries";
import type { ConteosBailarines } from "../../infrastructure/conteos-bailarines.queries";
import type { BailarinVista } from "../lib/listado-params";
import { BailarinList } from "./BailarinList";
import { BailarinTable } from "./BailarinTable";
import { BailarinFiltersBar } from "./BailarinFiltersBar";
import { BailarinEstadoChips } from "./BailarinEstadoChips";
import { BailarinFormDialog } from "./BailarinFormDialog";
import { BailarinPagination } from "./BailarinPagination";
import { BailarinesEmptyState } from "./BailarinesEmptyState";
import {
  ListadoTransitionProvider,
  useListadoTransition,
} from "../hooks/ListadoTransitionContext";

interface BailarinesContentProps {
  bailarines: Bailarin[];
  total: number;
  page: number;
  totalPages: number;
  pageSize: number;
  filters: BailarinFilters;
  orden: BailarinOrden;
  /** Se pidió un orden que no está disponible y se usó el alfabético */
  ordenNoDisponible: boolean;
  vista: BailarinVista;
  conteos: ConteosBailarines | null;
  cuadrosMap: Record<string, string>;
  resumenes: Record<string, ResumenTarjetaBailarin>;
}

export function BailarinesContent(props: BailarinesContentProps) {
  return (
    <ListadoTransitionProvider>
      <BailarinesContentInner {...props} />
    </ListadoTransitionProvider>
  );
}

function BailarinesContentInner({
  bailarines,
  total,
  page,
  totalPages,
  pageSize,
  filters,
  orden,
  ordenNoDisponible,
  vista,
  conteos,
  cuadrosMap,
  resumenes,
}: BailarinesContentProps) {
  const router = useRouter();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const { isPending } = useListadoTransition();

  const cuadrosDisponibles = Object.entries(cuadrosMap ?? {}).map(
    ([id, name]) => ({
      id,
      name,
    }),
  );

  const handleCreateSuccess = () => {
    setIsCreateDialogOpen(false);
    router.refresh();
  };

  const registrados = conteos?.registrados;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-[30px] font-bold tracking-tight font-display">
            Bailarines
          </h1>
          {registrados !== undefined && (
            <p className="text-[13px] text-muted-foreground mt-0.5">
              {registrados} {registrados === 1 ? "bailarín" : "bailarines"}{" "}
              registrados
            </p>
          )}
        </div>
        <Button
          onClick={() => setIsCreateDialogOpen(true)}
          className="bg-primary text-white font-bold text-[13px] px-[18px] py-3 h-auto rounded-[14px] gap-1.5"
        >
          <Plus className="h-[19px] w-[19px]" />
          Nuevo bailarín
        </Button>
      </div>

      {/* Filtros */}
      <div className="space-y-3">
        <BailarinFiltersBar
          currentFilters={filters}
          cuadros={cuadrosDisponibles}
          orden={orden}
          vista={vista}
        />
        <BailarinEstadoChips filters={filters} conteos={conteos} />
      </div>

      {/* Resultados: se atenúan mientras carga un cambio de filtros, orden o página */}
      <div
        aria-busy={isPending}
        className={cn(
          "space-y-5 transition-opacity",
          isPending && "opacity-60 pointer-events-none",
        )}
      >
        {ordenNoDisponible && (
          <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
            <Info className="h-4 w-4" aria-hidden />
            El orden por prendas aún no está disponible; se muestra por nombre.
          </p>
        )}

        {bailarines.length === 0 ? (
          <BailarinesEmptyState
            filters={filters}
            conteos={conteos}
            onCreate={() => setIsCreateDialogOpen(true)}
          />
        ) : vista === "tabla" ? (
          <BailarinTable
            bailarines={bailarines}
            cuadrosMap={cuadrosMap}
            resumenes={resumenes}
          />
        ) : (
          <BailarinList
            bailarines={bailarines}
            cuadrosMap={cuadrosMap}
            resumenes={resumenes}
          />
        )}

        {bailarines.length > 0 && (
          <BailarinPagination
            currentPage={page}
            totalPages={totalPages}
            pageSize={pageSize}
            total={total}
          />
        )}
      </div>

      {/* Create Dialog */}
      <BailarinFormDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        onSuccess={handleCreateSuccess}
        cuadrosDisponibles={cuadrosDisponibles}
      />
    </div>
  );
}
