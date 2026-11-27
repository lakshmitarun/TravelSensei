BEGIN;

ALTER TABLE public.destinations
ENABLE ROW LEVEL SECURITY;

-- Remove old insecure policies

DROP POLICY IF EXISTS "Allow anon delete on destinations"
ON public.destinations;

DROP POLICY IF EXISTS "Allow anon insert on destinations"
ON public.destinations;

DROP POLICY IF EXISTS "Allow anon select on destinations"
ON public.destinations;

DROP POLICY IF EXISTS "Allow anon update on destinations"
ON public.destinations;

-- Remove existing replacement policies

DROP POLICY IF EXISTS "Allow public read access on destinations"
ON public.destinations;

DROP POLICY IF EXISTS "Allow admin insert on destinations"
ON public.destinations;

DROP POLICY IF EXISTS "Allow admin update on destinations"
ON public.destinations;

DROP POLICY IF EXISTS "Allow admin delete on destinations"
ON public.destinations;

-- Public read access

CREATE POLICY "Allow public read access on destinations"
ON public.destinations
FOR SELECT
TO anon, authenticated
USING (true);

-- Administrator-only INSERT

CREATE POLICY "Allow admin insert on destinations"
ON public.destinations
FOR INSERT
TO authenticated
WITH CHECK (
  (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

-- Administrator-only UPDATE

CREATE POLICY "Allow admin update on destinations"
ON public.destinations
FOR UPDATE
TO authenticated
USING (
  (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
)
WITH CHECK (
  (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

-- Administrator-only DELETE

CREATE POLICY "Allow admin delete on destinations"
ON public.destinations
FOR DELETE
TO authenticated
USING (
  (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
);

COMMIT;
