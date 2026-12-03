"use client";

import { cn } from "@/lib/utils";
import type { BailarinFilters } from "../../domain";
import type { ConteosBailarines } from "../../infrastructure/conteos-bailarines.queries";
import { useListadoUrl } from "../hooks/useListadoUrl";

interface BailarinEstadoChipsProps {
  filters: BailarinFilters;
  /** null si no se pudieron calcular: los chips se muestran sin número */
  conteos: ConteosBailarines | null;
}

/**
 * Filtros rápidos con conteo: estado (activos por defecto / inactivos / todos)
 * y "Sin cuadro", que se activa y desactiva con un clic.
 */
export function BailarinEstadoChips({
  filters,
  conteos,
}: BailarinEstadoChipsProps) {
  const { actualizar } = useListadoUrl();
  const estado =
    filters.activo === undefined
      ? "all"
      : filters.activo
        ? "activos"
        : "inactivos";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="group"
        aria-label="Filtrar por estado"
        className="flex flex-wrap items-center gap-2"
      >
        <Chip
          label="Activos"
          count={conteos?.activos}
          active={estado === "activos"}
          onClick={() => actualizar({ activo: undefined })}
        />
        <Chip
          label="Inactivos"
          count={conteos?.inactivos}
          active={estado === "inactivos"}
          onClick={() => actualizar({ activo: "false" })}
        />
        <Chip
          label="Todos"
          count={conteos ? conteos.activos + conteos.inactivos : undefined}
          active={estado === "all"}
          onClick={() => actualizar({ activo: "all" })}
        />
      </div>

      <span className="mx-1 h-5 w-px bg-border" aria-hidden />

      <Chip
        label="Sin cuadro"
        count={conteos?.sinCuadro}
        active={!!filters.sinCuadro}
        warn={!filters.sinCuadro && (conteos?.sinCuadro ?? 0) > 0}
        onClick={() =>
          actualizar(
            filters.sinCuadro
              ? { sinCuadro: undefined }
              : { sinCuadro: "1", cuadroId: undefined },
          )
        }
      />
    </div>
  );
}

function Chip({
  label,
  count,
  active,
  warn = false,
  onClick,
}: {
  label: string;
  count: number | undefined;
  active: boolean;
  /** Resalta el número cuando indica algo pendiente de resolver */
  warn?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] transition-colors",
        "hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active
          ? "border-primary bg-primary text-white hover:bg-primary/90"
          : "bg-background",
        !active && count === 0 && "text-muted-foreground",
      )}
    >
      {label}
      {count !== undefined && (
        <span
          className={cn(
            "tabular-nums font-semibold",
            !active && (warn ? "text-amber-700" : "text-muted-foreground"),
          )}
        >
          {count}
        </span>
      )}
    </button>
  );
}
