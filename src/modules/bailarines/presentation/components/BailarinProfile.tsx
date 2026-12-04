"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowLeftRight,
  Edit,
  Eye,
  UserCheck,
  UserX,
  UserMinus,
  Calendar,
  CheckCircle2,
  Circle,
  Link2,
  Plus,
  Ruler,
  Shirt,
  Unlink,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Separator } from "@/shared/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/components/ui/tooltip";
import { toast } from "@/shared/hooks/useToast";
import type { Bailarin } from "../../domain";
import type { Prenda } from "@/modules/inventario/domain/entities";
import { cuadrosDePrenda } from "@/modules/inventario/domain/rules";
import type { PlantillaItem } from "@/modules/cuadros/domain";
import type { SeccionVestuario } from "@/modules/cuadros/domain/rules";
import {
  vincularPrendaPlantillaAction,
  desvincularPrendaPlantillaAction,
} from "@/modules/cuadros/infrastructure/actions";
import { toggleActivoAction } from "../../infrastructure/actions";
import { BailarinFormDialog } from "./BailarinFormDialog";
import { TallasSection } from "./TallasSection";
import { AsignarPrendaBailarinDialog } from "./AsignarPrendaBailarinDialog";
import { AccesoPortalCard } from "./AccesoPortalCard";
import { CubrirRequeridoDialog } from "./CubrirRequeridoDialog";
import { TraspasoDialog } from "@/modules/movimientos/presentation/components";
import { desasignarPrendaAction } from "@/modules/movimientos/infrastructure/actions";

interface BailarinProfileProps {
  bailarin: Bailarin;
  cuadrosMap: Record<string, string>;
  prendasAsignadas?: Prenda[];
  /** Prendas obligatorias por cuadro y prendas del bailarín */
  vestuario: SeccionVestuario<PlantillaItem, Prenda>[];
  accesoEmail?: string | null;
}

