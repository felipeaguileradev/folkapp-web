"use client";

import { useState } from "react";
import { Button } from "@/shared/components/ui/button";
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
import { cn } from "@/lib/utils";
import { toast } from "@/shared/hooks/useToast";
import { MOTIVOS_BAJA, type MotivoBaja } from "../../domain/propuesta.entity";
import { solicitarBajaAction } from "../../infrastructure/actions/portal.actions";
import type { PrendaAsignadaResumen } from "./MisPrendasContent";

interface SolicitarBajaDialogProps {
  /** Prenda para la que se pide la baja; null = cerrado */
  prenda: PrendaAsignadaResumen | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

export function SolicitarBajaDialog({
  prenda,
  onOpenChange,
  onSaved,
}: SolicitarBajaDialogProps) {
  const [motivo, setMotivo] = useState<MotivoBaja | null>(null);
  const [comentario, setComentario] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prenda) return;
    if (!motivo) {
      setError("Elige qué pasó con la prenda");
      return;
    }
    if (motivo === "otro" && !comentario.trim()) {
      setError("Cuéntanos qué pasó con la prenda");
      return;
    }

    setError(null);
    setIsSubmitting(true);
    const result = await solicitarBajaAction({
      prendaId: prenda.id,
      motivo,
      comentario,
    });
    setIsSubmitting(false);

    if (!result.success) {
      setError(result.error);
      return;
    }

    toast({
      title: "Solicitud enviada",
      description: `${prenda.nombre} queda pendiente de revisión`,
    });
    onSaved();
    onOpenChange(false);
  };

  return (
    <Dialog open={prenda !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Ya no tengo esta prenda</DialogTitle>
          <DialogDescription>
            {prenda && (
              <>
                {prenda.nombre}{" "}
                <span className="font-mono">({prenda.codigo})</span>. El equipo
                de vestuario revisará la solicitud antes de quitarla de tu
                lista.
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={enviar} className="space-y-4">
          {error && (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          )}

          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-medium">¿Qué pasó?</legend>
            {(Object.entries(MOTIVOS_BAJA) as [MotivoBaja, string][]).map(
              ([valor, etiqueta]) => (
                <label
                  key={valor}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors",
                    motivo === valor
                      ? "border-primary bg-primary/5"
                      : "hover:bg-muted/50",
                  )}
                >
                  <input
                    type="radio"
                    name="motivo-baja"
                    value={valor}
                    checked={motivo === valor}
                    onChange={() => setMotivo(valor)}
                    className="h-4 w-4 accent-primary"
                  />
                  {etiqueta}
                </label>
              ),
            )}
          </fieldset>

          <div className="space-y-2">
            <Label htmlFor="baja-comentario">
              Comentario{motivo === "otro" ? " *" : " (opcional)"}
            </Label>
            <Textarea
              id="baja-comentario"
              value={comentario}
              onChange={(e) => setComentario(e.target.value)}
              placeholder={
                motivo === "traspasada"
                  ? "¿A quién se la pasaste?"
                  : "Detalles que ayuden al equipo de vestuario"
              }
              maxLength={500}
              rows={2}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Enviando..." : "Enviar solicitud"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
