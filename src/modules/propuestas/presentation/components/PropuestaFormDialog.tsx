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
import { crearPropuestaAction } from "../../infrastructure/actions/portal.actions";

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
}

export function PropuestaFormDialog({
  open,
  onOpenChange,
  cuadros,
  generoPorDefecto,
  onSaved,
}: PropuestaFormDialogProps) {
  const [nombre, setNombre] = useState("");
  const [cuadroId, setCuadroId] = useState("");
  const [categoria, setCategoria] = useState<Categoria | "">("");
  const [genero, setGenero] = useState<Genero>(generoPorDefecto);
  const [propietario, setPropietario] = useState<Propietario>("Personal");
  const [color, setColor] = useState("");
  const [talla, setTalla] = useState("");
  const [comentarios, setComentarios] = useState("");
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

  const guardar = async (seguirAnotando: boolean) => {
    setError(null);
    if (!nombre.trim() || !cuadroId || !categoria) {
      setError("Completa nombre, cuadro y categoría");
      return;
    }

    setIsSubmitting(true);
    const result = await crearPropuestaAction({
      nombre,
      cuadroId,
      categoria,
      genero,
      propietario,
      color,
      tallaONumero: talla,
      comentarios,
    });
    setIsSubmitting(false);

    if (!result.success) {
      setError(result.error);
      return;
    }

    toast({ title: "Prenda anotada", description: nombre.trim() });
    limpiarDetalle();
    onSaved();
    if (!seguirAnotando) onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Anotar prenda</DialogTitle>
          <DialogDescription>
            Quedará pendiente hasta que la revise el equipo de vestuario.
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
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => guardar(true)}
            >
              Guardar y anotar otra
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Guardando..." : "Guardar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
