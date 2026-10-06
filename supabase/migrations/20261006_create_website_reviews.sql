-- =====================================================================
-- TravelSensei Database Migration: website_reviews
-- Description: Create website_reviews table, RLS security policies,
--              indexes, constraints, and updated_at trigger.
-- =====================================================================

-- 1. Create table public.website_reviews
CREATE TABLE IF NOT EXISTS public.website_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT NOT NULL CHECK (char_length(trim(comment)) >= 10 AND char_length(comment) <= 1000),
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'hidden', 'flagged')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT unique_user_website_review UNIQUE (user_id)
);

-- 2. Create Performance & Lookup Indexes
CREATE INDEX IF NOT EXISTS idx_website_reviews_status_created 
  ON public.website_reviews (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_website_reviews_user_id 
  ON public.website_reviews (user_id);

-- 3. Enable Row Level Security (RLS)
ALTER TABLE public.website_reviews ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies

-- Policy 1: PUBLIC READ PUBLISHED REVIEWS (Anon & Authenticated can view published reviews)
DROP POLICY IF EXISTS "Public can view published website reviews" ON public.website_reviews;
CREATE POLICY "Public can view published website reviews"
  ON public.website_reviews
  FOR SELECT
  TO anon, authenticated
  USING (status = 'published');

-- Policy 2: USER CAN READ OWN REVIEW (Authenticated user can view own review regardless of status)
DROP POLICY IF EXISTS "Users can read own website review" ON public.website_reviews;
CREATE POLICY "Users can read own website review"
  ON public.website_reviews
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy 3: USER CAN INSERT OWN REVIEW (Authenticated user can insert only with own user_id)
DROP POLICY IF EXISTS "Users can insert own website review" ON public.website_reviews;
CREATE POLICY "Users can insert own website review"
  ON public.website_reviews
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Policy 4: USER CAN UPDATE OWN REVIEW (Authenticated user can update only own review)
DROP POLICY IF EXISTS "Users can update own website review" ON public.website_reviews;
CREATE POLICY "Users can update own website review"
  ON public.website_reviews
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Policy 5: USER CAN DELETE OWN REVIEW (Authenticated user can delete only own review)
DROP POLICY IF EXISTS "Users can delete own website review" ON public.website_reviews;
CREATE POLICY "Users can delete own website review"
  ON public.website_reviews
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 5. Updated_at Trigger & Helper Function
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_website_reviews_updated_at ON public.website_reviews;
CREATE TRIGGER set_website_reviews_updated_at
  BEFORE UPDATE ON public.website_reviews
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();
