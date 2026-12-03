-- Migración: columna calculada prendas_asignadas en bailarines
-- Fecha: 2026-12-03
-- Descripción:
--   Función que PostgREST expone como columna calculada de `bailarines`,
--   para poder ordenar el listado por cantidad de prendas en poder del
--   bailarín:  GET /bailarines?order=prendas_asignadas.desc
--   SECURITY INVOKER (por defecto): respeta las políticas RLS de prendas.

CREATE OR REPLACE FUNCTION public.prendas_asignadas(b public.bailarines)
RETURNS bigint AS $$
  SELECT count(*) FROM public.prendas p WHERE p.bailarin_actual = b.id;
$$ LANGUAGE sql STABLE SET search_path = '';

REVOKE EXECUTE ON FUNCTION public.prendas_asignadas(public.bailarines) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.prendas_asignadas(public.bailarines) TO authenticated;
