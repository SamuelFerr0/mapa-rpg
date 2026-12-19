-- Migração aditiva e idempotente para Campanha Co-op com Mestre IA e grupos separados por local.

CREATE TABLE IF NOT EXISTS public.room_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL,
  title text NOT NULL DEFAULT 'Campanha Co-op',
  setting text NOT NULL DEFAULT 'auto',
  location_maps jsonb NOT NULL DEFAULT '{}'::jsonb,
  party_state jsonb NOT NULL DEFAULT '{}'::jsonb,
  campaign_meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.room_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL,
  sender_id text NOT NULL,
  sender_name text NOT NULL,
  role text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  channel text NOT NULL DEFAULT 'ic' CHECK (channel IN ('ic', 'ooc')),
  location_id text NOT NULL DEFAULT 'default',
  recipient_ids text[] DEFAULT NULL,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.room_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_messages ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'room_campaigns' AND policyname = 'room_campaigns_member_access'
  ) THEN
    CREATE POLICY room_campaigns_member_access ON public.room_campaigns
      FOR ALL USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'room_messages' AND policyname = 'room_messages_member_access'
  ) THEN
    CREATE POLICY room_messages_member_access ON public.room_messages
      FOR ALL USING (auth.uid() IS NOT NULL) WITH CHECK (auth.uid() IS NOT NULL);
  END IF;
END $$;
