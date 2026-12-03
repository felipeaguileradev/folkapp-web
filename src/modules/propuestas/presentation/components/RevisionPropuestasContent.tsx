"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { toast } from "@/shared/hooks/useToast";
import { useUserRole } from "@/modules/auth/presentation/hooks";
import {
  MOTIVOS_BAJA,
  type PropuestaConDetalle,
} from "../../domain/propuesta.entity";
import {
  aprobarPropuestaAction,
  rechazarPropuestaAction,
} from "../../infrastructure/actions/revision.actions";
import { notificarCambioPropuestas } from "../events";

export type VistaRevision = "pendientes" | "revisadas";

interface RevisionPropuestasContentProps {
  vista: VistaRevision;
  propuestas: PropuestaConDetalle[];
  totalPendientes: number;
  limiteRevisadas: number;
}

export function RevisionPropuestasContent({
  vista,
  propuestas,
  totalPendientes,
  limiteRevisadas,
}: RevisionPropuestasContentProps) {
  const router = useRouter();
  const { isAdmin } = useUserRole();
  const [procesandoId, setProcesandoId] = useState<string | null>(null);
  const [rechazando, setRechazando] = useState<PropuestaConDetalle | null>(
    null,
  );
  const [motivo, setMotivo] = useState("");

  const notificar = (
    result: { success: true } | { success: false; error: string },
    ok: string,
  ) => {
    if (result.success) {
      toast({ title: ok });
      notificarCambioPropuestas();
      router.refresh();
    } else {
      toast({
        variant: "destructive",
        title: "Error",
        description: result.error,
      });
    }
  };

  const aprobar = async (p: PropuestaConDetalle) => {
    setProcesandoId(p.id);
    const result = await aprobarPropuestaAction(p.id);
    setProcesandoId(null);
    notificar(
      result,
      p.tipo === "baja"
        ? `"${p.nombre}" quitada a ${p.bailarinNombre}`
        : p.prendaExistenteId
          ? `"${p.nombre}" asignada a ${p.bailarinNombre}`
          : `"${p.nombre}" agregada al inventario`,
    );
  };

  const confirmarRechazo = async () => {
    if (!rechazando) return;
    const p = rechazando;
    setProcesandoId(p.id);
    const result = await rechazarPropuestaAction(p.id, motivo);
    setProcesandoId(null);
    setRechazando(null);
    setMotivo("");
    notificar(result, `"${p.nombre}" rechazada`);
  };

  // Agrupar por bailarín
  const porBailarin = new Map<string, PropuestaConDetalle[]>();
  for (const p of propuestas) {
    const lista = porBailarin.get(p.bailarinNombre) ?? [];
    lista.push(p);
    porBailarin.set(p.bailarinNombre, lista);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Prendas por revisar</h1>
        <p className="text-sm text-muted-foreground">
          Prendas anotadas por los bailarines. Al aprobar, se crean en el
          inventario asignadas al bailarín.
        </p>
      </div>

      <nav className="flex gap-2" aria-label="Vista">
        {(
          [
            ["pendientes", `Pendientes (${totalPendientes})`],
            ["revisadas", "Revisadas"],
          ] as const
        ).map(([valor, etiqueta]) => (
          <Link
            key={valor}
            href={
              valor === "pendientes"
                ? "/propuestas"
                : "/propuestas?vista=revisadas"
            }
            aria-current={vista === valor ? "page" : undefined}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
              vista === valor
                ? "bg-primary text-primary-foreground"
                : "bg-white text-muted-foreground shadow-sm hover:text-foreground",
            )}
          >
            {etiqueta}
          </Link>
        ))}
      </nav>

      {vista === "revisadas" ? (
        <HistorialRevisadas propuestas={propuestas} limite={limiteRevisadas} />
      ) : (
        <>
          {!isAdmin && propuestas.length > 0 && (
            <p className="text-sm text-muted-foreground">
              Solo un admin puede aprobar o rechazar.
            </p>
          )}

          {propuestas.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              No hay prendas pendientes de revisión.
            </p>
          ) : (
            Array.from(porBailarin.entries()).map(([bailarin, lista]) => (
              <section key={bailarin} className="space-y-2">
                <h2 className="text-sm font-semibold text-muted-foreground">
                  {bailarin} ({lista.length})
                </h2>
                <div className="space-y-2">
                  {lista.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-col gap-3 rounded-lg border bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium">{p.nombre}</p>
                          <Badge variant="outline">{p.cuadroNombre}</Badge>
                          <Badge variant="secondary">{p.categoria}</Badge>
                          {p.tipo === "baja" ? (
                            <Badge variant="destructive">
                              Baja: ya no la tiene
                              {p.prendaExistente &&
                                ` · ${p.prendaExistente.codigo}`}
                            </Badge>
                          ) : p.prendaExistenteId ? (
                            <Badge>
                              Del inventario
                              {p.prendaExistente &&
                                ` · ${p.prendaExistente.codigo}`}
                            </Badge>
                          ) : (
                            <Badge variant="outline">
                              Nueva ·{" "}
                              {p.propietario === "Personal"
                                ? "Personal"
                                : "Ballet"}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {p.genero}
                          {p.color && ` · ${p.color}`}
                          {p.tallaONumero && ` · Talla ${p.tallaONumero}`}
                          {" · "}
                          {p.createdAt.toLocaleDateString("es-CL")}
                        </p>
                        {p.comentarios && (
                          <p className="text-xs">{p.comentarios}</p>
                        )}
                        <AvisoPrendaExistente propuesta={p} />
                      </div>
                      {isAdmin && (
                        <div className="flex gap-2 shrink-0">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={procesandoId === p.id}
                            onClick={() => {
                              setMotivo("");
                              setRechazando(p);
                            }}
                          >
                            <X className="h-4 w-4 mr-1" />
                            Rechazar
                          </Button>
                          <Button
                            size="sm"
                            disabled={procesandoId === p.id}
                            onClick={() => aprobar(p)}
                          >
                            <Check className="h-4 w-4 mr-1" />
                            {procesandoId === p.id
                              ? "Aprobando..."
                              : p.tipo === "baja"
                                ? "Aprobar baja"
                                : p.prendaExistenteId
                                  ? "Asignar"
                                  : "Aprobar"}
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            ))
          )}
        </>
      )}

      <Dialog
        open={!!rechazando}
        onOpenChange={(o) => !o && setRechazando(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Rechazar &ldquo;{rechazando?.nombre}&rdquo;
            </DialogTitle>
            <DialogDescription>
              El bailarín verá el motivo en su portal.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="motivo">Motivo (opcional)</Label>
            <Textarea
              id="motivo"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ej: ya está registrada en el inventario"
              maxLength={500}
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRechazando(null)}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={confirmarRechazo}>
              Rechazar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function HistorialRevisadas({
  propuestas,
  limite,
}: {
  propuestas: PropuestaConDetalle[];
  limite: number;
}) {
  if (propuestas.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-8 text-center">
        Todavía no hay prendas revisadas.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {propuestas.map((p) => (
        <div
          key={p.id}
          className="flex flex-col gap-2 rounded-lg border bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium">{p.nombre}</p>
              {p.estadoRevision === "aprobada" ? (
                <Badge>Aprobada</Badge>
              ) : (
                <Badge variant="destructive">Rechazada</Badge>
              )}
              {p.tipo === "baja" && <Badge variant="outline">Baja</Badge>}
              <Badge variant="outline">{p.cuadroNombre}</Badge>
              <Badge variant="secondary">{p.categoria}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {p.bailarinNombre}
              {p.tallaONumero && ` · Talla ${p.tallaONumero}`}
              {p.revisadoAt &&
                ` · Revisada el ${p.revisadoAt.toLocaleDateString("es-CL")}`}
            </p>
            {p.estadoRevision === "rechazada" && p.motivoRechazo && (
              <p className="text-xs">Motivo: {p.motivoRechazo}</p>
            )}
          </div>
          {p.estadoRevision === "aprobada" && p.prendaId && (
            <Button variant="ghost" size="sm" asChild className="shrink-0">
              <Link href={`/inventario/${p.prendaId}`}>
                <ExternalLink className="h-4 w-4 mr-1" />
                Ver en inventario
              </Link>
            </Button>
          )}
        </div>
      ))}
      {propuestas.length >= limite && (
        <p className="text-xs text-muted-foreground text-center pt-2">
          Se muestran las últimas {limite} revisiones.
        </p>
      )}
    </div>
  );
}

/** Estado actual de la prenda elegida del inventario y qué pasará al aprobar */
function AvisoPrendaExistente({
  propuesta: p,
}: {
  propuesta: PropuestaConDetalle;
}) {
  if (!p.prendaExistenteId) return null;
  const prenda = p.prendaExistente;

  if (p.tipo === "baja") {
    const motivo = p.motivoBaja ? MOTIVOS_BAJA[p.motivoBaja] : "Sin motivo";
    if (!prenda) {
      return (
        <p className="text-xs text-destructive">
          {motivo}. La prenda ya no existe en el inventario.
        </p>
      );
    }
    return (
      <p className="text-xs text-muted-foreground">
        <span className="font-medium text-foreground">{motivo}.</span>{" "}
        {prenda.bailarinActualId !== p.bailarinId
          ? "Ya no está asignada a este bailarín: solo se marcará como aprobada."
          : p.motivoBaja === "perdida"
            ? "Al aprobar se desasigna y queda como Faltante."
            : "Al aprobar se desasigna y queda Disponible."}
      </p>
    );
  }

  if (!prenda) {
    return (
      <p className="text-xs text-destructive">
        La prenda ya no existe en el inventario.
      </p>
    );
  }
  if (prenda.bailarinActualId === p.bailarinId) {
    return (
      <p className="text-xs text-muted-foreground">
        Ya está asignada a este bailarín.
      </p>
    );
  }
  if (prenda.bailarinActualId) {
    return (
      <p className="text-xs text-amber-700">
        Hoy la tiene {prenda.bailarinActualNombre ?? "otro bailarín"}: al
        asignar se registrará un traspaso.
      </p>
    );
  }
  if (prenda.estado !== "Disponible") {
    return (
      <p className="text-xs text-destructive">
        Está &ldquo;{prenda.estado}&rdquo;: cámbiala a Disponible para poder
        asignarla.
      </p>
    );
  }
  return (
    <p className="text-xs text-muted-foreground">
      Disponible en el inventario.
    </p>
  );
}
