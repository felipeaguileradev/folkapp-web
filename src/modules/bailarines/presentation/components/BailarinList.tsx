"use client";

import Link from "next/link";
import { AlertTriangle, KeyRound, Ruler, Shirt, User } from "lucide-react";
import { tallasFaltantes, type Bailarin } from "../../domain";
import type { ResumenTarjetaBailarin } from "../../infrastructure/resumen-tarjetas.queries";
import { getInitials } from "../lib/bailarin-display";

interface BailarinListProps {
  bailarines: Bailarin[];
  cuadrosMap: Record<string, string>;
  resumenes: Record<string, ResumenTarjetaBailarin>;
}

const TALLA_CHIP =
  "text-[11px] font-semibold text-muted-foreground bg-secondary px-2.5 py-1 rounded-lg";

export function BailarinList({
  bailarines,
  cuadrosMap,
  resumenes,
}: BailarinListProps) {
  return (
    <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
      {bailarines.map((bailarin) => {
        const resumen = resumenes[bailarin.id];
        const faltantes = tallasFaltantes(bailarin.tallas);

        return (
          <Link
            key={bailarin.id}
            href={`/bailarines/${bailarin.id}`}
            className={`flex flex-col border border-border rounded-2xl p-[18px] hover:shadow-md transition-[box-shadow,opacity] ${
              bailarin.activo ? "" : "opacity-60 hover:opacity-100"
            }`}
          >
            {/* Header */}
            <div className="flex items-center gap-3 mb-3.5">
              <div className="w-11 h-11 rounded-[13px] bg-sidebar text-white flex items-center justify-center font-bold text-sm shrink-0">
                {getInitials(bailarin.nombreCompleto)}
              </div>
              <div className="min-w-0">
                <p className="text-[15px] font-bold truncate">
                  {bailarin.nombreCompleto}
                </p>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
                  <User className="h-3.5 w-3.5" aria-hidden />
                  {bailarin.genero}
                </div>
              </div>
              <div className="ml-auto flex items-center gap-1.5 shrink-0">
                {resumen?.tieneAcceso && (
                  <span
                    title="Tiene acceso al portal"
                    className="flex h-6 w-6 items-center justify-center rounded-md bg-secondary text-muted-foreground"
                  >
                    <KeyRound className="h-3.5 w-3.5" aria-hidden />
                    <span className="sr-only">Tiene acceso al portal</span>
                  </span>
                )}
                {!bailarin.activo && (
                  <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md">
                    Inactivo
                  </span>
                )}
              </div>
            </div>

            {/* Tallas */}
            <div className="flex flex-wrap gap-1.5 mb-3">
              {bailarin.tallas.camisa && (
                <span className={TALLA_CHIP}>
                  Camisa {bailarin.tallas.camisa}
                </span>
              )}
              {bailarin.tallas.pantalon && (
                <span className={TALLA_CHIP}>
                  Pant. {bailarin.tallas.pantalon}
                </span>
              )}
              {bailarin.tallas.sombrero && (
                <span className={TALLA_CHIP}>
                  Somb. {bailarin.tallas.sombrero}
                </span>
              )}
              {bailarin.tallas.calzado && (
                <span className={TALLA_CHIP}>
                  Calzado {bailarin.tallas.calzado}
                </span>
              )}
              {faltantes.length > 0 && (
                <span
                  title={`Sin registrar: ${faltantes.join(", ")}`}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg"
                >
                  <Ruler className="h-3 w-3" aria-hidden />
                  {faltantes.length === 4
                    ? "Sin tallas"
                    : `Falta ${faltantes.join(", ").toLowerCase()}`}
                </span>
              )}
            </div>

            {/* Cuadros */}
            {bailarin.cuadrosActivos.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-3">
                {bailarin.cuadrosActivos.map((cuadroId) => (
                  <span
                    key={cuadroId}
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground border border-border px-2.5 py-1 rounded-full"
                  >
                    {cuadrosMap[cuadroId] ?? cuadroId}
                  </span>
                ))}
              </div>
            )}

            {/* Prendas */}
            {resumen && (
              <div className="mt-auto flex items-center gap-3 border-t border-border pt-3 text-xs">
                <span
                  className={`inline-flex items-center gap-1.5 ${
                    resumen.prendas > 0
                      ? "font-semibold text-foreground"
                      : "text-muted-foreground"
                  }`}
                >
                  <Shirt className="h-3.5 w-3.5" aria-hidden />
                  {resumen.prendas === 0
                    ? "Sin prendas"
                    : `${resumen.prendas} ${resumen.prendas === 1 ? "prenda" : "prendas"}`}
                </span>
                {resumen.prestamosVencidos > 0 && (
                  <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
                    {resumen.prestamosVencidos} por devolver
                  </span>
                )}
              </div>
            )}
          </Link>
        );
      })}
    </div>
  );
}
