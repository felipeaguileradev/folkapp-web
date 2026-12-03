"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Trash2, Copy, Shirt } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { toast } from "@/shared/hooks/useToast";
import type { Prenda } from "../../domain/entities";
import type { Cuadro } from "@/modules/cuadros/domain/entities";
import { ESTADO_STYLES } from "./estado-styles";
import {
  eliminarPrendaAction,
  eliminarPrendasMasivoAction,
} from "../../infrastructure/actions";
import { PrendaFormDialog } from "./PrendaFormDialog";

interface PrendaTableProps {
  prendas: Prenda[];
  cuadros: Cuadro[];
  /** Nombre de cada bailarín asignado, por id */
  bailarinNombres: Record<string, string>;
}

export function PrendaTable({
  prendas,
  cuadros,
  bailarinNombres,
}: PrendaTableProps) {
  const router = useRouter();
  const cuadroById = new Map(cuadros.map((c) => [c.id, c]));

  const openPrenda = (id: string) => router.push(`/inventario/${id}`);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    type: "single" | "bulk";
    id?: string;
    name?: string;
  } | null>(null);
  const [duplicateTarget, setDuplicateTarget] = useState<Prenda | null>(null);

  const isAllSelected =
    prendas.length > 0 && selectedIds.size === prendas.length;
  const isSomeSelected = selectedIds.size > 0 && !isAllSelected;

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(prendas.map((p) => p.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleSelectOne = (id: string, checked: boolean) => {
    const next = new Set(selectedIds);
    if (checked) {
      next.add(id);
    } else {
      next.delete(id);
    }
    setSelectedIds(next);
  };

  const handleDeleteSingle = (prenda: Prenda) => {
    setDeleteTarget({ type: "single", id: prenda.id, name: prenda.nombre });
  };

  const handleDeleteBulk = () => {
    setDeleteTarget({ type: "bulk" });
  };

  const handleConfirmDelete = async () => {
    setIsDeleting(true);

    if (deleteTarget?.type === "single" && deleteTarget.id) {
      const result = await eliminarPrendaAction(deleteTarget.id);
      if (result.success) {
        toast({
          variant: "success",
          title: "Prenda eliminada",
          description: `Se eliminó "${deleteTarget.name}" correctamente.`,
        });
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(deleteTarget.id!);
          return next;
        });
      } else {
        toast({
          variant: "destructive",
          title: "Error al eliminar",
          description: result.error,
        });
      }
    } else if (deleteTarget?.type === "bulk") {
      const ids = Array.from(selectedIds);
      const result = await eliminarPrendasMasivoAction(ids);
      if (result.success) {
        toast({
          variant: "success",
          title: "Prendas eliminadas",
          description: `Se eliminaron ${result.data.deleted} prendas correctamente.`,
        });
        setSelectedIds(new Set());
      } else {
        toast({
          variant: "destructive",
          title: "Error al eliminar",
          description: result.error,
        });
      }
    }

    setIsDeleting(false);
    setDeleteTarget(null);
    router.refresh();
  };

  if (prendas.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <p className="text-muted-foreground text-lg">
          No se encontraron prendas
        </p>
        <p className="text-muted-foreground text-sm mt-1">
          Intenta ajustar los filtros o crear una nueva prenda
        </p>
      </div>
    );
  }

  return (
    <>
      {/* Bulk actions bar */}
      {selectedIds.size > 0 && (
        <div className="flex items-center gap-3 rounded-lg border bg-muted/50 px-4 py-2.5 mb-3">
          <span className="text-sm font-medium">
            {selectedIds.size}{" "}
            {selectedIds.size === 1
              ? "prenda seleccionada"
              : "prendas seleccionadas"}
          </span>
          <Button
            variant="destructive"
            size="sm"
            onClick={handleDeleteBulk}
            className="ml-auto"
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Eliminar seleccionadas
          </Button>
        </div>
      )}

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-12">
              <Checkbox
                checked={
                  isAllSelected
                    ? true
                    : isSomeSelected
                      ? "indeterminate"
                      : false
                }
                onCheckedChange={handleSelectAll}
                aria-label="Seleccionar todas"
              />
            </TableHead>
            <TableHead className="w-14">
              <span className="sr-only">Foto</span>
            </TableHead>
            <TableHead>Código</TableHead>
            <TableHead>Prenda</TableHead>
            <TableHead>Cuadro</TableHead>
            <TableHead>Talla</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead>Asignada a</TableHead>
            <TableHead>Propietario</TableHead>
            <TableHead className="w-12"></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {prendas.map((prenda) => {
            const cuadro = cuadroById.get(prenda.cuadroId);
            const otrosCuadros = prenda.cuadrosAdicionales
              .map((id) => cuadroById.get(id)?.nombre)
              .filter((n): n is string => !!n);
            const bailarinNombre = prenda.bailarinActualId
              ? bailarinNombres[prenda.bailarinActualId]
              : undefined;

            return (
              <TableRow
                key={prenda.id}
                onClick={() => openPrenda(prenda.id)}
                className={cn(
                  "cursor-pointer",
                  selectedIds.has(prenda.id) && "bg-muted/50",
                )}
              >
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <Checkbox
                    checked={selectedIds.has(prenda.id)}
                    onCheckedChange={(checked) =>
                      handleSelectOne(prenda.id, !!checked)
                    }
                    aria-label={`Seleccionar ${prenda.nombre}`}
                  />
                </TableCell>
                <TableCell>
                  <PrendaThumbnail
                    fotoUrl={prenda.fotoUrl}
                    nombre={prenda.nombre}
                  />
                </TableCell>
                <TableCell>
                  {/* Link real para teclado y "abrir en otra pestaña" */}
                  <Link
                    href={`/inventario/${prenda.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="font-mono text-sm font-medium hover:underline whitespace-nowrap"
                  >
                    {prenda.codigoIdentificador}
                  </Link>
                </TableCell>
                <TableCell>
                  <p className="font-medium leading-tight">{prenda.nombre}</p>
                  <p className="text-xs text-muted-foreground mt-0.5 whitespace-nowrap">
                    {prenda.categoria} · {prenda.genero}
                    {prenda.color ? ` · ${prenda.color}` : ""}
                  </p>
                </TableCell>
                <TableCell>
                  {cuadro ? (
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: cuadro.colorUi }}
                      />
                      {cuadro.nombre}
                      {otrosCuadros.length > 0 && (
                        <span
                          className="rounded-full bg-muted px-1.5 text-xs text-muted-foreground"
                          title={`También en: ${otrosCuadros.join(", ")}`}
                          aria-label={`También en: ${otrosCuadros.join(", ")}`}
                        >
                          +{otrosCuadros.length}
                        </span>
                      )}
                    </span>
                  ) : (
                    <Empty />
                  )}
                </TableCell>
                <TableCell>{prenda.tallaONumero ?? <Empty />}</TableCell>
                <TableCell>
                  <Badge
                    variant="outline"
                    className={cn(
                      "whitespace-nowrap",
                      ESTADO_STYLES[prenda.estado],
                    )}
                  >
                    {prenda.estado}
                  </Badge>
                </TableCell>
                <TableCell>
                  {prenda.bailarinActualId ? (
                    <Link
                      href={`/bailarines/${prenda.bailarinActualId}`}
                      onClick={(e) => e.stopPropagation()}
                      className="hover:underline"
                    >
                      {bailarinNombre ?? "Ver bailarín"}
                    </Link>
                  ) : (
                    <Empty />
                  )}
                </TableCell>
                <TableCell>
                  <p>{prenda.propietario}</p>
                  {prenda.propietario === "Personal" &&
                    prenda.propietarioNombre && (
                      <p className="text-xs text-muted-foreground">
                        {prenda.propietarioNombre}
                      </p>
                    )}
                </TableCell>
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                      onClick={() => setDuplicateTarget(prenda)}
                      title="Crear copia"
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                      onClick={() => handleDeleteSingle(prenda)}
                      title="Eliminar prenda"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      {/* Delete confirmation dialog */}
      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleteTarget?.type === "single"
                ? "¿Eliminar esta prenda?"
                : `¿Eliminar ${selectedIds.size} prendas?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget?.type === "single" ? (
                <>
                  Se eliminará permanentemente la prenda{" "}
                  <span className="font-medium">{deleteTarget.name}</span> del
                  inventario. Esta acción no se puede deshacer.
                </>
              ) : (
                <>
                  Se eliminarán permanentemente{" "}
                  <span className="font-medium">
                    {selectedIds.size} prendas
                  </span>{" "}
                  del inventario. Esta acción no se puede deshacer.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "Eliminando..." : "Eliminar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Duplicate dialog */}
      <PrendaFormDialog
        open={duplicateTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDuplicateTarget(null);
        }}
        onSuccess={() => {
          setDuplicateTarget(null);
          router.refresh();
        }}
        cuadros={cuadros}
        initialData={duplicateTarget ?? undefined}
      />
    </>
  );
}

/** Miniatura de la foto de la prenda, o un ícono si no tiene foto */
function PrendaThumbnail({
  fotoUrl,
  nombre,
}: {
  fotoUrl: string | null;
  nombre: string;
}) {
  if (!fotoUrl) {
    return (
      <div className="flex h-10 w-10 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <Shirt className="h-4 w-4" aria-hidden />
      </div>
    );
  }

  return (
    // <img> simple: next/image exige declarar el dominio de Supabase en next.config
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={fotoUrl}
      alt={nombre}
      loading="lazy"
      className="h-10 w-10 rounded-md object-cover"
    />
  );
}

/** Marcador para celdas sin dato */
function Empty() {
  return <span className="text-muted-foreground">—</span>;
}
