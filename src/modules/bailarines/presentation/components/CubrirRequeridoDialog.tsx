"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Link2, Package, Search } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Badge } from "@/shared/components/ui/badge";
import { cn } from "@/lib/utils";
import { asignarPrendaAction } from "@/modules/movimientos/infrastructure/actions";
import {
  obtenerPrendasDisponiblesAction,
  type PrendaDisponibleOption,
} from "@/modules/inventario/infrastructure/actions";
import { prendaUsaCuadro } from "@/modules/inventario/domain/rules";
import { vincularPrendaPlantillaAction } from "@/modules/cuadros/infrastructure/actions";
import type { PlantillaItem } from "@/modules/cuadros/domain";
import type { Prenda } from "@/modules/inventario/domain/entities";
import type { GeneroBailarin } from "@/shared/types";

interface CubrirRequeridoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bailarinId: string;
  genero: GeneroBailarin;
  /** Prenda obligatoria que falta */
  item: PlantillaItem | null;
  /** Prendas que el bailarín ya tiene y podrían cubrirla */
  prendasPropias: Prenda[];
  cuadrosMap: Record<string, string>;
}

/**
 * Cubrir una prenda obligatoria de un cuadro: vincular una prenda que el
 * bailarín ya tiene, o asignarle una del inventario (que queda vinculada).
 */
