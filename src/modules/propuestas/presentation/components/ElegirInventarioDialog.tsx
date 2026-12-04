"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Plus, Search, X } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";
import { Checkbox } from "@/shared/components/ui/checkbox";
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
import { prendaUsaCuadro } from "@/modules/inventario/domain/rules";
import {
  elegirPrendasInventarioAction,
  obtenerCatalogoAction,
  type CatalogoPrenda,
} from "../../infrastructure/actions/portal.actions";
import {
  prendaCubreObligatoria,
  type ObligatoriaPortal,
  type VinculosPorPrenda,
} from "../../domain/obligatorias";

const TODOS = "todos";
const MAX_VISIBLES = 150;
const CATEGORIAS = [
  "Tocado",
  "Ropa superior",
  "Ropa inferior",
  "Calzado",
  "Accesorio",
  "Joyería",
];

interface ElegirInventarioDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cuadros: { id: string; nombre: string }[];
  cuadroIdInicial?: string;
  onSaved: () => void;
  /** Cambiar al formulario de prenda nueva (no está en el inventario) */
  onAnotarNueva: (cuadroId: string) => void;
  /** Nombres de prendas que ya tiene o anotó: sus iguales se ocultan */
  nombresTomados?: string[];
  /** Prendas obligatorias de sus cuadros, con su estado */
  obligatorias?: ObligatoriaPortal[];
  vinculos?: VinculosPorPrenda;
  /** Abrir filtrado por las prendas que cubren esta obligatoria */
  obligatoriaIdInicial?: string;
}

function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Nombre comparable para detectar prendas repetidas. */
function normalizarNombre(nombre: string): string {
  return normalizar(nombre).replace(/\s+/g, " ").trim();
}

