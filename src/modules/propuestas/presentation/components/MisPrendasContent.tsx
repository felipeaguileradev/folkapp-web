"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  Circle,
  Clock,
  LogOut,
  PackageMinus,
  PackageSearch,
  Pencil,
  Plus,
  Search,
  Trash2,
  Undo2,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/shared/components/ui/card";
import { toast } from "@/shared/hooks/useToast";
import type { Genero } from "@/shared/types";
import { logoutAction } from "@/modules/auth/presentation/actions";
import { MOTIVOS_BAJA, type Propuesta } from "../../domain/propuesta.entity";
import type {
  ObligatoriaPortal,
  VinculosPorPrenda,
} from "../../domain/obligatorias";
import { eliminarPropuestaAction } from "../../infrastructure/actions/portal.actions";
import { PropuestaFormDialog } from "./PropuestaFormDialog";
import { ElegirInventarioDialog } from "./ElegirInventarioDialog";
import { SolicitarBajaDialog } from "./SolicitarBajaDialog";

export interface PrendaAsignadaResumen {
  id: string;
  nombre: string;
  codigo: string;
  categoria: string;
  /** Cuadro bajo el que se muestra (el que baila, si la prenda es de varios) */
  cuadroId: string;
  talla: string | null;
}

interface MisPrendasContentProps {
  nombreBailarin: string;
  genero: Genero;
  cuadros: { id: string; nombre: string }[];
  prendasAsignadas: PrendaAsignadaResumen[];
  propuestas: Propuesta[];
  /** Prendas obligatorias de los cuadros que baila, con su estado */
  obligatorias?: ObligatoriaPortal[];
  vinculos?: VinculosPorPrenda;
}

const CATEGORIA_ORDER = [
  "Tocado",
  "Ropa superior",
  "Ropa inferior",
  "Calzado",
  "Accesorio",
  "Joyería",
];

/** Elemento de la lista de un cuadro: prenda del inventario o anotación */
type Item =
  | {
      tipo: "inventario";
      categoria: string;
      nombre: string;
      prenda: PrendaAsignadaResumen;
      /** Última solicitud de baja (pendiente o rechazada), si la hay */
      baja?: Propuesta;
    }
  | {
      tipo: "anotacion";
      categoria: string;
      nombre: string;
      propuesta: Propuesta;
    };

interface GrupoCuadro {
  cuadroId: string;
  nombre: string;
  items: Item[];
  registradas: number;
  pendientes: number;
  rechazadas: number;
}

function ordenarItems(a: Item, b: Item): number {
  const cat =
    CATEGORIA_ORDER.indexOf(a.categoria) - CATEGORIA_ORDER.indexOf(b.categoria);
  return cat !== 0 ? cat : a.nombre.localeCompare(b.nombre, "es");
}

