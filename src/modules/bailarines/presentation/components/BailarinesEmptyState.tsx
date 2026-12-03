"use client";

import { Plus, SearchX, UserX, Users, X } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import type { BailarinFilters } from "../../domain";
import type { ConteosBailarines } from "../../infrastructure/conteos-bailarines.queries";
import { useListadoUrl } from "../hooks/useListadoUrl";
import { tieneFiltrosActivos } from "../lib/listado-params";

interface BailarinesEmptyStateProps {
  filters: BailarinFilters;
  conteos: ConteosBailarines | null;
  onCreate: () => void;
}

type Caso = "sin-registros" | "sin-activos" | "sin-resultados";

function resolverCaso(
  filters: BailarinFilters,
  conteos: ConteosBailarines | null,
): Caso {
  if (conteos?.registrados === 0) return "sin-registros";
  // Vista por defecto (solo activos, sin otros filtros) pero hay inactivos
  if (!tieneFiltrosActivos(filters) && (conteos?.inactivos ?? 0) > 0) {
    return "sin-activos";
  }
  // Sin conteos no se puede distinguir: sin filtros se asume que no hay registros
  if (!conteos && !tieneFiltrosActivos(filters)) return "sin-registros";
  return "sin-resultados";
}

export function BailarinesEmptyState({
  filters,
  conteos,
  onCreate,
}: BailarinesEmptyStateProps) {
  const { actualizar, limpiar } = useListadoUrl();
  const caso = resolverCaso(filters, conteos);

  if (caso === "sin-registros") {
    return (
      <EmptyLayout
        icon={<Users className="h-6 w-6" aria-hidden />}
        title="Aún no hay bailarines"
        description="Registra a los integrantes del ballet para asignarles cuadros, tallas y vestuario."
      >
        <Button onClick={onCreate} className="gap-1.5">
          <Plus className="h-4 w-4" />
          Registrar el primero
        </Button>
      </EmptyLayout>
    );
  }

  if (caso === "sin-activos") {
    const inactivos = conteos?.inactivos ?? 0;
    return (
      <EmptyLayout
        icon={<UserX className="h-6 w-6" aria-hidden />}
        title="No hay bailarines activos"
        description={`Hay ${inactivos} ${inactivos === 1 ? "bailarín inactivo" : "bailarines inactivos"}.`}
      >
        <Button variant="outline" onClick={() => actualizar({ activo: "false" })}>
          Ver inactivos
        </Button>
        <Button onClick={onCreate} className="gap-1.5">
          <Plus className="h-4 w-4" />
          Nuevo bailarín
        </Button>
      </EmptyLayout>
    );
  }

  return (
    <EmptyLayout
      icon={<SearchX className="h-6 w-6" aria-hidden />}
      title={
        filters.q
          ? `Ningún bailarín coincide con “${filters.q}”`
          : "Ningún bailarín coincide con estos filtros"
      }
      description="Prueba con otro nombre o quita algunos filtros."
    >
      <Button variant="outline" onClick={limpiar} className="gap-1.5">
        <X className="h-4 w-4" />
        Limpiar filtros
      </Button>
    </EmptyLayout>
  );
}

function EmptyLayout({
  icon,
  title,
  description,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border px-6 py-14 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
        {icon}
      </div>
      <p className="text-base font-semibold break-words max-w-md">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        {description}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div>
    </div>
  );
}