export function ElegirInventarioDialog({
  open,
  onOpenChange,
  cuadros,
  cuadroIdInicial = "",
  onSaved,
  onAnotarNueva,
  nombresTomados = [],
  obligatorias = [],
  vinculos = {},
  obligatoriaIdInicial = "",
}: ElegirInventarioDialogProps) {
  const [catalogo, setCatalogo] = useState<CatalogoPrenda[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [cuadroId, setCuadroId] = useState(cuadroIdInicial || TODOS);
  const [categoria, setCategoria] = useState(TODOS);
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [mostrarRepetidas, setMostrarRepetidas] = useState(false);
  const [obligatoriaId, setObligatoriaId] = useState(obligatoriaIdInicial);

  const faltantes = useMemo(
    () => obligatorias.filter((o) => o.estado === "falta"),
    [obligatorias],
  );
  const obligatoriaActiva =
    faltantes.find((o) => o.id === obligatoriaId) ?? null;

  // IDs de obligatorias por cuadro (para la regla de cobertura)
  const itemsPorCuadro = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const o of obligatorias) {
      const set = map.get(o.cuadroId) ?? new Set<string>();
      set.add(o.id);
      map.set(o.cuadroId, set);
    }
    return map;
  }, [obligatorias]);

  const cubre = useCallback(
    (p: CatalogoPrenda, o: ObligatoriaPortal) =>
      prendaCubreObligatoria(
        p,
        o,
        vinculos,
        itemsPorCuadro.get(o.cuadroId) ?? new Set(),
      ),
    [vinculos, itemsPorCuadro],
  );

  /** ¿La prenda cubre alguna obligatoria que le falta? */
  const cubreFaltante = useCallback(
    (p: CatalogoPrenda) =>
      !p.esMia && !p.yaAnotada && faltantes.some((o) => cubre(p, o)),
    [faltantes, cubre],
  );

  // Faltantes del cuadro elegido (o de todos)
  const faltantesVisibles =
    cuadroId === TODOS
      ? faltantes
      : faltantes.filter((o) => o.cuadroId === cuadroId);
  const nombreCuadro = (id: string) =>
    cuadros.find((c) => c.id === id)?.nombre ?? "Sin cuadro";

  const elegirObligatoria = (o: ObligatoriaPortal) => {
    if (obligatoriaId === o.id) {
      setObligatoriaId("");
      return;
    }
    setObligatoriaId(o.id);
    setCuadroId(o.cuadroId);
    setCategoria(TODOS);
  };

  // Cargar el inventario cada vez que se abre (puede haber cambiado)
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setCatalogo(null);
    setError(null);
    setSeleccion(new Set());
    setMostrarRepetidas(false);
    setObligatoriaId(obligatoriaIdInicial);
    obtenerCatalogoAction().then((result) => {
      if (cancelled) return;
      if (result.success) setCatalogo(result.data);
      else setError(result.error);
    });
    return () => {
      cancelled = true;
    };
  }, [open, obligatoriaIdInicial]);

  // Repetidas: mismo nombre que una que ya es suya, ya anotó o ya marcó en
  // este diálogo. Se ocultan por defecto, salvo al buscar.
  const esRepetida = useMemo(() => {
    const tomados = new Set([
      ...nombresTomados.map(normalizarNombre),
      ...(catalogo ?? [])
        .filter((p) => p.esMia || p.yaAnotada || seleccion.has(p.id))
        .map((p) => normalizarNombre(p.nombre)),
    ]);
    return (p: CatalogoPrenda) =>
      !p.esMia &&
      !p.yaAnotada &&
      !seleccion.has(p.id) &&
      tomados.has(normalizarNombre(p.nombre));
  }, [catalogo, seleccion, nombresTomados]);

  const q = normalizar(busqueda.trim());

  // Filtradas por obligatoria (o cuadro y categoría) y búsqueda
  // (incluye repetidas)
  const coincidentes = useMemo(() => {
    if (!catalogo) return [];
    const filtradasBase = catalogo.filter((p) => {
      if (obligatoriaActiva) {
        if (!cubre(p, obligatoriaActiva)) return false;
      } else {
        if (cuadroId !== TODOS && !prendaUsaCuadro(p, cuadroId)) return false;
        if (categoria !== TODOS && p.categoria !== categoria) return false;
      }
      if (!q) return true;
      return normalizar(
        [p.nombre, p.codigo, p.identificadorFisico, p.color, p.talla]
          .filter(Boolean)
          .join(" "),
      ).includes(q);
    });
    // Las que cubren una obligatoria que le falta, primero
    return filtradasBase
      .map((p) => ({ p, prioridad: cubreFaltante(p) ? 0 : 1 }))
      .sort((a, b) => a.prioridad - b.prioridad)
      .map(({ p }) => p);
  }, [catalogo, q, cuadroId, categoria, obligatoriaActiva, cubre, cubreFaltante]);

  // Al buscar o filtrar por una obligatoria se muestran también las repetidas
  const verTodas = !!q || !!obligatoriaActiva;

  const cantidadRepetidas = useMemo(
    () => (verTodas ? 0 : coincidentes.filter(esRepetida).length),
    [coincidentes, esRepetida, verTodas],
  );

  const filtradas = useMemo(
    () =>
      verTodas || mostrarRepetidas
        ? coincidentes
        : coincidentes.filter((p) => !esRepetida(p)),
    [coincidentes, esRepetida, mostrarRepetidas, verTodas],
  );

  const visibles = filtradas.slice(0, MAX_VISIBLES);

  const toggle = (id: string) => {
    setSeleccion((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const agregar = async () => {
    setIsSubmitting(true);
    const result = await elegirPrendasInventarioAction(Array.from(seleccion));
    setIsSubmitting(false);

    if (!result.success) {
      toast({
        variant: "destructive",
        title: "Error",
        description: result.error,
      });
      return;
    }

    const { agregadas, omitidas } = result.data;
    toast({
      title:
        agregadas === 1
          ? "1 prenda agregada"
          : `${agregadas} prendas agregadas`,
      description:
        omitidas > 0
          ? `${omitidas} ya estaban anotadas o ya no están disponibles`
          : "Quedan pendientes de revisión",
    });
    onSaved();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92dvh] flex-col gap-4 sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Elegir del inventario</DialogTitle>
          <DialogDescription>
            Marca las prendas del ballet que tienes. Quedarán pendientes hasta
            que las revise el equipo de vestuario.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre, código, color…"
              className="pl-9"
              aria-label="Buscar prenda"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:contents">
            <Select
              value={cuadroId}
              onValueChange={(v) => {
                setCuadroId(v);
                setObligatoriaId("");
              }}
            >
              <SelectTrigger className="sm:w-36" aria-label="Cuadro">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TODOS}>Todos los cuadros</SelectItem>
                {cuadros.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={categoria}
              onValueChange={(v) => {
                setCategoria(v);
                setObligatoriaId("");
              }}
            >
              <SelectTrigger className="sm:w-40" aria-label="Categoría">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TODOS}>Todas las categorías</SelectItem>
                {CATEGORIAS.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {faltantesVisibles.length > 0 && (
          <div className="-mt-1 space-y-1.5">
            <p className="text-xs font-medium text-amber-700">
              {faltantesVisibles.length === 1
                ? "Te falta 1 prenda obligatoria"
                : `Te faltan ${faltantesVisibles.length} prendas obligatorias`}
              {cuadroId !== TODOS && ` en ${nombreCuadro(cuadroId)}`}
              <span className="font-normal text-muted-foreground">
                {" "}
                · toca una para ver las que sirven
              </span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {faltantesVisibles.map((o) => {
                const activa = o.id === obligatoriaId;
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => elegirObligatoria(o)}
                    aria-pressed={activa}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      activa
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                    }`}
                  >
                    {cuadroId === TODOS && (
                      <span className="opacity-70">
                        {nombreCuadro(o.cuadroId)} ·
                      </span>
                    )}
                    {o.nombrePrenda}
                    {activa && <X className="h-3 w-3" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="min-h-[200px] flex-1 overflow-y-auto rounded-lg border">
          {error ? (
            <p className="p-6 text-center text-sm text-destructive">{error}</p>
          ) : !catalogo ? (
            <div className="flex items-center justify-center gap-2 p-6 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Cargando inventario…
            </div>
          ) : visibles.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">
              {obligatoriaActiva
                ? `No hay prendas en el inventario para “${obligatoriaActiva.nombrePrenda}”. Si la tienes, anótala como nueva.`
                : cantidadRepetidas > 0 && !mostrarRepetidas
                  ? "Solo quedan prendas iguales a las que ya tienes."
                  : "No hay prendas que coincidan."}
            </p>
          ) : (
            <ul className="divide-y">
              {visibles.map((p) => {
                const bloqueada = p.esMia || p.yaAnotada;
                const marcada = seleccion.has(p.id);
                return (
                  <li key={p.id}>
                    <label
                      className={`flex cursor-pointer items-start gap-3 px-3 py-2.5 ${
                        bloqueada
                          ? "cursor-default opacity-60"
                          : marcada
                            ? "bg-primary/5"
                            : "hover:bg-muted/50"
                      }`}
                    >
                      <Checkbox
                        className="mt-0.5"
                        checked={marcada || bloqueada}
                        disabled={bloqueada}
                        onCheckedChange={() => toggle(p.id)}
                        aria-label={`${p.nombre} ${p.codigo}`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">{p.nombre}</p>
                        <p className="text-xs text-muted-foreground">
                          <span className="font-mono">{p.codigo}</span>
                          {" · "}
                          {p.categoria}
                          {p.talla && ` · Talla ${p.talla}`}
                          {p.color && ` · ${p.color}`}
                          {p.identificadorFisico &&
                            ` · ${p.identificadorFisico}`}
                        </p>
                      </div>
                      {cubreFaltante(p) && (
                        <Badge className="shrink-0 border-transparent bg-amber-100 text-amber-900 hover:bg-amber-100">
                          Obligatoria
                        </Badge>
                      )}
                      {esRepetida(p) && (
                        <Badge
                          variant="outline"
                          className="shrink-0 text-muted-foreground"
                        >
                          Repetida
                        </Badge>
                      )}
                      {p.esMia ? (
                        <Badge variant="outline" className="shrink-0">
                          Ya es tuya
                        </Badge>
                      ) : p.yaAnotada ? (
                        <Badge variant="secondary" className="shrink-0">
                          Ya anotada
                        </Badge>
                      ) : (
                        p.estado !== "Disponible" && (
                          <Badge variant="outline" className="shrink-0">
                            {p.estado}
                          </Badge>
                        )
                      )}
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {(filtradas.length > MAX_VISIBLES || cantidadRepetidas > 0) && (
          <div className="-mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {filtradas.length > MAX_VISIBLES ? (
              <p>
                Se muestran {MAX_VISIBLES} de {filtradas.length}. Usa la
                búsqueda o los filtros para encontrar la tuya.
              </p>
            ) : (
              <span />
            )}
            {cantidadRepetidas > 0 && (
              <button
                type="button"
                onClick={() => setMostrarRepetidas((v) => !v)}
                className="text-primary hover:underline"
              >
                {mostrarRepetidas
                  ? "Ocultar repetidas"
                  : `Mostrar repetidas (${cantidadRepetidas} ocultas)`}
              </button>
            )}
          </div>
        )}

        <DialogFooter className="flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-0">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onAnotarNueva(cuadroId === TODOS ? "" : cuadroId)}
          >
            <Plus className="h-4 w-4" />
            No está en la lista: anotar nueva
          </Button>
          <Button
            onClick={agregar}
            disabled={seleccion.size === 0 || isSubmitting}
          >
            {isSubmitting
              ? "Agregando..."
              : `Agregar${seleccion.size > 0 ? ` (${seleccion.size})` : ""}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
