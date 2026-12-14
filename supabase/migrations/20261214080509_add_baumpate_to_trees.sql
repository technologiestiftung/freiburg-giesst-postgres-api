-- Tree sponsorship status from the city's mapping (tree number -> status).
-- Boolean only: sponsor names are personal data and are never stored.
-- Separate from app adoptions (trees_adopted).
ALTER TABLE public.trees
  ADD COLUMN baumpate boolean NOT NULL DEFAULT false;