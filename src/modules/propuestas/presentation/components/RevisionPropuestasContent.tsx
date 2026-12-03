"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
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
import type { PropuestaConDetalle } from "../../domain/propuesta.entity";
import {
  aprobarPropuestaAction,
  rechazarPropuestaAction,
} from "../../infrastructure/actions/revision.actions";

interface RevisionPropuestasContentProps {
  propuestas: PropuestaConDetalle[];
}

export function RevisionPropuestasContent({
  propuestas,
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
    notificar(result, `"${p.nombre}" agregada al inventario`);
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
                      <Badge variant="outline">
                        {p.propietario === "Personal" ? "Personal" : "Ballet"}
                      </Badge>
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
                        {procesandoId === p.id ? "Aprobando..." : "Aprobar"}
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        ))
      )}

      <Dialog
        open={!!rechazando}
        onOpenChange={(o) => !o && setRechazando(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Rechazar &ldquo;{rechazando?.nombre}&rdquo;</DialogTitle>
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
