-- Migración: el catálogo del portal no muestra prendas de otros bailarines
-- Fecha: 2026-12-04
-- Descripción:
--   catalogo_prendas_portal() excluye las prendas asignadas a otro
--   bailarín. Las del propio bailarín se siguen devolviendo (es_mia) para
--   marcarlas como "Ya es tuya". Como elegirPrendasInventarioAction valida
--   contra esta misma función, tampoco se pueden anotar.

CREATE OR REPLACE FUNCTION public.catalogo_prendas_portal(p_ids uuid[] DEFAULT NULL)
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
    AND (p.bailarin_actual IS NULL OR p.bailarin_actual = public.current_bailarin_id())
    AND (p_ids IS NULL OR p.id = ANY(p_ids))
  ORDER BY p.codigo_identificador;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '';

REVOKE EXECUTE ON FUNCTION public.catalogo_prendas_portal(uuid[]) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.catalogo_prendas_portal(uuid[]) TO authenticated;