export function CubrirRequeridoDialog({
  open,
  onOpenChange,
  bailarinId,
  genero,
  item,
  prendasPropias,
  cuadrosMap,
}: CubrirRequeridoDialogProps) {
  const router = useRouter();
  const [prendas, setPrendas] = useState<PrendaDisponibleOption[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [verTodas, setVerTodas] = useState(false);

  useEffect(() => {
    if (!open) return;
    setIsLoading(true);
    obtenerPrendasDisponiblesAction(genero).then((result) => {
      if (result.success) setPrendas(result.data);
      setIsLoading(false);
    });
    setSelectedId(null);
    setSearchQuery("");
    setVerTodas(false);
    setError(null);
  }, [open, genero]);

  // Sugeridas: vinculadas a este ítem, o de la misma categoría y cuadro.
  // Las vinculadas primero.
  const listado = useMemo(() => {
    if (!item) return [];
    const vinculada = (p: PrendaDisponibleOption) =>
      p.plantillaItemIds.includes(item.id);
    let result = verTodas
      ? prendas
      : prendas.filter(
          (p) =>
            vinculada(p) ||
            (p.categoria === item.categoria &&
              prendaUsaCuadro(p, item.cuadroId)),
        );
    const query = searchQuery.trim().toLowerCase();
    if (query) {
      result = result.filter(
        (p) =>
          p.nombre.toLowerCase().includes(query) ||
          p.codigoIdentificador.toLowerCase().includes(query) ||
          p.color?.toLowerCase().includes(query) ||
          p.tallaONumero?.toLowerCase().includes(query) ||
          p.identificadorFisico?.toLowerCase().includes(query),
      );
    }
    return [...result].sort(
      (a, b) => Number(vinculada(b)) - Number(vinculada(a)),
    );
  }, [prendas, item, verTodas, searchQuery]);

  if (!item) return null;

  const cuadroNombre = cuadrosMap[item.cuadroId] ?? "este cuadro";

  const terminar = () => {
    onOpenChange(false);
    router.refresh();
  };

  const handleVincularPropia = async (prendaId: string) => {
    setIsSubmitting(true);
    setError(null);
    const result = await vincularPrendaPlantillaAction({
      prendaId,
      plantillaItemId: item.id,
    });
    setIsSubmitting(false);
    if (result.success) terminar();
    else setError(result.error);
  };

  const handleAsignar = async () => {
    if (!selectedId) return;
    setIsSubmitting(true);
    setError(null);

    const asignacion = await asignarPrendaAction({
      prendaId: selectedId,
      bailarinId,
    });
    if (!asignacion.success) {
      setError(asignacion.error);
      setIsSubmitting(false);
      return;
    }

    const vinculo = await vincularPrendaPlantillaAction({
      prendaId: selectedId,
      plantillaItemId: item.id,
    });
    setIsSubmitting(false);
    if (vinculo.success) {
      terminar();
    } else {
      // La prenda quedó asignada: se puede vincular luego desde el perfil
      setError(
        `La prenda se asignó, pero no se pudo vincular a "${item.nombrePrenda}". ${vinculo.error}`,
      );
      router.refresh();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>{item.nombrePrenda}</DialogTitle>
          <DialogDescription>
            Prenda obligatoria de {cuadroNombre} · {item.categoria}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 flex-1 overflow-hidden flex flex-col">
          {error && (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          )}

          {prendasPropias.length > 0 && (
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                Ya la tiene
              </Label>
              <div className="rounded-md border divide-y">
                {prendasPropias.map((prenda) => (
                  <div
                    key={prenda.id}
                    className="flex items-center gap-2 px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">
                        {prenda.nombre}
                      </p>
                      <p className="text-xs text-muted-foreground font-mono">
                        {prenda.codigoIdentificador}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isSubmitting}
                      onClick={() => handleVincularPropia(prenda.id)}
                    >
                      <Link2 className="h-3.5 w-3.5 mr-1" />
                      Es esta
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1.5 flex-1 overflow-hidden flex flex-col">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">
                Asignar del inventario
              </Label>
              <button
                type="button"
                className="text-xs text-primary hover:underline"
                onClick={() => setVerTodas((v) => !v)}
              >
                {verTodas ? "Ver solo sugeridas" : "Ver todas las disponibles"}
              </button>
            </div>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por nombre, código, color, talla..."
                className="pl-9"
              />
            </div>

            <div className="flex-1 overflow-y-auto rounded-md border border-input min-h-0 max-h-64">
              {isLoading ? (
                <p className="p-3 text-sm text-muted-foreground text-center">
                  Cargando prendas disponibles...
                </p>
              ) : listado.length === 0 ? (
                <div className="p-4 text-center">
                  <Package className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">
                    {verTodas
                      ? "No hay prendas disponibles"
                      : `No hay ${item.categoria.toLowerCase()} disponibles de ${cuadroNombre}`}
                  </p>
                </div>
              ) : (
                <div className="py-1">
                  {listado.map((prenda) => {
                    const isSelected = selectedId === prenda.id;
                    const vinculada = prenda.plantillaItemIds.includes(item.id);
                    return (
                      <button
                        key={prenda.id}
                        type="button"
                        onClick={() =>
                          setSelectedId(isSelected ? null : prenda.id)
                        }
                        className={cn(
                          "w-full flex items-center gap-2 px-3 py-2.5 text-left hover:bg-muted transition-colors",
                          isSelected && "bg-muted",
                        )}
                      >
                        <div
                          className={cn(
                            "h-4 w-4 shrink-0 rounded-full border flex items-center justify-center",
                            isSelected
                              ? "border-primary border-[5px]"
                              : "border-input",
                          )}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium truncate">
                              {prenda.nombre}
                            </p>
                            <span className="text-xs text-muted-foreground font-mono shrink-0">
                              {prenda.codigoIdentificador}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap text-xs text-muted-foreground">
                            {prenda.color && <span>Color: {prenda.color}</span>}
                            {prenda.tallaONumero && (
                              <span>Talla: {prenda.tallaONumero}</span>
                            )}
                            {prenda.identificadorFisico && (
                              <span>ID: {prenda.identificadorFisico}</span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {vinculada && (
                            <Badge variant="secondary" className="text-xs">
                              <Link2 className="h-3 w-3 mr-1" />
                              {item.nombrePrenda}
                            </Badge>
                          )}
                          {verTodas && (
                            <Badge variant="outline" className="text-xs">
                              {cuadrosMap[prenda.cuadroId] ?? "—"}
                            </Badge>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            {selectedId && (
              <p className="text-xs text-muted-foreground">
                Quedará asignada al bailarín y registrada como “
                {item.nombrePrenda}” de {cuadroNombre}.
              </p>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleAsignar}
            disabled={isSubmitting || !selectedId}
          >
            {isSubmitting ? "Asignando..." : "Asignar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
