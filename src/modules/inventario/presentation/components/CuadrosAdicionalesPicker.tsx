"use client";

import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";
import type { Cuadro } from "@/modules/cuadros/domain/entities";

interface CuadrosAdicionalesPickerProps {
  cuadros: Cuadro[];
  /** Cuadro principal: no se ofrece como adicional */
  cuadroPrincipalId: string;
  value: string[];
  onChange: (ids: string[]) => void;
}

/** Selector de los otros cuadros en que también se usa una prenda */
export function CuadrosAdicionalesPicker({
  cuadros,
  cuadroPrincipalId,
  value,
  onChange,
}: CuadrosAdicionalesPickerProps) {
  const opciones = cuadros.filter((c) => c.id !== cuadroPrincipalId);
  if (opciones.length === 0) return null;

  const toggle = (id: string) =>
    onChange(
      value.includes(id) ? value.filter((c) => c !== id) : [...value, id],
    );

  return (
    <div className="space-y-2">
      <Label>También se usa en</Label>
      <div className="flex flex-wrap gap-2">
        {opciones.map((cuadro) => {
          const isSelected = value.includes(cuadro.id);
          return (
            <Button
              key={cuadro.id}
              type="button"
              variant={isSelected ? "default" : "outline"}
              size="sm"
              aria-pressed={isSelected}
              onClick={() => toggle(cuadro.id)}
            >
              {cuadro.nombre}
            </Button>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        Opcional. El cuadro principal define el código; la prenda también
        aparecerá al filtrar por estos cuadros.
      </p>
    </div>
  );
}
