"use client";

import { useEffect, useRef, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { cn } from "@/lib/utils";
import { LayoutGrid, Rows3, Search, X } from "lucide-react";
import { BAILARIN_ORDENES, type BailarinFilters, type BailarinOrden } from "../../domain";
import { useListadoUrl } from "../hooks/useListadoUrl";
import { ORDEN_LABELS } from "../lib/bailarin-display";
import { tieneFiltrosActivos, type BailarinVista } from "../lib/listado-params";

interface BailarinFiltersBarProps {
  currentFilters: BailarinFilters;
  cuadros: { id: string; name: string }[];
  orden: BailarinOrden;
  vista: BailarinVista;
}

const GENERO_OPTIONS = ["Masculino", "Femenino"] as const;
const SEARCH_DEBOUNCE_MS = 300;

export function BailarinFiltersBar({
  currentFilters,
  cuadros,
  orden,
  vista,
}: BailarinFiltersBarProps) {
  const { actualizar, limpiar } = useListadoUrl();
  const [query, setQuery] = useState(currentFilters.q ?? "");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sincronizar el input si la URL cambia desde fuera (p. ej. "Limpiar" o navegación)
  // (comparando sin espacios para no borrar el espacio final mientras se escribe)
  useEffect(() => {
    const urlQuery = currentFilters.q ?? "";
    setQuery((prev) => (prev.trim() === urlQuery ? prev : urlQuery));
  }, [currentFilters.q]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const handleSearchChange = (value: string) => {
    setQuery(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      // replace: no llenar el historial con cada tecla
      actualizar({ q: value.trim() || undefined }, { replace: true });
    }, SEARCH_DEBOUNCE_MS);
  };

  const clearFilters = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setQuery("");
    limpiar();
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative w-full sm:w-[260px]">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          placeholder="Buscar por nombre..."
          aria-label="Buscar bailarín por nombre"
          value={query}
          maxLength={100}
          onChange={(e) => handleSearchChange(e.target.value)}
          className="pl-9"
        />
      </div>

      <Select
        value={currentFilters.cuadroId ?? ""}
        onValueChange={(val) =>
          // Elegir un cuadro quita el filtro "Sin cuadro"
          actualizar({
            cuadroId: val === "all" ? undefined : val,
            sinCuadro: undefined,
          })
        }
      >
        <SelectTrigger className="w-[180px]" aria-label="Filtrar por cuadro">
          <SelectValue placeholder="Cuadro" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos los cuadros</SelectItem>
          {cuadros.map((cuadro) => (
            <SelectItem key={cuadro.id} value={cuadro.id}>
              {cuadro.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={currentFilters.genero ?? ""}
        onValueChange={(val) =>
          actualizar({ genero: val === "all" ? undefined : val })
        }
      >
        <SelectTrigger className="w-[140px]" aria-label="Filtrar por género">
          <SelectValue placeholder="Género" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos</SelectItem>
          {GENERO_OPTIONS.map((option) => (
            <SelectItem key={option} value={option}>
              {option}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={orden}
        onValueChange={(val) =>
          actualizar({ orden: val === "nombre" ? undefined : val })
        }
      >
        <SelectTrigger className="w-[190px]" aria-label="Ordenar por">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {BAILARIN_ORDENES.map((o) => (
            <SelectItem key={o} value={o}>
              {ORDEN_LABELS[o]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {tieneFiltrosActivos(currentFilters) && (
        <Button variant="ghost" size="sm" onClick={clearFilters}>
          <X className="mr-1 h-4 w-4" />
          Limpiar
        </Button>
      )}

      <div
        role="group"
        aria-label="Vista"
        className="ml-auto inline-flex rounded-lg border border-border p-0.5"
      >
        <VistaButton
          active={vista === "tarjetas"}
          label="Ver como tarjetas"
          onClick={() => actualizar({ vista: undefined }, { keepPage: true })}
        >
          <LayoutGrid className="h-4 w-4" aria-hidden />
        </VistaButton>
        <VistaButton
          active={vista === "tabla"}
          label="Ver como tabla"
          onClick={() => actualizar({ vista: "tabla" }, { keepPage: true })}
        >
          <Rows3 className="h-4 w-4" aria-hidden />
        </VistaButton>
      </div>
    </div>
  );
}

function VistaButton({
  active,
  label,
  onClick,
  children,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={cn(
        "flex h-8 w-8 items-center justify-center rounded-md transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active
          ? "bg-secondary text-foreground"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
