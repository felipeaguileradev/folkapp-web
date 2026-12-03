import type { User } from "@supabase/supabase-js";
import type { Role } from "@/shared/types";

/**
 * Rol del usuario según app_metadata (solo modificable con service role).
 * Igual que get_user_role() en la DB: sin rol explícito se asume "encargado".
 */
export function getRoleFromUser(user: Pick<User, "app_metadata">): Role {
  const role = user.app_metadata?.role;
  if (role === "admin" || role === "bailarin" || role === "encargado") {
    return role;
  }
  return "encargado";
}

/** Ruta de inicio según el rol */
export function homePathForRole(role: Role): string {
  return role === "bailarin" ? BAILARIN_HOME : "/dashboard";
}

export const BAILARIN_HOME = "/mis-prendas";
