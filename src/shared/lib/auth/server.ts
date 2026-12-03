import type { User } from "@supabase/supabase-js";
import { createClient } from "@/shared/lib/supabase/server";
import type { Role } from "@/shared/types";
import { getRoleFromUser } from "./roles";

export interface CurrentUser {
  user: User;
  role: Role;
}

/**
 * Usuario autenticado actual (validado contra Supabase Auth) y su rol.
 * Retorna null si no hay sesión.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;
  return { user, role: getRoleFromUser(user) };
}

/** Retorna el usuario si es admin, o null en caso contrario. */
export async function requireAdmin(): Promise<CurrentUser | null> {
  const current = await getCurrentUser();
  return current?.role === "admin" ? current : null;
}