export function BailarinProfile({
  bailarin,
  cuadrosMap,
  prendasAsignadas,
  vestuario,
  accesoEmail = null,
}: BailarinProfileProps) {
  const router = useRouter();
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isToggling, setIsToggling] = useState(false);
  const [traspasoPrendaId, setTraspasoPrendaId] = useState<string | null>(null);
  const [isAsignarOpen, setIsAsignarOpen] = useState(false);
  const [desasignandoId, setDesasignandoId] = useState<string | null>(null);
  const [detallePrenda, setDetallePrenda] = useState<Prenda | null>(null);
  const [cubriendo, setCubriendo] = useState<PlantillaItem | null>(null);
  const [vinculandoId, setVinculandoId] = useState<string | null>(null);

  const faltantesTotal = vestuario.reduce(
    (total, s) => total + (s.total - s.cubiertos),
    0,
  );

  /** Prendas del bailarín que podrían cubrir el ítem: misma categoría y
   *  que no cubren ya otra obligatoria de ese cuadro */
  const prendasPropiasPara = (item: PlantillaItem | null): Prenda[] => {
    if (!item) return [];
    const seccion = vestuario.find((s) => s.cuadroId === item.cuadroId);
    const cubriendoOtra = new Set(
      (seccion?.requeridos ?? []).flatMap((r) =>
        r.prenda ? [r.prenda.id] : [],
      ),
    );
    return (prendasAsignadas ?? []).filter(
      (p) => p.categoria === item.categoria && !cubriendoOtra.has(p.id),
    );
  };

  const handleVinculo = async (
    prendaId: string,
    item: PlantillaItem,
    vincular: boolean,
  ) => {
    setVinculandoId(prendaId);
    const action = vincular
      ? vincularPrendaPlantillaAction
      : desvincularPrendaPlantillaAction;
    const result = await action({ prendaId, plantillaItemId: item.id });
    if (result.success) {
      router.refresh();
    } else {
      toast({
        variant: "destructive",
        title: "Error",
        description: result.error,
      });
    }
    setVinculandoId(null);
  };

  const handleDesasignar = async (prendaId: string) => {
    setDesasignandoId(prendaId);
    const result = await desasignarPrendaAction({
      prendaId,
      bailarinId: bailarin.id,
    });

    if (result.success) {
      router.refresh();
    } else {
      toast({
        variant: "destructive",
        title: "Error",
        description: result.error,
      });
    }
    setDesasignandoId(null);
  };

  const handleToggleActivo = async () => {
    setIsToggling(true);
    const result = await toggleActivoAction(bailarin.id, !bailarin.activo);

    if (result.success) {
      router.refresh();
    } else {
      toast({
        variant: "destructive",
        title: "Error",
        description: result.error,
      });
    }
    setIsToggling(false);
  };

  const handleEditSuccess = () => {
    setIsEditOpen(false);
    router.refresh();
  };

  const accionesFila = {
    onVer: setDetallePrenda,
    onTraspasar: setTraspasoPrendaId,
    onDesasignar: handleDesasignar,
    onVincular: (prendaId: string, item: PlantillaItem) =>
      handleVinculo(prendaId, item, true),
    onDesvincular: (prendaId: string, item: PlantillaItem) =>
      handleVinculo(prendaId, item, false),
    ocupadoId: desasignandoId ?? vinculandoId,
  };

  return (
    <>
      <div className="flex items-center gap-4 mb-6">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/bailarines">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver a bailarines
          </Link>
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Main info */}
        <Card className="md:col-span-2">
          <CardHeader className="flex flex-row items-start justify-between">
            <div>
              <CardTitle className="text-xl">
                {bailarin.nombreCompleto}
              </CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                {bailarin.genero} · {bailarin.activo ? "Activo" : "Inactivo"}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEditOpen(true)}
              >
                <Edit className="mr-2 h-4 w-4" />
                Editar
              </Button>
              <Button
                variant={bailarin.activo ? "destructive" : "default"}
                size="sm"
                onClick={handleToggleActivo}
                disabled={isToggling}
              >
                {bailarin.activo ? (
                  <>
                    <UserX className="mr-2 h-4 w-4" />
                    {isToggling ? "Desactivando..." : "Desactivar"}
                  </>
                ) : (
                  <>
                    <UserCheck className="mr-2 h-4 w-4" />
                    {isToggling ? "Activando..." : "Activar"}
                  </>
                )}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={bailarin.activo ? "default" : "secondary"}>
                {bailarin.activo ? "Activo" : "Inactivo"}
              </Badge>
              {bailarin.cuadrosActivos.map((cuadroId) => (
                <Badge key={cuadroId} variant="outline">
                  {(cuadrosMap ?? {})[cuadroId] ?? cuadroId}
                </Badge>
              ))}
            </div>

            <Separator />

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex items-start gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground mt-0.5" />
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    Fecha de ingreso
                  </p>
                  <p className="text-sm">
                    {bailarin.fechaIngreso.toLocaleDateString("es-CL")}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Ruler className="h-4 w-4 text-muted-foreground mt-0.5" />
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    Cuadros activos
                  </p>
                  <p className="text-sm">
                    {bailarin.cuadrosActivos.length}{" "}
                    {bailarin.cuadrosActivos.length === 1
                      ? "cuadro"
                      : "cuadros"}
                  </p>
                </div>
              </div>
            </div>

            {bailarin.notas && (
              <>
                <Separator />
                <div>
                  <p className="text-sm font-medium text-muted-foreground mb-1">
                    Notas
                  </p>
                  <p className="text-sm">{bailarin.notas}</p>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          {/* Tallas */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Tallas</CardTitle>
            </CardHeader>
            <CardContent>
              <TallasSection tallas={bailarin.tallas} />
            </CardContent>
          </Card>

          <AccesoPortalCard bailarinId={bailarin.id} email={accesoEmail} />
        </div>
      </div>

      {/* Vestuario: prendas obligatorias por cuadro y prendas asignadas */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <Shirt className="h-4 w-4" />
              Vestuario
            </CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              {(prendasAsignadas ?? []).length}{" "}
              {(prendasAsignadas ?? []).length === 1
                ? "prenda asignada"
                : "prendas asignadas"}
              {faltantesTotal > 0 &&
                ` · ${faltantesTotal} ${faltantesTotal === 1 ? "obligatoria" : "obligatorias"} por asignar`}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsAsignarOpen(true)}
          >
            <Plus className="h-4 w-4 mr-1" />
            Asignar prenda
          </Button>
        </CardHeader>
        <CardContent className="space-y-6">
          {vestuario.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              No baila ningún cuadro ni tiene prendas asignadas
            </p>
          ) : (
            vestuario.map((seccion) => (
              <section key={seccion.cuadroId} className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <h4 className="text-sm font-semibold">
                    {cuadrosMap[seccion.cuadroId] ?? "Sin cuadro"}
                    {!seccion.activo && (
                      <span className="font-normal text-xs text-muted-foreground">
                        {" "}
                        · no lo baila
                      </span>
                    )}
                  </h4>
                  {seccion.total > 0 && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {seccion.cubiertos}/{seccion.total}
                      </span>
                      <div className="h-1.5 w-24 rounded-full bg-muted overflow-hidden">
                        <div
                          className={
                            seccion.cubiertos === seccion.total
                              ? "h-full bg-emerald-600"
                              : "h-full bg-primary"
                          }
                          style={{
                            width: `${(seccion.cubiertos / seccion.total) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {seccion.activo && seccion.total === 0 && (
                  <p className="text-xs text-muted-foreground">
                    Este cuadro no tiene prendas obligatorias definidas.{" "}
                    <Link
                      href={`/cuadros/${seccion.cuadroId}`}
                      className="text-primary hover:underline"
                    >
                      Definirlas
                    </Link>
                  </p>
                )}

                {seccion.requeridos.length > 0 && (
                  <div className={GRID_PRENDAS}>
                    {seccion.requeridos.map((req) =>
                      req.prenda ? (
                        <FilaPrenda
                          key={req.item.id}
                          prenda={req.prenda}
                          requerido={req.item}
                          via={req.via}
                          {...accionesFila}
                        />
                      ) : (
                        <div
                          key={req.item.id}
                          className="flex items-center gap-3 rounded-lg border border-dashed px-3 py-2"
                        >
                          <Circle className="h-4 w-4 shrink-0 text-amber-600" />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium truncate">
                              {req.item.nombrePrenda}
                            </p>
                            <p className="text-xs text-amber-700">
                              Falta · {req.item.categoria}
                            </p>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCubriendo(req.item)}
                          >
                            Asignar
                          </Button>
                        </div>
                      ),
                    )}
                  </div>
                )}

                {seccion.otras.length > 0 && (
                  <div className="space-y-1.5">
                    {seccion.total > 0 && (
                      <p className="text-xs font-medium text-muted-foreground pt-2">
                        Otras prendas
                      </p>
                    )}
                    <div className={GRID_PRENDAS}>
                      {seccion.otras.map((prenda) => (
                        <FilaPrenda
                          key={prenda.id}
                          prenda={prenda}
                          {...accionesFila}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </section>
            ))
          )}
        </CardContent>
      </Card>

      {/* Cubrir prenda obligatoria */}
      <CubrirRequeridoDialog
        open={!!cubriendo}
        onOpenChange={(open) => {
          if (!open) setCubriendo(null);
        }}
        bailarinId={bailarin.id}
        genero={bailarin.genero}
        item={cubriendo}
        prendasPropias={prendasPropiasPara(cubriendo)}
        cuadrosMap={cuadrosMap}
      />

      {/* Edit Dialog */}
      <BailarinFormDialog
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
        onSuccess={handleEditSuccess}
        bailarin={bailarin}
        cuadrosDisponibles={Object.entries(cuadrosMap ?? {}).map(
          ([id, name]) => ({
            id,
            name,
          }),
        )}
      />

      {/* Traspaso Dialog */}
      {traspasoPrendaId && (
        <TraspasoDialog
          open={!!traspasoPrendaId}
          onOpenChange={(open) => {
            if (!open) setTraspasoPrendaId(null);
          }}
          prendaId={traspasoPrendaId}
          bailarinOrigenId={bailarin.id}
        />
      )}

      {/* Asignar Prenda Dialog */}
      <AsignarPrendaBailarinDialog
        open={isAsignarOpen}
        onOpenChange={setIsAsignarOpen}
        bailarinId={bailarin.id}
        genero={bailarin.genero}
        cuadrosMap={cuadrosMap}
        nombresAsignados={(prendasAsignadas ?? []).map((p) => p.nombre)}
      />

      {/* Detalle Prenda Dialog */}
      <Dialog
        open={!!detallePrenda}
        onOpenChange={(open) => {
          if (!open) setDetallePrenda(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{detallePrenda?.nombre}</DialogTitle>
          </DialogHeader>
          {detallePrenda && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    Código
                  </p>
                  <p className="font-mono">
                    {detallePrenda.codigoIdentificador}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    Categoría
                  </p>
                  <p>{detallePrenda.categoria}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    Estado
                  </p>
                  <Badge variant="secondary">{detallePrenda.estado}</Badge>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    Género
                  </p>
                  <p>{detallePrenda.genero}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    {detallePrenda.cuadrosAdicionales.length > 0
                      ? "Cuadros"
                      : "Cuadro"}
                  </p>
                  <p>
                    {cuadrosDePrenda(detallePrenda)
                      .map((id) => cuadrosMap[id] ?? "—")
                      .join(", ")}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    Propietario
                  </p>
                  <p>
                    {detallePrenda.propietario}
                    {detallePrenda.propietario === "Personal" &&
                      detallePrenda.propietarioNombre &&
                      ` — ${detallePrenda.propietarioNombre}`}
                  </p>
                </div>
                {detallePrenda.color && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Color
                    </p>
                    <p>{detallePrenda.color}</p>
                  </div>
                )}
                {detallePrenda.tallaONumero && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Talla / Número
                    </p>
                    <p>{detallePrenda.tallaONumero}</p>
                  </div>
                )}
                {detallePrenda.identificadorFisico && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Identificador físico
                    </p>
                    <p>{detallePrenda.identificadorFisico}</p>
                  </div>
                )}
                {detallePrenda.ubicacion && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Ubicación
                    </p>
                    <p>{detallePrenda.ubicacion}</p>
                  </div>
                )}
                <div>
                  <p className="text-xs font-medium text-muted-foreground">
                    Fecha de ingreso
                  </p>
                  <p>
                    {detallePrenda.fechaIngreso.toLocaleDateString("es-CL")}
                  </p>
                </div>
              </div>
              {detallePrenda.comentarios && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">
                    Comentarios
                  </p>
                  <p className="text-sm">{detallePrenda.comentarios}</p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

interface FilaPrendaProps {
  prenda: Prenda;
  /** Prenda obligatoria que cubre, si cubre alguna */
  requerido?: PlantillaItem;
  via?: "vinculo" | "nombre" | null;
  onVer: (prenda: Prenda) => void;
  onTraspasar: (prendaId: string) => void;
  onDesasignar: (prendaId: string) => void;
  onVincular: (prendaId: string, item: PlantillaItem) => void;
  onDesvincular: (prendaId: string, item: PlantillaItem) => void;
  ocupadoId: string | null;
}

function AccionIcono({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={onClick}
            disabled={disabled}
            aria-label={label}
          >
            {children}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

/**
 * Rejilla de prendas de un cuadro: tantas columnas como quepan con un ancho
 * mínimo de 18rem, hasta un máximo de 4 (gap-2 → 3 huecos de 0.5rem).
 */
const GRID_PRENDAS =
  "grid gap-2 grid-cols-[repeat(auto-fill,minmax(min(100%,max(18rem,calc((100%-1.5rem)/4))),1fr))]";

function FilaPrenda({
  prenda,
  requerido,
  via,
  onVer,
  onTraspasar,
  onDesasignar,
  onVincular,
  onDesvincular,
  ocupadoId,
}: FilaPrendaProps) {
  const ocupado = ocupadoId === prenda.id;
  const nombreDistinto =
    requerido &&
    requerido.nombrePrenda.trim().toLowerCase() !==
      prenda.nombre.trim().toLowerCase();

  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="flex items-center gap-3 rounded-lg border px-3 py-2 cursor-default">
            {requerido && (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium truncate">{prenda.nombre}</p>
              <p className="text-xs text-muted-foreground truncate">
                <span className="font-mono">{prenda.codigoIdentificador}</span>
                {nombreDistinto && ` · ${requerido.nombrePrenda}`}
                {via === "nombre" && " · coincide por nombre"}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <Badge variant="secondary" className="text-xs">
                {prenda.categoria}
              </Badge>
              {requerido && via === "nombre" && (
                <AccionIcono
                  label={`Confirmar como “${requerido.nombrePrenda}”`}
                  onClick={() => onVincular(prenda.id, requerido)}
                  disabled={ocupado}
                >
                  <Link2 className="h-4 w-4" />
                </AccionIcono>
              )}
              {requerido && via === "vinculo" && (
                <AccionIcono
                  label={`No es “${requerido.nombrePrenda}”: desvincular`}
                  onClick={() => onDesvincular(prenda.id, requerido)}
                  disabled={ocupado}
                >
                  <Unlink className="h-4 w-4" />
                </AccionIcono>
              )}
              <AccionIcono label="Ver" onClick={() => onVer(prenda)}>
                <Eye className="h-4 w-4" />
              </AccionIcono>
              <AccionIcono
                label="Traspasar"
                onClick={() => onTraspasar(prenda.id)}
              >
                <ArrowLeftRight className="h-4 w-4" />
              </AccionIcono>
              <AccionIcono
                label="Desasignar"
                onClick={() => onDesasignar(prenda.id)}
                disabled={ocupado}
              >
                <UserMinus className="h-4 w-4" />
              </AccionIcono>
            </div>
          </div>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-xs">
          <div className="space-y-1 text-xs">
            <p className="font-medium">{prenda.nombre}</p>
            {prenda.color && <p>Color: {prenda.color}</p>}
            {prenda.tallaONumero && <p>Talla: {prenda.tallaONumero}</p>}
            {prenda.identificadorFisico && (
              <p>ID físico: {prenda.identificadorFisico}</p>
            )}
            <p>Estado: {prenda.estado}</p>
            <p>Dueño: {prenda.propietario}</p>
            {prenda.ubicacion && <p>Ubicación: {prenda.ubicacion}</p>}
            {prenda.comentarios && <p>Notas: {prenda.comentarios}</p>}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
