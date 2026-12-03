"use server";

// Server actions para administrar el acceso de un bailarín al portal.
// Usan la service role (crear/editar usuarios de Auth), por eso cada una
// verifica primero que quien llama es admin.

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/shared/lib/supabase/admin";
import { requireAdmin } from "@/shared/lib/auth/server";
import {
  accesoBailarinSchema,
  passwordSchema,
} from "@/shared/lib/validations/propuesta.schema";
import type { Result } from "@/shared/types";

const ERROR_DB = {
  success: false as const,
  error:
    "No se pudo conectar con la base de datos (revisa SUPABASE_SERVICE_ROLE_KEY)",
};

const NO_AUTORIZADO = {
  success: false as const,
  error: "Solo un admin puede administrar accesos",
};

async function obtenerUserId(
  db: ReturnType<typeof createAdminClient>,
  bailarinId: string,
): Promise<
  { ok: true; found: boolean; userId: string | null } | { ok: false }
> {
  const { data, error } = await db
    .from("bailarines")
    .select("id, user_id")
    .eq("id", bailarinId)
    .maybeSingle();
  if (error) {
    // p.ej. SUPABASE_SERVICE_ROLE_KEY inválida: no confundirlo con "no encontrado"
    console.error("[acceso] Error consultando bailarín:", error.message);
    return { ok: false };
  }
  return { ok: true, found: !!data, userId: data?.user_id ?? null };
}

export async function crearAccesoBailarinAction(
  bailarinId: string,
  input: unknown,
): Promise<Result<void, string>> {
  if (!(await requireAdmin())) return NO_AUTORIZADO;

  const parsed = accesoBailarinSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Datos inválidos",
    };
  }

  const db = createAdminClient();
  const consulta = await obtenerUserId(db, bailarinId);
  if (!consulta.ok) return ERROR_DB;
  const { found, userId } = consulta;
  if (!found) return { success: false, error: "Bailarín no encontrado" };
  if (userId) return { success: false, error: "El bailarín ya tiene acceso" };

  const { data: created, error: createError } =
    await db.auth.admin.createUser({
      email: parsed.data.email,
      password: parsed.data.password,
      email_confirm: true,
      app_metadata: { role: "bailarin" },
    });

  if (createError || !created.user) {
    const yaExiste =
      createError?.code === "email_exists" || createError?.status === 422;
    return {
      success: false,
      error: yaExiste
        ? "Ese correo ya tiene una cuenta"
        : "No se pudo crear la cuenta",
    };
  }

  const { data: linked, error: linkError } = await db
    .from("bailarines")
    .update({ user_id: created.user.id })
    .eq("id", bailarinId)
    .is("user_id", null)
    .select("id");

  if (linkError || !linked?.length) {
    await db.auth.admin.deleteUser(created.user.id);
    return { success: false, error: "No se pudo vincular la cuenta" };
  }

  revalidatePath(`/bailarines/${bailarinId}`);
  return { success: true, data: undefined };
}

export async function cambiarPasswordBailarinAction(
  bailarinId: string,
  password: string,
): Promise<Result<void, string>> {
  if (!(await requireAdmin())) return NO_AUTORIZADO;

  const parsed = passwordSchema.safeParse(password);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "" };
  }

  const db = createAdminClient();
  const consulta = await obtenerUserId(db, bailarinId);
  if (!consulta.ok) return ERROR_DB;
  const { userId } = consulta;
  if (!userId) return { success: false, error: "El bailarín no tiene acceso" };

  const { error } = await db.auth.admin.updateUserById(userId, {
    password: parsed.data,
  });
  if (error) {
    return { success: false, error: "No se pudo cambiar la contraseña" };
  }

  return { success: true, data: undefined };
}

export async function quitarAccesoBailarinAction(
  bailarinId: string,
): Promise<Result<void, string>> {
  if (!(await requireAdmin())) return NO_AUTORIZADO;

  const db = createAdminClient();
  const consulta = await obtenerUserId(db, bailarinId);
  if (!consulta.ok) return ERROR_DB;
  const { userId } = consulta;
  if (!userId) return { success: true, data: undefined };

  // Borrar el usuario de Auth; bailarines.user_id queda en NULL (ON DELETE SET NULL)
  const { error } = await db.auth.admin.deleteUser(userId);
  if (error) {
    return { success: false, error: "No se pudo quitar el acceso" };
  }

  revalidatePath(`/bailarines/${bailarinId}`);
  return { success: true, data: undefined };
}
