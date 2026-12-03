-- Migración: prendas obligatorias visibles en el portal del bailarín
-- Fecha: 2026-12-03
-- Descripción:
--   El bailarín no lee plantilla_vestuario ni prendas_plantilla (son de
--   staff). Estas funciones le exponen solo lo necesario para "Mis prendas":
--   - vestuario_requerido_portal(): prendas obligatorias de los cuadros que
--     baila el bailarín actual, según su género.
--   - vinculos_plantilla_portal(): qué prendas del inventario cubren esas
--     prendas obligatorias (para saber cuáles ya tiene cubiertas y destacar
--     las del inventario que le sirven).

CREATE OR REPLACE FUNCTION public.vestuario_requerido_portal()
RETURNS TABLE (
  id uuid,
  cuadro_id uuid,
  genero text,
  categoria text,
  nombre_prenda text,
  orden int
) AS $$
  SELECT pv.id, pv.cuadro_id, pv.genero, pv.categoria, pv.nombre_prenda, pv.orden
  FROM public.plantilla_vestuario pv
  JOIN public.bailarines b ON b.id = public.current_bailarin_id()
  WHERE pv.cuadro_id = ANY(b.cuadros_activos)
    AND pv.genero = b.genero
  ORDER BY pv.cuadro_id, pv.orden;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '';

REVOKE EXECUTE ON FUNCTION public.vestuario_requerido_portal() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.vestuario_requerido_portal() TO authenticated;

CREATE OR REPLACE FUNCTION public.vinculos_plantilla_portal()
RETURNS TABLE (
  prenda_id uuid,
  plantilla_item_id uuid
) AS $$
  SELECT pp.prenda_id, pp.plantilla_item_id
  FROM public.prendas_plantilla pp
  JOIN public.plantilla_vestuario pv ON pv.id = pp.plantilla_item_id
  JOIN public.bailarines b ON b.id = public.current_bailarin_id()
  WHERE pv.cuadro_id = ANY(b.cuadros_activos)
    AND pv.genero = b.genero;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '';

REVOKE EXECUTE ON FUNCTION public.vinculos_plantilla_portal() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.vinculos_plantilla_portal() TO authenticated;
