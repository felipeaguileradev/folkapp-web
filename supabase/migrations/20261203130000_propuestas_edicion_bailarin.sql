-- Migración: el bailarín puede editar sus prendas anotadas
-- Fecha: 2026-12-03
-- Descripción:
--   - Puede editar las pendientes y las rechazadas. Al guardar, la anotación
--     vuelve a "pendiente" y se limpian los datos de la revisión anterior
--     (corregir y reenviar).
--   - Puede borrar también las rechazadas (antes solo las pendientes).
--   Las aprobadas ya son prendas del inventario y no se tocan.

CREATE POLICY "Edición propia prendas_propuestas" ON public.prendas_propuestas
  FOR UPDATE
  USING (
    public.get_user_role() = 'bailarin'
    AND bailarin_id = public.current_bailarin_id()
    AND estado_revision IN ('pendiente', 'rechazada')
  )
  WITH CHECK (
    public.get_user_role() = 'bailarin'
    AND bailarin_id = public.current_bailarin_id()
    AND estado_revision = 'pendiente'
    AND prenda_id IS NULL
    AND revisado_por IS NULL
    AND revisado_at IS NULL
    AND motivo_rechazo IS NULL
  );

DROP POLICY IF EXISTS "Eliminación prendas_propuestas" ON public.prendas_propuestas;
CREATE POLICY "Eliminación prendas_propuestas" ON public.prendas_propuestas
  FOR DELETE USING (
    public.get_user_role() = 'admin'
    OR (
      bailarin_id = public.current_bailarin_id()
      AND estado_revision IN ('pendiente', 'rechazada')
    )
  );
