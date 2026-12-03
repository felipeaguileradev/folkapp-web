-- Migración: el bailarín puede pedir la baja de una prenda que ya no tiene
-- Fecha: 2026-12-03
-- Descripción:
--   - prendas_propuestas.tipo: 'alta' (anotar una prenda, lo de siempre) o
--     'baja' (ya no tengo esta prenda). La baja apunta a la prenda con
--     prenda_existente_id y queda pendiente de revisión como las altas.
--   - motivo_baja: devuelta | traspasada | perdida | otro.
--   - Solo se puede pedir la baja de una prenda asignada al propio bailarín.

ALTER TABLE public.prendas_propuestas
  ADD COLUMN IF NOT EXISTS tipo text NOT NULL DEFAULT 'alta'
    CHECK (tipo IN ('alta', 'baja')),
  ADD COLUMN IF NOT EXISTS motivo_baja text
    CHECK (motivo_baja IS NULL OR motivo_baja IN ('devuelta', 'traspasada', 'perdida', 'otro'));

ALTER TABLE public.prendas_propuestas
  ADD CONSTRAINT prendas_propuestas_baja_consistente CHECK (
    (tipo = 'alta' AND motivo_baja IS NULL)
    OR (tipo = 'baja' AND motivo_baja IS NOT NULL AND prenda_existente_id IS NOT NULL)
  );

-- Una solicitud pendiente por prenda y tipo
DROP INDEX IF EXISTS public.uq_prendas_propuestas_existente_pendiente;
CREATE UNIQUE INDEX uq_prendas_propuestas_existente_pendiente
  ON public.prendas_propuestas(bailarin_id, prenda_existente_id, tipo)
  WHERE estado_revision = 'pendiente' AND prenda_existente_id IS NOT NULL;

-- ¿La prenda está asignada al bailarín actual? (SECURITY DEFINER: no depende
-- de las políticas de prendas, evita dependencias circulares entre políticas)
CREATE OR REPLACE FUNCTION public.prenda_asignada_a_mi(p_prenda_id uuid)
RETURNS boolean AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.prendas
    WHERE id = p_prenda_id
      AND bailarin_actual IS NOT NULL
      AND bailarin_actual = public.current_bailarin_id()
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '';

REVOKE EXECUTE ON FUNCTION public.prenda_asignada_a_mi(uuid) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.prenda_asignada_a_mi(uuid) TO authenticated;

-- Inserción: altas como antes; bajas solo de prendas propias
DROP POLICY IF EXISTS "Inserción prendas_propuestas" ON public.prendas_propuestas;
CREATE POLICY "Inserción prendas_propuestas" ON public.prendas_propuestas
  FOR INSERT WITH CHECK (
    public.get_user_role() = 'bailarin'
    AND bailarin_id = public.current_bailarin_id()
    AND estado_revision = 'pendiente'
    AND prenda_id IS NULL
    AND revisado_por IS NULL
    AND revisado_at IS NULL
    AND motivo_rechazo IS NULL
    AND (
      tipo = 'alta'
      OR (tipo = 'baja' AND public.prenda_asignada_a_mi(prenda_existente_id))
    )
  );

-- Edición propia: solo altas de prendas nuevas (las elegidas del inventario
-- y las bajas no se editan; se borran y se vuelven a pedir)
DROP POLICY IF EXISTS "Edición propia prendas_propuestas" ON public.prendas_propuestas;
CREATE POLICY "Edición propia prendas_propuestas" ON public.prendas_propuestas
  FOR UPDATE
  USING (
    public.get_user_role() = 'bailarin'
    AND bailarin_id = public.current_bailarin_id()
    AND estado_revision IN ('pendiente', 'rechazada')
    AND tipo = 'alta'
    AND prenda_existente_id IS NULL
  )
  WITH CHECK (
    public.get_user_role() = 'bailarin'
    AND bailarin_id = public.current_bailarin_id()
    AND estado_revision = 'pendiente'
    AND tipo = 'alta'
    AND prenda_existente_id IS NULL
    AND prenda_id IS NULL
    AND revisado_por IS NULL
    AND revisado_at IS NULL
    AND motivo_rechazo IS NULL
  );
