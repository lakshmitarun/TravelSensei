BEGIN;

-- Internal per-user rate limit table for custom destination creation.
-- RLS is enabled with zero client policies so anon/authenticated cannot read or write it directly.
CREATE TABLE IF NOT EXISTS public.custom_destination_rate_limits (
  user_id uuid PRIMARY KEY,
  window_start timestamptz NOT NULL DEFAULT now(),
  request_count integer NOT NULL DEFAULT 0
);

ALTER TABLE public.custom_destination_rate_limits
ENABLE ROW LEVEL SECURITY;

-- Restricted SECURITY DEFINER RPC for validated custom destination creation.
-- Allows authenticated users to resolve or create a custom destination for trip planning
-- without granting direct INSERT/UPDATE/DELETE privileges on public.destinations.
CREATE OR REPLACE FUNCTION public.create_custom_destination(
  p_name text,
  p_state_country text DEFAULT NULL,
  p_latitude double precision DEFAULT NULL,
  p_longitude double precision DEFAULT NULL
)
RETURNS public.destinations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid;
  v_name text;
  v_state_country text;
  v_existing public.destinations%ROWTYPE;
  v_created public.destinations%ROWTYPE;
  v_rl public.custom_destination_rate_limits%ROWTYPE;
BEGIN
  -- 1. Require authenticated Supabase user
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  -- 2. Validate and normalize name (reject control/HTML/LIKE-wildcard chars & require >=2 letters)
  v_name := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g');
  IF char_length(v_name) < 2 OR char_length(v_name) > 120 THEN
    RAISE EXCEPTION 'Invalid destination name: must be between 2 and 120 characters' USING ERRCODE = '22023';
  END IF;
  IF v_name ~ '[<>{}%_\x00-\x1F\x7F]' OR NOT (v_name ~ '[[:alpha:]].*[[:alpha:]]') THEN
    RAISE EXCEPTION 'Invalid destination name format' USING ERRCODE = '22023';
  END IF;

  -- 3. Validate optional state/country
  v_state_country := nullif(regexp_replace(trim(coalesce(p_state_country, '')), '\s+', ' ', 'g'), '');
  IF v_state_country IS NOT NULL THEN
    IF char_length(v_state_country) > 120 OR v_state_country ~ '[<>{}\x00-\x1F\x7F]' THEN
      RAISE EXCEPTION 'Invalid state_country format' USING ERRCODE = '22023';
    END IF;
  END IF;

  -- 4. Validate finite coordinates (explicitly reject NULL, NaN, Infinity, and out-of-range)
  IF p_latitude IS NULL OR p_longitude IS NULL
     OR p_latitude = 'NaN'::double precision
     OR p_longitude = 'NaN'::double precision
     OR NOT (p_latitude >= -90 AND p_latitude <= 90)
     OR NOT (p_longitude >= -180 AND p_longitude <= 180) THEN
    RAISE EXCEPTION 'Invalid coordinates: latitude must be [-90, 90] and longitude [-180, 180]' USING ERRCODE = '22023';
  END IF;

  -- 5. Transaction-scoped advisory lock scoped by normalized city + country/region
  PERFORM pg_advisory_xact_lock(
    hashtext('custom_dest:' || lower(v_name) || ':' || lower(coalesce(v_state_country, '')))
  );

  -- 6. Reuse existing destination if same city AND compatible region/country or coordinate proximity (~50km)
  SELECT *
  INTO v_existing
  FROM public.destinations d
  WHERE lower(trim(d.name)) = lower(v_name)
    AND (
      (v_state_country IS NOT NULL AND d.state_country IS NOT NULL AND lower(trim(d.state_country)) = lower(v_state_country))
      OR (abs(d.latitude - p_latitude) < 0.5 AND abs(d.longitude - p_longitude) < 0.5)
      OR (v_state_country IS NULL AND d.state_country IS NULL)
    )
  LIMIT 1;

  IF FOUND THEN
    RETURN v_existing;
  END IF;

  -- 7. Concurrency-safe per-user DB rate limit (only consumed when inserting a new destination)
  PERFORM pg_advisory_xact_lock(hashtext('custom_dest_rl:' || v_user_id::text));

  SELECT *
  INTO v_rl
  FROM public.custom_destination_rate_limits
  WHERE user_id = v_user_id;

  IF NOT FOUND THEN
    INSERT INTO public.custom_destination_rate_limits (user_id, window_start, request_count)
    VALUES (v_user_id, now(), 1);
  ELSIF now() - v_rl.window_start >= interval '10 minutes' THEN
    UPDATE public.custom_destination_rate_limits
    SET window_start = now(), request_count = 1
    WHERE user_id = v_user_id;
  ELSIF v_rl.request_count >= 10 THEN
    RAISE EXCEPTION 'Rate limit exceeded for custom destination creation' USING ERRCODE = 'P0001';
  ELSE
    UPDATE public.custom_destination_rate_limits
    SET request_count = v_rl.request_count + 1
    WHERE user_id = v_user_id;
  END IF;

  -- 8. Insert minimal validated record (custom prefix prevents curated recommendation pollution)
  INSERT INTO public.destinations (
    name,
    state_country,
    description,
    latitude,
    longitude
  )
  VALUES (
    v_name,
    v_state_country,
    'Custom destination: ' || v_name,
    p_latitude,
    p_longitude
  )
  RETURNING * INTO v_created;

  RETURN v_created;
END;
$$;

REVOKE ALL ON FUNCTION public.create_custom_destination(text, text, double precision, double precision) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_custom_destination(text, text, double precision, double precision) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_custom_destination(text, text, double precision, double precision) TO authenticated;

COMMIT;
