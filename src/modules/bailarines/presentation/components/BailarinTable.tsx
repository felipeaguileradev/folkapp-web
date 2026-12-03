"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertTriangle, KeyRound } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import { cn } from "@/lib/utils";
import { TALLAS_BASICAS, type Bailarin } from "../../domain";
import type { ResumenTarjetaBailarin } from "../../infrastructure/resumen-tarjetas.queries";
import { getInitials } from "../lib/bailarin-display";

interface BailarinTableProps {
  bailarines: Bailarin[];
  cuadrosMap: Record<string, string>;
  resumenes: Record<string, ResumenTarjetaBailarin>;
}

/**
 * Vista compacta para comparar tallas y prendas de muchos bailarines a la vez
 * (p. ej. al armar el vestuario de un cuadro).
 */
export function BailarinTable({
  bailarines,
  cuadrosMap,
  resumenes,
}: BailarinTableProps) {
  const router = useRouter();

  return (
    <div className="rounded-2xl border border-border overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="min-w-[220px]">Bailarín</TableHead>
            <TableHead>Cuadros</TableHead>
            {TALLAS_BASICAS.map(({ key, label }) => (
              <TableHead key={key} className="text-center">
                {label}
              </TableHead>
            ))}
            <TableHead className="text-right">Prendas</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {bailarines.map((bailarin) => {
            const resumen = resumenes[bailarin.id];
            const href = `/bailarines/${bailarin.id}`;
            return (
              <TableRow
                key={bailarin.id}
                onClick={() => router.push(href)}
                className={cn(
                  "cursor-pointer",
                  !bailarin.activo && "text-muted-foreground",
                )}
              >
                <TableCell>
                  <div className="flex items-center gap-2.5">
                    <div
                      className={cn(
                        "w-8 h-8 rounded-[10px] bg-sidebar text-white flex items-center justify-center font-bold text-xs shrink-0",
                        !bailarin.activo && "opacity-60",
                      )}
                    >
                      {getInitials(bailarin.nombreCompleto)}
                    </div>
                    {/* Enlace real para navegación con teclado y "abrir en pestaña nueva" */}
                    <Link
                      href={href}
                      onClick={(e) => e.stopPropagation()}
                      className="font-semibold hover:underline focus-visible:underline focus-visible:outline-none truncate"
                    >
                      {bailarin.nombreCompleto}
                    </Link>
                    {resumen?.tieneAcceso && (
                      <span title="Tiene acceso al portal">
                        <KeyRound
                          className="h-3.5 w-3.5 text-muted-foreground"
                          aria-hidden
                        />
                        <span className="sr-only">Tiene acceso al portal</span>
                      </span>
                    )}
                    {!bailarin.activo && (
                      <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded-md">
                        Inactivo
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-xs">
                  {bailarin.cuadrosActivos.length > 0 ? (
                    bailarin.cuadrosActivos
                      .map((id) => cuadrosMap[id] ?? id)
                      .join(", ")
                  ) : (
                    <span className="text-amber-700">Sin cuadro</span>
                  )}
                </TableCell>
                {TALLAS_BASICAS.map(({ key, label }) => {
                  const valor = bailarin.tallas[key]?.trim();
                  return (
                    <TableCell
                      key={key}
                      className="text-center tabular-nums"
                    >
                      {valor ? (
                        valor
                      ) : (
                        <span
                          className="text-amber-700"
                          title={`${label} sin registrar`}
                        >
                          —
                          <span className="sr-only">
                            {label} sin registrar
                          </span>
                        </span>
                      )}
                    </TableCell>
                  );
                })}
                <TableCell className="text-right tabular-nums">
                  {resumen ? (
                    <span className="inline-flex items-center justify-end gap-2">
                      {resumen.prestamosVencidos > 0 && (
                        <span
                          className="inline-flex items-center gap-0.5 text-xs font-semibold text-red-700"
                          title={`${resumen.prestamosVencidos} por devolver`}
                        >
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
                          {resumen.prestamosVencidos}
                          <span className="sr-only">por devolver</span>
                        </span>
                      )}
                      <span
                        className={cn(
                          resumen.prendas > 0
                            ? "font-semibold"
                            : "text-muted-foreground",
                        )}
                      >
                        {resumen.prendas}
                      </span>
                    </span>
                  ) : (
                    "—"
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
