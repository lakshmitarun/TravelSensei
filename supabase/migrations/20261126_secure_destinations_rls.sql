-- Enforce database-level RLS on public.destinations:
-- Public read access is preserved; INSERT/UPDATE/DELETE require admin role in JWT app_metadata.

ALTER TABLE public.destinations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read access on destinations" ON public.destinations;
CREATE POLICY "Allow public read access on destinations"
  ON public.destinations
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow admin insert on destinations" ON public.destinations;
CREATE POLICY "Allow admin insert on destinations"
  ON public.destinations
  FOR INSERT
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

DROP POLICY IF EXISTS "Allow admin update on destinations" ON public.destinations;
CREATE POLICY "Allow admin update on destinations"
  ON public.destinations
  FOR UPDATE
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

DROP POLICY IF EXISTS "Allow admin delete on destinations" ON public.destinations;
CREATE POLICY "Allow admin delete on destinations"
  ON public.destinations
  FOR DELETE
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
