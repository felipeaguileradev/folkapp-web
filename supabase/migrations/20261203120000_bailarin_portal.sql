-- Migración: Portal de bailarines
-- Fecha: 2026-12-03
-- Descripción:
--   1. Vincula cuentas de Supabase Auth con bailarines (bailarines.user_id).
--   2. Nuevo rol 'bailarin' (app_metadata.role). Los usuarios sin rol siguen
--      siendo 'encargado', así que los usuarios existentes no cambian.
--   3. Las políticas que antes permitían a "cualquier autenticado" ahora
--      exigen ser staff (admin o encargado). Un bailarín solo ve su ficha,
--      sus prendas asignadas, los cuadros y sus propias propuestas.
--   4. Las funciones RPC (SECURITY DEFINER) rechazan a no-staff.
--   5. Tabla prendas_propuestas: prendas que anota el bailarín, pendientes
--      de revisión por un admin.

-- ============================================================
-- 1. Vínculo cuenta ↔ bailarín
-- ============================================================
ALTER TABLE public.bailarines
  ADD COLUMN IF NOT EXISTS user_id uuid UNIQUE
  REFERENCES auth.users(id) ON DELETE SET NULL;

-- ============================================================
-- 2. Helpers
-- ============================================================
CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean AS $$
  SELECT public.get_user_role() IN ('admin', 'encargado');
$$ LANGUAGE sql STABLE SET search_path = '';

-- SECURITY DEFINER para no depender de las políticas de bailarines (evita recursión)
CREATE OR REPLACE FUNCTION public.current_bailarin_id()
RETURNS uuid AS $$
  SELECT id FROM public.bailarines WHERE user_id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '';

REVOKE EXECUTE ON FUNCTION public.is_staff() FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.current_bailarin_id() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_bailarin_id() TO authenticated;

-- ============================================================
-- 3. Políticas: de "cualquier autenticado" a "staff"
-- (en la DB remota algunos nombres no llevan tilde: se borran ambas variantes)
-- (cuadros se mantiene legible para todo autenticado: el formulario
--  del bailarín necesita la lista de cuadros)
-- ============================================================

-- bailarines: staff ve todo, el bailarín solo su propia ficha
DROP POLICY IF EXISTS "Lectura bailarines" ON public.bailarines;
CREATE POLICY "Lectura bailarines" ON public.bailarines
  FOR SELECT USING (public.is_staff() OR user_id = auth.uid());

-- prendas: staff ve todo, el bailarín solo las que tiene asignadas
DROP POLICY IF EXISTS "Lectura prendas" ON public.prendas;
CREATE POLICY "Lectura prendas" ON public.prendas
  FOR SELECT USING (
    public.is_staff()
    OR (bailarin_actual IS NOT NULL AND bailarin_actual = public.current_bailarin_id())
  );

-- movimientos
DROP POLICY IF EXISTS "Lectura movimientos" ON public.movimientos;
CREATE POLICY "Lectura movimientos" ON public.movimientos
  FOR SELECT USING (public.is_staff());
DROP POLICY IF EXISTS "Inserción movimientos" ON public.movimientos;
DROP POLICY IF EXISTS "Insercion movimientos" ON public.movimientos;
CREATE POLICY "Inserción movimientos" ON public.movimientos
  FOR INSERT WITH CHECK (public.is_staff());
DROP POLICY IF EXISTS "Actualización movimientos" ON public.movimientos;
DROP POLICY IF EXISTS "Actualizacion movimientos" ON public.movimientos;
CREATE POLICY "Actualización movimientos" ON public.movimientos
  FOR UPDATE USING (public.is_staff());

-- plantilla_vestuario
DROP POLICY IF EXISTS "Lectura plantilla_vestuario" ON public.plantilla_vestuario;
CREATE POLICY "Lectura plantilla_vestuario" ON public.plantilla_vestuario
  FOR SELECT USING (public.is_staff());

-- historial
DROP POLICY IF EXISTS "Lectura historial" ON public.historial;
CREATE POLICY "Lectura historial" ON public.historial
  FOR SELECT USING (public.is_staff());