function agruparPorCuadro(
  cuadros: { id: string; nombre: string }[],
  prendas: PrendaAsignadaResumen[],
  anotaciones: Propuesta[],
  bajas: Map<string, Propuesta>,
  /** Cuadros con obligatorias: aparecen aunque no tenga prendas */
  cuadrosConObligatorias: string[],
): GrupoCuadro[] {
  const grupos = new Map<string, GrupoCuadro>();
  const grupo = (cuadroId: string) => {
    let g = grupos.get(cuadroId);
    if (!g) {
      g = {
        cuadroId,
        nombre: cuadros.find((c) => c.id === cuadroId)?.nombre ?? "Sin cuadro",
        items: [],
        registradas: 0,
        pendientes: 0,
        rechazadas: 0,
      };
      grupos.set(cuadroId, g);
    }
    return g;
  };

  cuadrosConObligatorias.forEach(grupo);

  for (const prenda of prendas) {
    const g = grupo(prenda.cuadroId);
    const baja = bajas.get(prenda.id);
    g.items.push({
      tipo: "inventario",
      categoria: prenda.categoria,
      nombre: prenda.nombre,
      prenda,
      baja,
    });
    g.registradas++;
    if (baja?.estadoRevision === "pendiente") g.pendientes++;
  }
  for (const propuesta of anotaciones) {
    const g = grupo(propuesta.cuadroId);
    g.items.push({
      tipo: "anotacion",
      categoria: propuesta.categoria,
      nombre: propuesta.nombre,
      propuesta,
    });
    if (propuesta.estadoRevision === "pendiente") g.pendientes++;
    else g.rechazadas++;
  }

  return Array.from(grupos.values())
    .map((g) => ({ ...g, items: g.items.sort(ordenarItems) }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

/** Bajo el breakpoint md de Tailwind (768px) */
const MEDIA_MOVIL = "(max-width: 767px)";

export function MisPrendasContent({
  nombreBailarin,
  genero,
  cuadros,
  prendasAsignadas,
  propuestas,
  obligatorias = [],
  vinculos = {},
}: MisPrendasContentProps) {
  const router = useRouter();
  const [isFormOpen, setIsFormOpen] = useState(false);
  // Anotación en edición (null = formulario de nueva prenda)
  const [editando, setEditando] = useState<Propuesta | null>(null);
  // Cuadro preseleccionado al anotar desde la tarjeta de un cuadro
  const [cuadroInicial, setCuadroInicial] = useState("");
  const [eliminandoId, setEliminandoId] = useState<string | null>(null);
  const [isInventarioOpen, setIsInventarioOpen] = useState(false);
  // Obligatoria faltante con la que se abre el inventario (botón "Buscar")
  const [obligatoriaInicial, setObligatoriaInicial] = useState("");
  // Cuadros minimizados (solo se ve el encabezado de la tarjeta).
  // null = aún sin tocar: minimizadas en móvil y abiertas en escritorio,
  // resuelto con CSS para que no parpadee al cargar.
  const [cerrados, setCerrados] = useState<Set<string> | null>(null);
  const [esMovil, setEsMovil] = useState<boolean | null>(null);

  useEffect(() => {
    setEsMovil(window.matchMedia(MEDIA_MOVIL).matches);
  }, []);

  /** Estado actual concreto (resuelve el valor por defecto según pantalla) */
  const cerradosActuales = (ids: string[]) =>
    cerrados ??
    (window.matchMedia(MEDIA_MOVIL).matches ? new Set(ids) : new Set<string>());

  const toggleCuadro = (cuadroId: string, ids: string[]) => {
    setCerrados(() => {
      const next = new Set(cerradosActuales(ids));
      if (next.has(cuadroId)) next.delete(cuadroId);
      else next.add(cuadroId);
      return next;
    });
  };
  // Prenda para la que se pide la baja ("ya no la tengo")
  const [bajaPrenda, setBajaPrenda] = useState<PrendaAsignadaResumen | null>(
    null,
  );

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

  const abrirNueva = (cuadroId = "") => {
    setEditando(null);
    setCuadroInicial(cuadroId);
    setIsFormOpen(true);
  };

  const abrirInventario = (cuadroId = "", obligatoriaId = "") => {
    setCuadroInicial(cuadroId);
    setObligatoriaInicial(obligatoriaId);
    setIsInventarioOpen(true);
  };

  const abrirEdicion = (propuesta: Propuesta) => {
    setEditando(propuesta);
    setIsFormOpen(true);
  };

  // Las aprobadas ya se reflejan en el inventario (aparecen o desaparecen)
  const vigentes = propuestas.filter((p) => p.estadoRevision !== "aprobada");
  const anotaciones = vigentes.filter((p) => p.tipo === "alta");
  // Última solicitud de baja por prenda (vienen ordenadas de más nueva a más antigua)
  const bajas = new Map<string, Propuesta>();
  for (const p of vigentes) {
    if (
      p.tipo === "baja" &&
      p.prendaExistenteId &&
      !bajas.has(p.prendaExistenteId)
    ) {
      bajas.set(p.prendaExistenteId, p);
    }
  }
  const grupos = agruparPorCuadro(
    cuadros,
    prendasAsignadas,
    anotaciones,
    bajas,
    Array.from(new Set(obligatorias.map((o) => o.cuadroId))),
  );
  const idsGrupos = grupos.map((g) => g.cuadroId);
  const todosCerrados = cerrados
    ? idsGrupos.every((id) => cerrados.has(id))
    : esMovil === true;
  const obligatoriasPorCuadro = new Map<string, ObligatoriaPortal[]>();
  for (const o of obligatorias) {
    const lista = obligatoriasPorCuadro.get(o.cuadroId) ?? [];
    lista.push(o);
    obligatoriasPorCuadro.set(o.cuadroId, lista);
  }
  const faltantes = obligatorias.filter((o) => o.estado === "falta");
  const totalPendientes = vigentes.filter(
    (p) => p.estadoRevision === "pendiente",
  ).length;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">Hola,</p>
          <h1 className="text-2xl font-bold leading-tight sm:text-3xl">
            {nombreBailarin}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {prendasAsignadas.length} en el inventario · {totalPendientes}{" "}
            {totalPendientes === 1 ? "pendiente" : "pendientes"} de revisión
          </p>
          {obligatorias.length > 0 && (
            <p
              className={`mt-1 text-sm font-medium ${
                faltantes.length > 0 ? "text-amber-700" : "text-emerald-700"
              }`}
            >
              {faltantes.length === 0
                ? "Tienes todas las prendas obligatorias"
                : faltantes.length === 1
                  ? "Te falta 1 prenda obligatoria"
                  : `Te faltan ${faltantes.length} prendas obligatorias`}
            </p>
          )}
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <Button
            className="flex-1 sm:flex-none"
            size="lg"
            onClick={() => abrirInventario()}
          >
            <PackageSearch className="h-4 w-4 mr-1" />
            Elegir del inventario
          </Button>
          <Button
            className="flex-1 sm:flex-none"
            variant="outline"
            size="lg"
            onClick={() => abrirNueva()}
          >
            <Plus className="h-4 w-4 mr-1" />
            Prenda nueva
          </Button>
          <Button variant="ghost" size="lg" onClick={handleLogout}>
            <LogOut className="h-4 w-4 mr-1" />
            Salir
          </Button>
        </div>
      </header>

      {grupos.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-sm text-muted-foreground">
              Todavía no tienes prendas. Usa &ldquo;Elegir del inventario&rdquo;
              para marcar las del ballet que tienes, o &ldquo;Prenda
              nueva&rdquo; si no está en el inventario.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {grupos.length > 1 && (
            <div className="flex justify-end">
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  setCerrados(todosCerrados ? new Set() : new Set(idsGrupos))
                }
              >
                {todosCerrados ? (
                  <>
                    <ChevronsUpDown className="h-4 w-4" />
                    Expandir todos
                  </>
                ) : (
                  <>
                    <ChevronsDownUp className="h-4 w-4" />
                    Minimizar todos
                  </>
                )}
              </Button>
            </div>
          )}
          <div className="grid items-start gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {grupos.map((g) => {
              // null: sin tocar, lo decide el CSS según el ancho de pantalla
              const abierto: boolean | null = cerrados
                ? !cerrados.has(g.cuadroId)
                : null;
              return (
                <Card key={g.cuadroId}>
                  <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
                    <h3 className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => toggleCuadro(g.cuadroId, idsGrupos)}
                        aria-expanded={
                          abierto ?? (esMovil === null ? undefined : !esMovil)
                        }
                        aria-controls={`cuadro-${g.cuadroId}`}
                        className="-m-1 flex w-full min-w-0 items-start gap-2 rounded-md p-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <ChevronDown
                          className={`-mt-px h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-200 ${
                            abierto === null
                              ? "-rotate-90 md:rotate-0"
                              : abierto
                                ? ""
                                : "-rotate-90"
                          }`}
                        />
                        <span className="min-w-0">
                          <span className="block text-lg font-semibold leading-none tracking-tight">
                            {g.nombre}
                          </span>
                          <span className="mt-1 block text-xs text-muted-foreground">
                            {[
                              (() => {
                                const lista = obligatoriasPorCuadro.get(
                                  g.cuadroId,
                                );
                                const faltan =
                                  lista?.filter((o) => o.estado === "falta")
                                    .length ?? 0;
                                return faltan > 0
                                  ? `${faltan} ${faltan === 1 ? "obligatoria falta" : "obligatorias faltan"}`
                                  : false;
                              })(),
                              g.registradas > 0 &&
                                `${g.registradas} en inventario`,
                              g.pendientes > 0 &&
                                `${g.pendientes} ${g.pendientes === 1 ? "pendiente" : "pendientes"}`,
                              g.rechazadas > 0 &&
                                `${g.rechazadas} ${g.rechazadas === 1 ? "rechazada" : "rechazadas"}`,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </span>
                      </button>
                    </h3>
                    <Button
                      variant="outline"
                      size="sm"
                      className="shrink-0"
                      onClick={() => abrirInventario(g.cuadroId)}
                      aria-label={`Agregar prenda de ${g.nombre}`}
                    >
                      <Plus className="h-4 w-4" />
                      Agregar
                    </Button>
                  </CardHeader>
                  {abierto !== false && (
                    <CardContent
                      id={`cuadro-${g.cuadroId}`}
                      className={`space-y-4 ${
                        abierto === null ? "hidden md:block" : ""
                      }`}
                    >
                      {(() => {
                        const esPendiente = (item: Item) =>
                          item.tipo === "anotacion"
                            ? item.propuesta.estadoRevision === "pendiente"
                            : item.baja?.estadoRevision === "pendiente";
                        const pendientes = g.items.filter(esPendiente);
                        const resto = g.items.filter(
                          (item) => !esPendiente(item),
                        );
                        const renderItem = (item: Item) =>
                          item.tipo === "inventario" ? (
                            <InventarioItem
                              key={`i-${item.prenda.id}`}
                              prenda={item.prenda}
                              baja={item.baja}
                              cancelando={
                                !!item.baja && eliminandoId === item.baja.id
                              }
                              onSolicitarBaja={() => setBajaPrenda(item.prenda)}
                              onCancelarBaja={() =>
                                item.baja && handleEliminar(item.baja.id)
                              }
                            />
                          ) : (
                            <AnotacionItem
                              key={`a-${item.propuesta.id}`}
                              propuesta={item.propuesta}
                              eliminando={eliminandoId === item.propuesta.id}
                              onEditar={() => abrirEdicion(item.propuesta)}
                              onEliminar={() =>
                                handleEliminar(item.propuesta.id)
                              }
                            />
                          );

                        const lista =
                          obligatoriasPorCuadro.get(g.cuadroId) ?? [];

                        return (
                          <>
                            {lista.length > 0 && (
                              <ObligatoriasCuadro
                                obligatorias={lista}
                                onBuscar={(o) =>
                                  abrirInventario(o.cuadroId, o.id)
                                }
                              />
                            )}
                            {pendientes.length > 0 && (
                              <section
                                className={
                                  lista.length > 0
                                    ? "space-y-2 border-t pt-4"
                                    : "space-y-2"
                                }
                              >
                                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                  Pendientes de revisión ({pendientes.length})
                                </h3>
                                {pendientes.map(renderItem)}
                              </section>
                            )}
                            {resto.length > 0 && (
                              <section
                                className={
                                  pendientes.length > 0 || lista.length > 0
                                    ? "space-y-2 border-t pt-4"
                                    : "space-y-2"
                                }
                              >
                                {resto.map(renderItem)}
                              </section>
                            )}
                          </>
                        );
                      })()}
                    </CardContent>
                  )}
                </Card>
              );
            })}
          </div>
        </div>
      )}

      <PropuestaFormDialog
        // Remontar al cambiar de anotación/cuadro para precargar sus datos
        key={editando?.id ?? `nueva-${cuadroInicial}`}
        propuesta={editando}
        cuadroIdInicial={cuadroInicial}
        open={isFormOpen}
        onOpenChange={setIsFormOpen}
        cuadros={cuadros}
        generoPorDefecto={genero}
        onSaved={() => router.refresh()}
        faltantes={faltantes}
      />

      <SolicitarBajaDialog
        key={bajaPrenda?.id ?? "sin-baja"}
        prenda={bajaPrenda}
        onOpenChange={(open) => !open && setBajaPrenda(null)}
        onSaved={() => router.refresh()}
      />

      <ElegirInventarioDialog
        key={`inventario-${cuadroInicial}-${obligatoriaInicial}`}
        open={isInventarioOpen}
        onOpenChange={setIsInventarioOpen}
        cuadros={cuadros}
        cuadroIdInicial={cuadroInicial}
        obligatoriaIdInicial={obligatoriaInicial}
        obligatorias={obligatorias}
        vinculos={vinculos}
        onSaved={() => router.refresh()}
        nombresTomados={[
          ...prendasAsignadas.map((p) => p.nombre),
          ...propuestas
            .filter(
              (p) => p.tipo === "alta" && p.estadoRevision === "pendiente",
            )
            .map((p) => p.nombre),
        ]}
        onAnotarNueva={(cuadroId) => {
          setIsInventarioOpen(false);
          abrirNueva(cuadroId);
        }}
      />
    </div>
  );
}

