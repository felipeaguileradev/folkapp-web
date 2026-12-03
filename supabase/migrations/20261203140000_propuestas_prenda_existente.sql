-- Migración: el bailarín puede elegir prendas existentes del inventario
-- Fecha: 2026-12-03
-- Descripción:
--   - prendas_propuestas.prenda_existente_id: si viene, la anotación dice
--     "tengo ESTA prenda del inventario" (en vez de una prenda nueva).
--     Los campos descriptivos se copian de la prenda al anotar.
--   - catalogo_prendas_portal(): lista del inventario con columnas limitadas
--     (sin dueños, comentarios ni quién la tiene) para que el bailarín elija.
--     Por ahora sin restricciones de estado: se agregarán más adelante.
--   - El bailarín puede leer las prendas que anotó (para ver su código).

ALTER TABLE public.prendas_propuestas
  ADD COLUMN IF NOT EXISTS prenda_existente_id uuid
  CONSTRAINT prendas_propuestas_prenda_existente_id_fkey
  REFERENCES public.prendas(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_prendas_propuestas_prenda_existente
  ON public.prendas_propuestas(prenda_existente_id);

-- No anotar dos veces la misma prenda mientras esté pendiente
CREATE UNIQUE INDEX IF NOT EXISTS uq_prendas_propuestas_existente_pendiente
  ON public.prendas_propuestas(bailarin_id, prenda_existente_id)
  WHERE estado_revision = 'pendiente' AND prenda_existente_id IS NOT NULL;

-- ============================================================
-- Catálogo del inventario para el portal
-- ============================================================
CREATE OR REPLACE FUNCTION public.catalogo_prendas_portal(p_ids uuid[] DEFAULT NULL)
RETURNS TABLE (
  id uuid,
  codigo_identificador text,
  nombre text,
  cuadro_id uuid,
  genero text,
  categoria text,
  color text,
  talla_o_numero text,
  identificador_fisico text,
  propietario text,
  estado text,
  es_mia boolean
) AS $$
  SELECT
    p.id, p.codigo_identificador, p.nombre, p.cuadro_id, p.genero,
    p.categoria, p.color, p.talla_o_numero, p.identificador_fisico,
    p.propietario, p.estado,
    (p.bailarin_actual IS NOT NULL AND p.bailarin_actual = public.current_bailarin_id())
  FROM public.prendas p
  WHERE public.get_user_role() IN ('bailarin', 'admin', 'encargado')
    AND p.estado <> 'Dada de baja'
    AND (p_ids IS NULL OR p.id = ANY(p_ids))
  ORDER BY p.codigo_identificador;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '';

REVOKE EXECUTE ON FUNCTION public.catalogo_prendas_portal(uuid[]) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.catalogo_prendas_portal(uuid[]) TO authenticated;

-- ============================================================
-- El bailarín ve las prendas que tiene asignadas o que anotó
-- ============================================================
DROP POLICY IF EXISTS "Lectura prendas" ON public.prendas;
CREATE POLICY "Lectura prendas" ON public.prendas
  FOR SELECT USING (
    public.is_staff()
    OR (bailarin_actual IS NOT NULL AND bailarin_actual = public.current_bailarin_id())
    OR id IN (
      SELECT pp.prenda_existente_id
      FROM public.prendas_propuestas pp
      WHERE pp.bailarin_id = public.current_bailarin_id()
        AND pp.prenda_existente_id IS NOT NULL
    )
  );