DROP POLICY IF EXISTS "Inserción historial" ON public.historial;
DROP POLICY IF EXISTS "Insercion historial" ON public.historial;
CREATE POLICY "Inserción historial" ON public.historial
  FOR INSERT WITH CHECK (public.is_staff());

-- alertas
DROP POLICY IF EXISTS "Lectura alertas" ON public.alertas;
CREATE POLICY "Lectura alertas" ON public.alertas
  FOR SELECT USING (public.is_staff());

-- funciones
DROP POLICY IF EXISTS "Lectura funciones" ON public.funciones;
CREATE POLICY "Lectura funciones" ON public.funciones
  FOR SELECT USING (public.is_staff());

-- checklist_items
DROP POLICY IF EXISTS "Lectura checklist_items" ON public.checklist_items;
CREATE POLICY "Lectura checklist_items" ON public.checklist_items
  FOR SELECT USING (public.is_staff());
DROP POLICY IF EXISTS "Inserción checklist_items" ON public.checklist_items;
DROP POLICY IF EXISTS "Insercion checklist_items" ON public.checklist_items;
CREATE POLICY "Inserción checklist_items" ON public.checklist_items
  FOR INSERT WITH CHECK (public.is_staff());
DROP POLICY IF EXISTS "Actualización checklist_items" ON public.checklist_items;
DROP POLICY IF EXISTS "Actualizacion checklist_items" ON public.checklist_items;
CREATE POLICY "Actualización checklist_items" ON public.checklist_items
  FOR UPDATE USING (public.is_staff());

-- ============================================================
-- 4. RPC: las funciones SECURITY DEFINER ignoran RLS, así que se
--    envuelven con un chequeo de staff. La implementación original se
--    renombra a *_impl y deja de ser invocable por clientes.
-- ============================================================
ALTER FUNCTION public.asignar_prenda(uuid, uuid, text, uuid, text, date)
  RENAME TO asignar_prenda_impl;
ALTER FUNCTION public.devolver_prenda(uuid, uuid)
  RENAME TO devolver_prenda_impl;
ALTER FUNCTION public.traspasar_prenda(uuid, uuid, uuid, uuid, text)
  RENAME TO traspasar_prenda_impl;

REVOKE EXECUTE ON FUNCTION public.asignar_prenda_impl(uuid, uuid, text, uuid, text, date) FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.devolver_prenda_impl(uuid, uuid) FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.traspasar_prenda_impl(uuid, uuid, uuid, uuid, text) FROM anon, authenticated, public;

