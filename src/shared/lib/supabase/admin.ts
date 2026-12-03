import { createClient } from "@supabase/supabase-js";

/**
 * Cliente con service role: ignora RLS y permite administrar usuarios.
 * SOLO para server actions / server components, y siempre después de
 * verificar que quien llama es admin. Nunca importarlo desde el cliente.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Falta SUPABASE_SERVICE_ROLE_KEY en las variables de entorno",
    );
  }

  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
