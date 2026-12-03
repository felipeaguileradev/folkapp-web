"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Pencil, Plus, Shirt, Trash2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import { toast } from "@/shared/hooks/useToast";
import type { Genero } from "@/shared/types";
import { logoutAction } from "@/modules/auth/presentation/actions";
import type { Propuesta } from "../../domain/propuesta.entity";
import { eliminarPropuestaAction } from "../../infrastructure/actions/portal.actions";
import { PropuestaFormDialog } from "./PropuestaFormDialog";

export interface PrendaAsignadaResumen {
  id: string;
  nombre: string;
  codigo: string;
  categoria: string;
  cuadroId: string;
  talla: string | null;
}

interface MisPrendasContentProps {
  nombreBailarin: string;
  genero: Genero;
  cuadros: { id: string; nombre: string }[];
  prendasAsignadas: PrendaAsignadaResumen[];
  propuestas: Propuesta[];
}

export function MisPrendasContent({
  nombreBailarin,
  genero,
  cuadros,
  prendasAsignadas,
  propuestas,
}: MisPrendasContentProps) {
  const router = useRouter();
  const [isFormOpen, setIsFormOpen] = useState(false);
  // Anotación en edición (null = formulario de nueva prenda)
  const [editando, setEditando] = useState<Propuesta | null>(null);
  const [eliminandoId, setEliminandoId] = useState<string | null>(null);

  const cuadroNombre = (id: string) =>
    cuadros.find((c) => c.id === id)?.nombre ?? "—";

  const handleLogout = async () => {
    await logoutAction();
    router.push("/login");
    router.refresh();
  };

  const handleEliminar = async (id: string) => {
    setEliminandoId(id);
    const result = await eliminarPropuestaAction(id);
    setEliminandoId(null);
    if (result.success) {
      router.refresh();
    } else {
      toast({
        variant: "destructive",
        title: "Error",
        description: result.error,
      });
    }
  };

  // Las aprobadas ya aparecen en "Registradas en el inventario"
  const registros = propuestas.filter((p) => p.estadoRevision !== "aprobada");

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Hola,</p>
          <h1 className="text-2xl font-bold leading-tight">{nombreBailarin}</h1>
        </div>
        <Button variant="ghost" size="sm" onClick={handleLogout}>
          <LogOut className="h-4 w-4 mr-1" />
          Salir
        </Button>
      </header>

      <Button
        className="w-full sm:w-auto"
        size="lg"
        onClick={() => {
          setEditando(null);
          setIsFormOpen(true);
        }}
      >
        <Plus className="h-4 w-4 mr-1" />
        Anotar prenda
      </Button>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Mis anotaciones ({registros.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {registros.length === 0 ? (
            <p className="text-sm text-muted-foreground py-2">
              Todavía no anotas prendas. Usa &ldquo;Anotar prenda&rdquo; para
              agregar las que tienes.
            </p>
          ) : (
            registros.map((p) => (
              <div
                key={p.id}
                className="flex items-start justify-between gap-3 rounded-lg border px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{p.nombre}</p>
                  <p className="text-xs text-muted-foreground">
                    {cuadroNombre(p.cuadroId)} · {p.categoria}
                    {p.tallaONumero && ` · Talla ${p.tallaONumero}`}
                    {" · "}
                    {p.propietario === "Personal" ? "Mía" : "Del ballet"}
                  </p>
                  {p.estadoRevision === "rechazada" && p.motivoRechazo && (
                    <p className="text-xs text-destructive mt-1">
                      {p.motivoRechazo}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {p.estadoRevision === "pendiente" ? (
                    <Badge variant="secondary">Pendiente</Badge>
                  ) : (
                    <Badge variant="destructive">Rechazada</Badge>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => {
                      setEditando(p);
                      setIsFormOpen(true);
                    }}
                    aria-label={`Editar ${p.nombre}`}
                    title={
                      p.estadoRevision === "rechazada"
                        ? "Corregir y reenviar"
                        : "Editar"
                    }
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => handleEliminar(p.id)}
                    disabled={eliminandoId === p.id}
                    aria-label={`Eliminar ${p.nombre}`}
                    title="Eliminar"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Shirt className="h-4 w-4" />
            Registradas en el inventario ({prendasAsignadas.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {prendasAsignadas.length === 0 ? (
            <p className="text-sm text-muted-foreground py-2">
              No tienes prendas registradas a tu nombre.
            </p>
          ) : (
            prendasAsignadas.map((p) => (
              <div key={p.id} className="rounded-lg border px-3 py-2">
                <p className="text-sm font-medium">{p.nombre}</p>
                <p className="text-xs text-muted-foreground">
                  <span className="font-mono">{p.codigo}</span> ·{" "}
                  {cuadroNombre(p.cuadroId)} · {p.categoria}
                  {p.talla && ` · Talla ${p.talla}`}
                </p>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <PropuestaFormDialog
        // Remontar al cambiar de anotación para precargar sus datos
        key={editando?.id ?? "nueva"}
        propuesta={editando}
        open={isFormOpen}
        onOpenChange={setIsFormOpen}
        cuadros={cuadros}
        generoPorDefecto={genero}
        onSaved={() => router.refresh()}
      />
    </div>
  );
}
