// Consultas de servidor (no server actions): solo importar desde server components.

import { createAdminClient } from "@/shared/lib/supabase/admin";
import { getCurrentUser } from "@/shared/lib/auth/server";

export interface AccesoBailarin {
  email: string;
}

/**
 * Email de la cuenta del portal vinculada al bailarín, o null si no tiene.
 * Solo para staff; un bailarín nunca puede consultar otras cuentas.
 */
export async function obtenerAccesoBailarin(
  bailarinId: string,
): Promise<AccesoBailarin | null> {
  const current = await getCurrentUser();
  if (!current || current.role === "bailarin") return null;
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return null;

  const db = createAdminClient();
  const { data: bailarin } = await db
    .from("bailarines")
    .select("user_id")
    .eq("id", bailarinId)
    .maybeSingle();

  if (!bailarin?.user_id) return null;

  const { data } = await db.auth.admin.getUserById(bailarin.user_id);
  return data.user?.email ? { email: data.user.email } : null;
}
