"use client";

import { useState } from "react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { toast } from "@/shared/hooks/useToast";
import type { Categoria, Genero, Propietario } from "@/shared/types";
import type { Propuesta } from "../../domain/propuesta.entity";
import type { ObligatoriaPortal } from "../../domain/obligatorias";
import {
  actualizarPropuestaAction,
  crearPropuestaAction,
} from "../../infrastructure/actions/portal.actions";

const CATEGORIAS: Categoria[] = [
  "Tocado",
  "Ropa superior",
  "Ropa inferior",
  "Calzado",
  "Accesorio",
  "Joyería",
];
const GENEROS: Genero[] = ["Femenino", "Masculino", "Unisex"];

interface PropuestaFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cuadros: { id: string; nombre: string }[];
  generoPorDefecto: Genero;
  onSaved: () => void;
  /** Si viene, el formulario edita esta anotación en vez de crear una nueva */
  propuesta?: Propuesta | null;
  /** Cuadro preseleccionado al anotar una prenda nueva */
  cuadroIdInicial?: string;
  /** Prendas obligatorias que le faltan (para rellenar el formulario) */
  faltantes?: ObligatoriaPortal[];
}

export function PropuestaFormDialog({
  open,
  onOpenChange,
  cuadros,
  generoPorDefecto,
  onSaved,
  propuesta = null,
  cuadroIdInicial = "",
  faltantes = [],
}: PropuestaFormDialogProps) {
  const isEditing = propuesta !== null;
  const [nombre, setNombre] = useState(propuesta?.nombre ?? "");
  const [cuadroId, setCuadroId] = useState(
    propuesta?.cuadroId ?? cuadroIdInicial,
  );
  const [categoria, setCategoria] = useState<Categoria | "">(
    propuesta?.categoria ?? "",
  );
  const [genero, setGenero] = useState<Genero>(
    propuesta?.genero ?? generoPorDefecto,
  );
  const [propietario, setPropietario] = useState<Propietario>(
    propuesta?.propietario ?? "Personal",
  );
  const [color, setColor] = useState(propuesta?.color ?? "");
  const [talla, setTalla] = useState(propuesta?.tallaONumero ?? "");
  const [comentarios, setComentarios] = useState(propuesta?.comentarios ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  /** Limpia los datos de la prenda, pero mantiene cuadro/categoría/género */
  const limpiarDetalle = () => {
    setNombre("");
    setColor("");
    setTalla("");
    setComentarios("");
    setError(null);
  };

  // Obligatorias que faltan en el cuadro elegido (o en todos si no hay)
  const faltantesVisibles = isEditing
    ? []
    : cuadroId
      ? faltantes.filter((o) => o.cuadroId === cuadroId)
      : faltantes;
  const nombreCuadro = (id: string) =>
    cuadros.find((c) => c.id === id)?.nombre ?? "Sin cuadro";

  const usarObligatoria = (o: ObligatoriaPortal) => {
    setNombre(o.nombrePrenda);
    setCategoria(o.categoria as Categoria);
    setCuadroId(o.cuadroId);
  };

  const guardar = async (seguirAnotando: boolean) => {
    setError(null);
    if (!nombre.trim() || !cuadroId || !categoria) {
      setError("Completa nombre, cuadro y categoría");
      return;
    }

    setIsSubmitting(true);
    const datos = {
      nombre,
      cuadroId,
      categoria,
      genero,
      propietario,
      color,
      tallaONumero: talla,
      comentarios,
    };
    const result = propuesta
      ? await actualizarPropuestaAction(propuesta.id, datos)
      : await crearPropuestaAction(datos);
    setIsSubmitting(false);

    if (!result.success) {
      setError(result.error);
      return;
    }

    toast({
      title: isEditing ? "Cambios guardados" : "Prenda anotada",
      description: nombre.trim(),
    });
    onSaved();
    if (isEditing || !seguirAnotando) {
      onOpenChange(false);
    } else {
      limpiarDetalle();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Editar prenda" : "Anotar prenda"}
          </DialogTitle>
          <DialogDescription>
            {propuesta?.estadoRevision === "rechazada"
              ? "Corrige los datos y se enviará de nuevo a revisión."
              : "Quedará pendiente hasta que la revise el equipo de vestuario."}
          </DialogDescription>
        </DialogHeader>

        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            guardar(false);
          }}
        >
          {error && (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          )}

          {faltantesVisibles.length > 0 && (
            <div className="space-y-1.5 rounded-lg border border-amber-200 bg-amber-50/60 p-3">
              <p className="text-xs font-medium text-amber-800">
                {faltantesVisibles.length === 1
                  ? "Te falta 1 prenda obligatoria"
                  : `Te faltan ${faltantesVisibles.length} prendas obligatorias`}
                {cuadroId && ` en ${nombreCuadro(cuadroId)}`}
                <span className="font-normal text-amber-800/80">
                  {" "}
                  · toca una para rellenar
                </span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {faltantesVisibles.map((o) => {
                  const elegida =
                    o.cuadroId === cuadroId &&
                    o.categoria === categoria &&
                    o.nombrePrenda === nombre;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => usarObligatoria(o)}
                      aria-pressed={elegida}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                        elegida
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-amber-300 bg-background text-amber-900 hover:bg-amber-100"
                      }`}
                    >
                      {!cuadroId && (
                        <span className="opacity-70">
                          {nombreCuadro(o.cuadroId)} ·
                        </span>
                      )}
                      {o.nombrePrenda}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="prop-nombre">Nombre de la prenda *</Label>
            <Input
              id="prop-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej: Chupalla, Faja, Ojotas"
              maxLength={100}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Cuadro *</Label>
              <Select value={cuadroId} onValueChange={setCuadroId}>
                <SelectTrigger>
                  <SelectValue placeholder="Elegir" />
                </SelectTrigger>
                <SelectContent>
                  {cuadros.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Categoría *</Label>
              <Select
                value={categoria}
                onValueChange={(v) => setCategoria(v as Categoria)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Elegir" />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIAS.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>¿De quién es?</Label>
              <Select
                value={propietario}
                onValueChange={(v) => setPropietario(v as Propietario)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Personal">Mía</SelectItem>
                  <SelectItem value="Ballet">Del ballet</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Género</Label>
              <Select
                value={genero}
                onValueChange={(v) => setGenero(v as Genero)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {GENEROS.map((g) => (
                    <SelectItem key={g} value={g}>
                      {g}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="prop-color">Color</Label>
              <Input
                id="prop-color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                maxLength={50}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="prop-talla">Talla / N°</Label>
              <Input
                id="prop-talla"
                value={talla}
                onChange={(e) => setTalla(e.target.value)}
                maxLength={20}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="prop-comentarios">Comentarios</Label>
            <Textarea
              id="prop-comentarios"
              value={comentarios}
              onChange={(e) => setComentarios(e.target.value)}
              placeholder="Estado, detalles, marcas…"
              maxLength={500}
              rows={2}
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            {!isEditing && (
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => guardar(true)}
              >
                Guardar y anotar otra
              </Button>
            )}
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Guardando..." : "Guardar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
