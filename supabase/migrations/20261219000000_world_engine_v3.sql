-- Additive migration for World Engine V3 hierarchical persistence
CREATE TABLE IF NOT EXISTS public.campaign_worlds (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  seed TEXT NOT NULL,
  schema_version INTEGER NOT NULL DEFAULT 3,
  world_definition JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'ready',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.campaign_locations (
  id TEXT PRIMARY KEY,
  world_id TEXT NOT NULL REFERENCES public.campaign_worlds(id) ON DELETE CASCADE,
  owner_id TEXT NOT NULL,
  location_id TEXT NOT NULL,
  parent_location_id TEXT,
  scope TEXT NOT NULL,
  blueprint JSONB NOT NULL,
  player_modifications JSONB NOT NULL DEFAULT '[]'::jsonb,
  seed TEXT NOT NULL,
  last_visited_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.campaign_worlds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_locations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "campaign_worlds_owner_all" ON public.campaign_worlds;
CREATE POLICY "campaign_worlds_owner_all"
  ON public.campaign_worlds
  FOR ALL
  USING (owner_id::text = auth.uid()::text)
  WITH CHECK (owner_id::text = auth.uid()::text);

DROP POLICY IF EXISTS "campaign_locations_owner_all" ON public.campaign_locations;
CREATE POLICY "campaign_locations_owner_all"
  ON public.campaign_locations
  FOR ALL
  USING (owner_id::text = auth.uid()::text)
  WITH CHECK (owner_id::text = auth.uid()::text);
