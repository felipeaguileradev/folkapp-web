"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, KeyRound, RefreshCw, UserPlus, UserX } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog";
import { toast } from "@/shared/hooks/useToast";
import { useUserRole } from "@/modules/auth/presentation/hooks";
import {
  cambiarPasswordBailarinAction,
  crearAccesoBailarinAction,
  quitarAccesoBailarinAction,
} from "../../infrastructure/actions/acceso.actions";

interface AccesoPortalCardProps {
  bailarinId: string;
  email: string | null;
}

type Modo = "crear" | "password" | null;

/** Contraseña legible (sin caracteres ambiguos como 0/O, 1/l) */
function generarPassword(length = 10): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const values = crypto.getRandomValues(new Uint32Array(length));
  return Array.from(values, (v) => alphabet[v % alphabet.length]).join("");
}

export function AccesoPortalCard({ bailarinId, email }: AccesoPortalCardProps) {
  const router = useRouter();
  const { isAdmin } = useUserRole();
  const [modo, setModo] = useState<Modo>(null);
  const [confirmarQuitar, setConfirmarQuitar] = useState(false);
  const [emailInput, setEmailInput] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Credenciales recién creadas, para copiarlas y enviarlas al bailarín
  const [credenciales, setCredenciales] = useState<{
    email: string;
    password: string;
  } | null>(null);

  const abrir = (nuevoModo: Exclude<Modo, null>) => {
    setEmailInput("");
    setPassword(generarPassword());
    setError(null);
    setCredenciales(null);
    setModo(nuevoModo);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const result =
      modo === "crear"
        ? await crearAccesoBailarinAction(bailarinId, {
            email: emailInput,
            password,
          })
        : await cambiarPasswordBailarinAction(bailarinId, password);

    setIsSubmitting(false);

    if (!result.success) {
      setError(result.error);
      return;
    }

    setCredenciales({
      email: modo === "crear" ? emailInput.trim().toLowerCase() : email ?? "",
      password,
    });
    router.refresh();
  };

  const handleQuitar = async () => {
    const result = await quitarAccesoBailarinAction(bailarinId);
    if (result.success) {
      toast({ title: "Acceso eliminado" });
      router.refresh();
    } else {
      toast({
        variant: "destructive",
        title: "Error",
        description: result.error,
      });
    }
  };

  const mensajeParaEnviar = credenciales
    ? `Ingresa a ${window.location.origin}/login\nCorreo: ${credenciales.email}\nContraseña: ${credenciales.password}`
    : "";

  const copiar = async () => {
    await navigator.clipboard.writeText(mensajeParaEnviar);
    toast({ title: "Copiado al portapapeles" });
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <KeyRound className="h-4 w-4" />
            Acceso al portal
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {email ? (
            <p className="text-sm">
              Puede ingresar con{" "}
              <span className="font-medium break-all">{email}</span>
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Sin acceso. Crea una cuenta para que anote sus prendas.
            </p>
          )}

          {isAdmin && (
            <div className="flex flex-wrap gap-2">
              {email ? (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => abrir("password")}
                  >
                    <RefreshCw className="h-4 w-4 mr-1" />
                    Nueva contraseña
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => setConfirmarQuitar(true)}
                  >
                    <UserX className="h-4 w-4 mr-1" />
                    Quitar acceso
                  </Button>
                </>
              ) : (
                <Button size="sm" onClick={() => abrir("crear")}>
                  <UserPlus className="h-4 w-4 mr-1" />
                  Crear acceso
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={modo !== null} onOpenChange={(o) => !o && setModo(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {credenciales
                ? "Acceso listo"
                : modo === "crear"
                  ? "Crear acceso al portal"
                  : "Nueva contraseña"}
            </DialogTitle>
            <DialogDescription>
              {credenciales
                ? "Envía estos datos al bailarín. La contraseña no se volverá a mostrar."
                : "El bailarín ingresará en la misma pantalla de login y solo podrá anotar sus prendas."}
            </DialogDescription>
          </DialogHeader>

          {credenciales ? (
            <div className="space-y-4">
              <pre className="rounded-md bg-muted p-3 text-sm whitespace-pre-wrap break-all">
                {mensajeParaEnviar}
              </pre>
              <DialogFooter>
                <Button variant="outline" onClick={() => setModo(null)}>
                  Cerrar
                </Button>
                <Button onClick={copiar}>
                  <Copy className="h-4 w-4 mr-1" />
                  Copiar
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                  {error}
                </div>
              )}
              {modo === "crear" && (
                <div className="space-y-2">
                  <Label htmlFor="acceso-email">Correo del bailarín</Label>
                  <Input
                    id="acceso-email"
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="correo@ejemplo.com"
                    required
                    autoComplete="off"
                  />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="acceso-password">Contraseña</Label>
                <div className="flex gap-2">
                  <Input
                    id="acceso-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={8}
                    required
                    autoComplete="off"
                    className="font-mono"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => setPassword(generarPassword())}
                    title="Generar otra"
                    aria-label="Generar otra contraseña"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setModo(null)}
                >
                  Cancelar
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Guardando..." : "Guardar"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmarQuitar} onOpenChange={setConfirmarQuitar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Quitar acceso al portal?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará la cuenta {email}. Las prendas que ya anotó se
              mantienen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleQuitar}>
              Quitar acceso
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
