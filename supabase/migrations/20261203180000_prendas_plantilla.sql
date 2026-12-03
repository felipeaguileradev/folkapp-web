-- Migración: vínculo explícito entre prendas y la plantilla de vestuario
-- Fecha: 2026-12-03
-- Descripción:
--   - prendas_plantilla: qué ítem de plantilla (prenda obligatoria de un
--     cuadro-género) cubre cada prenda del inventario. Es una clasificación
--     de la prenda, no de la asignación: cubre el ítem para quien la tenga.
--     Muchas prendas pueden cubrir el mismo ítem (hay varias chupallas), y
--     una prenda compartida puede cubrir ítems de varios cuadros, pero solo
--     uno por cuadro-género.
--   - vincular_prenda_plantilla(): crea el vínculo (staff), reemplaza el
--     vínculo anterior de la prenda en ese cuadro-género y agrega el cuadro
--     a cuadros_adicionales si la prenda aún no se usa en él.
--   - desvincular_prenda_plantilla().
--   - Backfill: vincula las prendas existentes cuyo nombre y categoría
--     coinciden con un ítem de plantilla de uno de sus cuadros.

CREATE TABLE IF NOT EXISTS public.prendas_plantilla (
  prenda_id uuid NOT NULL REFERENCES public.prendas(id) ON DELETE CASCADE,
  plantilla_item_id uuid NOT NULL REFERENCES public.plantilla_vestuario(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (prenda_id, plantilla_item_id)
);

CREATE INDEX IF NOT EXISTS idx_prendas_plantilla_item
  ON public.prendas_plantilla(plantilla_item_id);

ALTER TABLE public.prendas_plantilla ENABLE ROW LEVEL SECURITY;

-- Lectura: staff. Escritura: solo a través de las funciones de abajo.
DROP POLICY IF EXISTS "Lectura prendas_plantilla" ON public.prendas_plantilla;
CREATE POLICY "Lectura prendas_plantilla" ON public.prendas_plantilla
  FOR SELECT USING (public.is_staff());

-- ============================================================
-- Vincular
-- ============================================================
CREATE OR REPLACE FUNCTION public.vincular_prenda_plantilla(
  p_prenda_id uuid,
  p_plantilla_item_id uuid
) RETURNS void AS $$
DECLARE
  v_cuadro_id uuid;
  v_genero text;
BEGIN
  IF NOT public.is_staff() THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  SELECT cuadro_id, genero INTO v_cuadro_id, v_genero
  FROM public.plantilla_vestuario
  WHERE id = p_plantilla_item_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ítem de plantilla no encontrado: %', p_plantilla_item_id;
  END IF;

  -- La prenda pasa a usarse en el cuadro del ítem si aún no lo hacía
  -- (el trigger normaliza: no duplica ni agrega el cuadro principal)
  UPDATE public.prendas
  SET cuadros_adicionales = array_append(cuadros_adicionales, v_cuadro_id),
      updated_at = now()
  WHERE id = p_prenda_id
    AND cuadro_id <> v_cuadro_id
    AND NOT (v_cuadro_id = ANY(cuadros_adicionales));

  IF NOT EXISTS (SELECT 1 FROM public.prendas WHERE id = p_prenda_id) THEN
    RAISE EXCEPTION 'Prenda no encontrada: %', p_prenda_id;
  END IF;

  -- Una prenda cubre un solo ítem por cuadro-género
  DELETE FROM public.prendas_plantilla pp
  USING public.plantilla_vestuario pv
  WHERE pp.plantilla_item_id = pv.id
    AND pp.prenda_id = p_prenda_id
    AND pv.cuadro_id = v_cuadro_id
    AND pv.genero = v_genero
    AND pv.id <> p_plantilla_item_id;

  INSERT INTO public.prendas_plantilla (prenda_id, plantilla_item_id)
  VALUES (p_prenda_id, p_plantilla_item_id)
  ON CONFLICT DO NOTHING;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

-- ============================================================
-- Desvincular
-- ============================================================
CREATE OR REPLACE FUNCTION public.desvincular_prenda_plantilla(
  p_prenda_id uuid,
  p_plantilla_item_id uuid
) RETURNS void AS $$
BEGIN
  IF NOT public.is_staff() THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  DELETE FROM public.prendas_plantilla
  WHERE prenda_id = p_prenda_id
    AND plantilla_item_id = p_plantilla_item_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

REVOKE EXECUTE ON FUNCTION public.vincular_prenda_plantilla(uuid, uuid) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.desvincular_prenda_plantilla(uuid, uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.vincular_prenda_plantilla(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.desvincular_prenda_plantilla(uuid, uuid) TO authenticated;

-- ============================================================
-- Backfill: coincidencias exactas de categoría + nombre
-- (una por prenda y cuadro-género: el ítem de menor orden)
-- ============================================================
INSERT INTO public.prendas_plantilla (prenda_id, plantilla_item_id)
SELECT DISTINCT ON (p.id, pv.cuadro_id, pv.genero) p.id, pv.id
FROM public.prendas p
JOIN public.plantilla_vestuario pv
  ON (pv.cuadro_id = p.cuadro_id OR pv.cuadro_id = ANY(p.cuadros_adicionales))
 AND pv.categoria = p.categoria
 AND lower(trim(pv.nombre_prenda)) = lower(trim(p.nombre))
 AND (p.genero = 'Unisex' OR pv.genero = p.genero)
WHERE p.estado <> 'Dada de baja'
ORDER BY p.id, pv.cuadro_id, pv.genero, pv.orden
ON CONFLICT DO NOTHING;