/** Lista de prendas obligatorias de un cuadro con su estado */
function ObligatoriasCuadro({
  obligatorias,
  onBuscar,
}: {
  obligatorias: ObligatoriaPortal[];
  onBuscar: (o: ObligatoriaPortal) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const cubiertas = obligatorias.filter((o) => o.estado === "tiene").length;
  const faltan = obligatorias.filter((o) => o.estado === "falta").length;
  const total = obligatorias.length;
  const completo = cubiertas === total;
  const listaId = `obligatorias-${obligatorias[0]?.cuadroId ?? ""}`;

  return (
    <section className="space-y-2">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        aria-controls={listaId}
        className="-mx-1 flex w-[calc(100%+0.5rem)] items-center justify-between gap-3 rounded-md px-1 py-1 text-left hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
              abierto ? "" : "-rotate-90"
            }`}
          />
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Obligatorias
          </span>
          {faltan > 0 && (
            <span className="truncate text-xs font-medium text-amber-700">
              · {faltan} {faltan === 1 ? "falta" : "faltan"}
            </span>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <span className="text-xs tabular-nums text-muted-foreground">
            {cubiertas}/{total}
          </span>
          <div
            className="h-1.5 w-20 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={cubiertas}
            aria-label="Prendas obligatorias que tienes"
          >
            <div
              className={`h-full ${completo ? "bg-emerald-600" : "bg-primary"}`}
              style={{ width: `${(cubiertas / total) * 100}%` }}
            />
          </div>
        </span>
      </button>
      {abierto && (
        <ul id={listaId} className="divide-y rounded-lg border">
          {obligatorias.map((o) => (
            <li key={o.id} className="flex items-center gap-3 px-3 py-2">
              {o.estado === "tiene" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              ) : o.estado === "revision" ? (
                <Clock className="h-4 w-4 shrink-0 text-muted-foreground" />
              ) : (
                <Circle className="h-4 w-4 shrink-0 text-amber-600" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{o.nombrePrenda}</p>
                <p
                  className={`text-xs ${
                    o.estado === "falta"
                      ? "text-amber-700"
                      : "text-muted-foreground"
                  }`}
                >
                  {o.estado === "falta" ? "Falta · " : ""}
                  {o.categoria}
                  {o.estado === "tiene" && o.detalle && (
                    <>
                      {" · "}
                      <span className="font-mono">{o.detalle}</span>
                    </>
                  )}
                </p>
              </div>
              {o.estado === "revision" ? (
                <Badge variant="secondary" className="shrink-0">
                  En revisión
                </Badge>
              ) : o.estado === "falta" ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onClick={() => onBuscar(o)}
                  aria-label={`Buscar ${o.nombrePrenda} en el inventario`}
                >
                  <Search className="h-3.5 w-3.5" />
                  Buscar
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function InventarioItem({
  prenda,
  baja,
  cancelando,
  onSolicitarBaja,
  onCancelarBaja,
}: {
  prenda: PrendaAsignadaResumen;
  baja?: Propuesta;
  cancelando: boolean;
  onSolicitarBaja: () => void;
  onCancelarBaja: () => void;
}) {
  const bajaPendiente = baja?.estadoRevision === "pendiente";
  const bajaRechazada = baja?.estadoRevision === "rechazada";

  return (
    <div
      className={`flex items-start justify-between gap-3 rounded-lg border px-3 py-2 ${
        bajaPendiente ? "border-dashed bg-muted/40" : ""
      }`}
    >
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{prenda.nombre}</p>
        <p className="text-xs text-muted-foreground">
          {prenda.categoria}
          {prenda.talla && ` · Talla ${prenda.talla}`}
          {" · "}
          <span className="font-mono">{prenda.codigo}</span>
        </p>
        {bajaPendiente && baja?.motivoBaja && (
          <p className="mt-1 text-xs text-muted-foreground">
            Pediste la baja: {MOTIVOS_BAJA[baja.motivoBaja].toLowerCase()}
          </p>
        )}
        {bajaRechazada && (
          <p className="mt-1 text-xs text-destructive">
            Baja rechazada
            {baja?.motivoRechazo ? `: ${baja.motivoRechazo}` : ""}
          </p>
        )}
        {!bajaPendiente && (
          <button
            type="button"
            onClick={onSolicitarBaja}
            className="mt-1.5 inline-flex items-center gap-1 rounded text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <PackageMinus className="h-3.5 w-3.5" />
            Ya no la tengo
          </button>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {bajaPendiente ? (
          <>
            <Badge variant="secondary">Baja pendiente</Badge>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9"
              onClick={onCancelarBaja}
              disabled={cancelando}
              aria-label={`Cancelar la baja de ${prenda.nombre}`}
              title="Cancelar solicitud"
            >
              <Undo2 className="h-4 w-4" />
            </Button>
          </>
        ) : (
          <Badge variant="outline">En inventario</Badge>
        )}
      </div>
    </div>
  );
}

function AnotacionItem({
  propuesta: p,
  eliminando,
  onEditar,
  onEliminar,
}: {
  propuesta: Propuesta;
  eliminando: boolean;
  onEditar: () => void;
  onEliminar: () => void;
}) {
  const rechazada = p.estadoRevision === "rechazada";
  const delInventario = p.prendaExistenteId !== null;

  return (
    <div
      className={`flex items-start justify-between gap-3 rounded-lg border px-3 py-2 ${
        rechazada ? "border-destructive/40 bg-destructive/5" : "border-dashed"
      }`}
    >
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{p.nombre}</p>
        <p className="text-xs text-muted-foreground">
          {p.categoria}
          {p.tallaONumero && ` · Talla ${p.tallaONumero}`}
          {" · "}
          {delInventario ? (
            <>
              Del inventario
              {p.prendaExistente && (
                <>
                  {" "}
                  <span className="font-mono">{p.prendaExistente.codigo}</span>
                </>
              )}
            </>
          ) : p.propietario === "Personal" ? (
            "Mía"
          ) : (
            "Del ballet"
          )}
        </p>
        {rechazada && p.motivoRechazo && (
          <p className="mt-1 text-xs text-destructive">{p.motivoRechazo}</p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {rechazada ? (
          <Badge variant="destructive">Rechazada</Badge>
        ) : (
          <Badge variant="secondary">Pendiente</Badge>
        )}
        {/* Las elegidas del inventario no se editan: sus datos son los de la prenda */}
        {!delInventario && (
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9"
            onClick={onEditar}
            aria-label={`Editar ${p.nombre}`}
            title={rechazada ? "Corregir y reenviar" : "Editar"}
          >
            <Pencil className="h-4 w-4" />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9"
          onClick={onEliminar}
          disabled={eliminando}
          aria-label={`Eliminar ${p.nombre}`}
          title="Eliminar"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
