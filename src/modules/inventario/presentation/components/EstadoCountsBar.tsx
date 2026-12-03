"use client";

import { useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import type { EstadoPrenda } from "@/shared/types";
import type { EstadoCounts } from "../../domain/ports";
import { ESTADO_DOT, ESTADO_ORDER } from "./estado-styles";

interface EstadoCountsBarProps {
  counts: EstadoCounts;
  activeEstado?: EstadoPrenda;
}

/**
 * Conteo de prendas por estado. Cada estado funciona como filtro rápido:
 * un clic filtra por ese estado y un segundo clic quita el filtro.
 */
export function EstadoCountsBar({ counts, activeEstado }: EstadoCountsBarProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const total = ESTADO_ORDER.reduce((sum, estado) => sum + counts[estado], 0);

  const selectEstado = (estado: EstadoPrenda | undefined) => {
    const params = new URLSearchParams(searchParams.toString());
    if (estado) {
      params.set("estado", estado);
    } else {
      params.delete("estado");
    }
    params.delete("page");

    startTransition(() => {
      router.push(`/inventario?${params.toString()}`);
    });
  };

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-2",
        isPending && "opacity-70",
      )}
      role="group"
      aria-label="Filtrar por estado"
    >
      <Chip
        label="Todas"
        count={total}
        active={!activeEstado}
        onClick={() => selectEstado(undefined)}
      />
      {ESTADO_ORDER.map((estado) => (
        <Chip
          key={estado}
          label={estado}
          count={counts[estado]}
          dotClassName={ESTADO_DOT[estado]}
          active={activeEstado === estado}
          onClick={() =>
            selectEstado(activeEstado === estado ? undefined : estado)
          }
        />
      ))}
    </div>
  );
}

function Chip({
  label,
  count,
  active,
  dotClassName,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  dotClassName?: string;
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
      {dotClassName && (
        <span className={cn("h-2 w-2 rounded-full", dotClassName)} />
      )}
      {label}
      <span
        className={cn(
          "tabular-nums font-semibold",
          !active && "text-muted-foreground",
        )}
      >
        {count}
      </span>
    </button>
  );
}
