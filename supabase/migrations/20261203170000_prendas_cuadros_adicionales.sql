-- Migración: prendas que se usan en más de un cuadro
-- Fecha: 2026-12-03
-- Descripción:
--   - prendas.cuadros_adicionales: otros cuadros (además de cuadro_id, el
--     cuadro principal que define el código) en los que se usa la prenda.
--     Mismo patrón que bailarines.cuadros_activos (uuid[]).
--   - Trigger que normaliza el arreglo: sin duplicados, sin nulos y sin el
--     cuadro principal (así cambiar el principal nunca deja datos inválidos).
--   - Al eliminar un cuadro se quita de los arreglos (no hay FK en arreglos).
--   - catalogo_prendas_portal() devuelve también los cuadros adicionales.

ALTER TABLE public.prendas
  ADD COLUMN IF NOT EXISTS cuadros_adicionales uuid[] NOT NULL DEFAULT '{}';

CREATE INDEX IF NOT EXISTS idx_prendas_cuadros_adicionales
  ON public.prendas USING gin (cuadros_adicionales);

-- ============================================================
-- Normalización
-- ============================================================
CREATE OR REPLACE FUNCTION public.normalizar_cuadros_adicionales()
RETURNS trigger AS $$
BEGIN
  NEW.cuadros_adicionales := COALESCE(
    ARRAY(
      SELECT DISTINCT c
      FROM unnest(NEW.cuadros_adicionales) AS c
      WHERE c IS NOT NULL AND c <> NEW.cuadro_id
    ),
    '{}'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = '';

DROP TRIGGER IF EXISTS trg_prendas_normalizar_cuadros ON public.prendas;
CREATE TRIGGER trg_prendas_normalizar_cuadros
  BEFORE INSERT OR UPDATE OF cuadro_id, cuadros_adicionales ON public.prendas
  FOR EACH ROW EXECUTE FUNCTION public.normalizar_cuadros_adicionales();

-- ============================================================
-- Limpieza al eliminar un cuadro
-- ============================================================
CREATE OR REPLACE FUNCTION public.quitar_cuadro_de_prendas()
RETURNS trigger AS $$
BEGIN
  UPDATE public.prendas
  SET cuadros_adicionales = array_remove(cuadros_adicionales, OLD.id)
  WHERE OLD.id = ANY(cuadros_adicionales);
  RETURN OLD;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

DROP TRIGGER IF EXISTS trg_cuadros_quitar_de_prendas ON public.cuadros;
CREATE TRIGGER trg_cuadros_quitar_de_prendas
  AFTER DELETE ON public.cuadros
  FOR EACH ROW EXECUTE FUNCTION public.quitar_cuadro_de_prendas();

-- ============================================================
-- Catálogo del portal: incluir cuadros adicionales
-- (cambia el tipo de retorno, hay que recrearla)
-- ============================================================
DROP FUNCTION IF EXISTS public.catalogo_prendas_portal(uuid[]);

CREATE FUNCTION public.catalogo_prendas_portal(p_ids uuid[] DEFAULT NULL)
RETURNS TABLE (
  id uuid,
  codigo_identificador text,
  nombre text,
  cuadro_id uuid,
  cuadros_adicionales uuid[],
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
    p.id, p.codigo_identificador, p.nombre, p.cuadro_id,
    p.cuadros_adicionales, p.genero,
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