CREATE FUNCTION public.asignar_prenda(
  p_prenda_id uuid,
  p_bailarin_id uuid,
  p_tipo text,
  p_registrado_por uuid,
  p_observacion text DEFAULT NULL,
  p_fecha_devolucion_esperada date DEFAULT NULL
)
RETURNS uuid AS $$
BEGIN
  IF NOT public.is_staff() THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;
  RETURN public.asignar_prenda_impl(
    p_prenda_id, p_bailarin_id, p_tipo, p_registrado_por,
    p_observacion, p_fecha_devolucion_esperada
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

CREATE FUNCTION public.devolver_prenda(
  p_movimiento_id uuid,
  p_registrado_por uuid
)
RETURNS void AS $$
BEGIN
  IF NOT public.is_staff() THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;
  PERFORM public.devolver_prenda_impl(p_movimiento_id, p_registrado_por);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

CREATE FUNCTION public.traspasar_prenda(
  p_prenda_id uuid,
  p_bailarin_origen_id uuid,
  p_bailarin_destino_id uuid,
  p_registrado_por uuid,
  p_observacion text DEFAULT NULL
)
RETURNS uuid AS $$
BEGIN
  IF NOT public.is_staff() THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;
  RETURN public.traspasar_prenda_impl(
    p_prenda_id, p_bailarin_origen_id, p_bailarin_destino_id,
    p_registrado_por, p_observacion
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

REVOKE EXECUTE ON FUNCTION public.asignar_prenda(uuid, uuid, text, uuid, text, date) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.devolver_prenda(uuid, uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.traspasar_prenda(uuid, uuid, uuid, uuid, text) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.asignar_prenda(uuid, uuid, text, uuid, text, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.devolver_prenda(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.traspasar_prenda(uuid, uuid, uuid, uuid, text) TO authenticated;

-- ============================================================
-- 5. Tabla prendas_propuestas
-- ============================================================
CREATE TABLE IF NOT EXISTS public.prendas_propuestas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bailarin_id uuid NOT NULL REFERENCES public.bailarines(id) ON DELETE CASCADE,
  nombre text NOT NULL CHECK (char_length(nombre) BETWEEN 1 AND 100),
  cuadro_id uuid NOT NULL REFERENCES public.cuadros(id) ON DELETE RESTRICT,
  genero text NOT NULL CHECK (genero IN ('Masculino', 'Femenino', 'Unisex')),
  categoria text NOT NULL CHECK (categoria IN ('Tocado', 'Ropa superior', 'Ropa inferior', 'Calzado', 'Accesorio', 'Joyería')),
  propietario text NOT NULL DEFAULT 'Personal' CHECK (propietario IN ('Ballet', 'Personal')),
  color text CHECK (color IS NULL OR char_length(color) <= 50),
  talla_o_numero text CHECK (talla_o_numero IS NULL OR char_length(talla_o_numero) <= 20),
  comentarios text CHECK (comentarios IS NULL OR char_length(comentarios) <= 500),
  estado_revision text NOT NULL DEFAULT 'pendiente' CHECK (estado_revision IN ('pendiente', 'aprobada', 'rechazada')),
  motivo_rechazo text,
  prenda_id uuid REFERENCES public.prendas(id) ON DELETE SET NULL,
  revisado_por uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  revisado_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_prendas_propuestas_bailarin ON public.prendas_propuestas(bailarin_id);
CREATE INDEX IF NOT EXISTS idx_prendas_propuestas_estado ON public.prendas_propuestas(estado_revision);

CREATE TRIGGER set_updated_at_prendas_propuestas
  BEFORE UPDATE ON public.prendas_propuestas
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.prendas_propuestas ENABLE ROW LEVEL SECURITY;

-- Lectura: staff ve todo, el bailarín solo las suyas
CREATE POLICY "Lectura prendas_propuestas" ON public.prendas_propuestas
  FOR SELECT USING (
    public.is_staff() OR bailarin_id = public.current_bailarin_id()
  );

-- Inserción: solo el bailarín, para sí mismo, y siempre como pendiente
CREATE POLICY "Inserción prendas_propuestas" ON public.prendas_propuestas
  FOR INSERT WITH CHECK (
    public.get_user_role() = 'bailarin'
    AND bailarin_id = public.current_bailarin_id()
    AND estado_revision = 'pendiente'
    AND prenda_id IS NULL
    AND revisado_por IS NULL
    AND revisado_at IS NULL
    AND motivo_rechazo IS NULL
  );

-- Actualización (aprobar/rechazar): solo admin
CREATE POLICY "Actualización prendas_propuestas" ON public.prendas_propuestas
  FOR UPDATE USING (public.get_user_role() = 'admin');

-- Eliminación: el bailarín sus pendientes, o admin
CREATE POLICY "Eliminación prendas_propuestas" ON public.prendas_propuestas
  FOR DELETE USING (
    public.get_user_role() = 'admin'
    OR (bailarin_id = public.current_bailarin_id() AND estado_revision = 'pendiente')
  );

-- ============================================================
-- 6. Verificación: las políticas se combinan con OR, así que si queda
--    alguna política "cualquier autenticado" (p.ej. creada a mano con otro
--    nombre) el bailarín vería todo. Abortar la migración si existe.
-- ============================================================
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename <> 'cuadros'
      AND (
        coalesce(qual, '') ILIKE '%auth.uid() IS NOT NULL%'
        OR coalesce(with_check, '') ILIKE '%auth.uid() IS NOT NULL%'
      )
  LOOP
    RAISE EXCEPTION 'Queda una política permisiva: %.% — revísala antes de continuar', r.tablename, r.policyname;
  END LOOP;
END $$;
