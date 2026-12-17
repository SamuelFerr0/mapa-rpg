-- Forja de Mapas: persistência de mapas, campanhas solo e memória vetorial.
-- A migração é repetível e não remove linhas nem dados existentes.

create schema if not exists extensions;
create extension if not exists vector with schema extensions;
set search_path = pg_catalog, public, extensions;

-- Mapas compatíveis com src/lib/supabaseMaps.ts.
create table if not exists public.maps (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  room_id text,
  name text not null default 'Mapa sem nome',
  description text,
  thumbnail_url text,
  version integer not null default 1,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.map_objects (
  id uuid primary key default gen_random_uuid(),
  map_id uuid not null references public.maps(id) on delete cascade,
  kind text not null,
  asset_id text,
  asset_name text,
  variant text,
  material text,
  color text,
  dimensions jsonb,
  position_x double precision not null default 0,
  position_y double precision not null default 0,
  position_z double precision not null default 0,
  rotation_y double precision not null default 0,
  scale_x double precision not null default 1,
  scale_y double precision not null default 1,
  scale_z double precision not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Atualiza instalações anteriores sem alterar tipos ou descartar valores.
alter table public.maps add column if not exists owner_id uuid default auth.uid();
alter table public.maps add column if not exists room_id text;
alter table public.maps add column if not exists name text not null default 'Mapa sem nome';
alter table public.maps add column if not exists description text;
alter table public.maps add column if not exists thumbnail_url text;
alter table public.maps add column if not exists version integer not null default 1;
alter table public.maps add column if not exists is_public boolean not null default false;
alter table public.maps add column if not exists created_at timestamptz not null default now();
alter table public.maps add column if not exists updated_at timestamptz not null default now();

alter table public.map_objects add column if not exists map_id uuid references public.maps(id) on delete cascade;
alter table public.map_objects add column if not exists kind text;
alter table public.map_objects add column if not exists asset_id text;
alter table public.map_objects add column if not exists asset_name text;
alter table public.map_objects add column if not exists variant text;
alter table public.map_objects add column if not exists material text;
alter table public.map_objects add column if not exists color text;
alter table public.map_objects add column if not exists dimensions jsonb;
alter table public.map_objects add column if not exists position_x double precision not null default 0;
alter table public.map_objects add column if not exists position_y double precision not null default 0;
alter table public.map_objects add column if not exists position_z double precision not null default 0;
alter table public.map_objects add column if not exists rotation_y double precision not null default 0;
alter table public.map_objects add column if not exists scale_x double precision not null default 1;
alter table public.map_objects add column if not exists scale_y double precision not null default 1;
alter table public.map_objects add column if not exists scale_z double precision not null default 1;
alter table public.map_objects add column if not exists created_at timestamptz not null default now();
alter table public.map_objects add column if not exists updated_at timestamptz not null default now();

-- Campanhas solo compatíveis com supabase/solo_campaigns.sql.
create table if not exists public.solo_campaigns (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  title text not null,
  summary text not null default '',
  character_data jsonb not null,
  current_map jsonb,
  player_position jsonb not null default '{"x":0,"y":0,"z":3}'::jsonb,
  pending_roll jsonb,
  revision bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.solo_campaigns add column if not exists revision bigint not null default 0;
alter table public.solo_campaigns alter column revision set default 0;
update public.solo_campaigns set revision = 0 where revision is null;
alter table public.solo_campaigns alter column revision set not null;

create table if not exists public.solo_messages (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.solo_campaigns(id) on delete cascade,
  owner_id uuid not null default auth.uid(),
  role text not null check (role in ('user', 'master', 'system')),
  content text not null,
  sequence_number integer not null,
  embedding vector(768),
  created_at timestamptz not null default now()
);

alter table public.solo_messages add column if not exists embedding vector(768);

create table if not exists public.solo_memories (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.solo_campaigns(id) on delete cascade,
  owner_id uuid not null default auth.uid(),
  kind text not null check (kind in ('npc', 'quest', 'clue', 'location', 'fact')),
  memory_key text not null,
  value text not null,
  pinned boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.solo_memories add column if not exists pinned boolean not null default false;

create table if not exists public.solo_rolls (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.solo_campaigns(id) on delete cascade,
  owner_id uuid not null default auth.uid(),
  request jsonb not null,
  formula text not null,
  rolls jsonb not null,
  total integer not null,
  created_at timestamptz not null default now()
);

create table if not exists public.solo_chapters (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.solo_campaigns(id) on delete cascade,
  owner_id uuid not null default auth.uid(),
  title text not null,
  summary text not null default '',
  start_sequence integer not null,
  end_sequence integer not null,
  created_at timestamptz not null default now(),
  check (end_sequence >= start_sequence)
);

create table if not exists public.workspace_characters (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  name text not null,
  archetype text not null default 'Investigador',
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Os índices únicos também servem instalações criadas pelo SQL legado.
create unique index if not exists solo_messages_campaign_id_sequence_number_key
  on public.solo_messages(campaign_id, sequence_number);
create unique index if not exists solo_memories_campaign_id_kind_memory_key_key
  on public.solo_memories(campaign_id, kind, memory_key);
create unique index if not exists solo_chapters_campaign_id_start_sequence_end_sequence_key
  on public.solo_chapters(campaign_id, start_sequence, end_sequence);

create index if not exists idx_maps_owner_updated
  on public.maps(owner_id, updated_at desc);
create index if not exists idx_maps_room_id
  on public.maps(room_id) where room_id is not null;
create index if not exists idx_maps_public_updated
  on public.maps(updated_at desc) where is_public = true;
create index if not exists idx_map_objects_map_created
  on public.map_objects(map_id, created_at);
create index if not exists idx_solo_campaigns_owner_updated
  on public.solo_campaigns(owner_id, updated_at desc);
create index if not exists idx_solo_messages_owner_campaign
  on public.solo_messages(owner_id, campaign_id);
create index if not exists idx_solo_memories_campaign
  on public.solo_memories(campaign_id, updated_at desc);
create index if not exists idx_solo_rolls_campaign
  on public.solo_rolls(campaign_id, created_at);
create index if not exists idx_solo_chapters_owner_campaign
  on public.solo_chapters(owner_id, campaign_id);
create index if not exists idx_workspace_characters_owner_updated
  on public.workspace_characters(owner_id, updated_at desc);

-- HNSW não exige o parâmetro IVFFlat "lists". Em pgvector antigo, a RPC
-- continua funcional com varredura filtrada por campanha/proprietário.
do $migration$
begin
  if exists (select 1 from pg_catalog.pg_am where amname = 'hnsw') then
    execute '
      create index if not exists idx_solo_messages_embedding_hnsw
      on public.solo_messages using hnsw (embedding vector_cosine_ops)
      where embedding is not null
    ';
  end if;
end
$migration$;

-- Acesso apenas a usuários autenticados; a RLS continua sendo a fronteira.
-- As comparações com ::text aceitam tanto instalações novas (uuid) quanto
-- projetos legados em que maps.owner_id já existia como text, sem conversão.
grant select, insert, update, delete on public.maps to authenticated;
grant select, insert, update, delete on public.map_objects to authenticated;
grant select, insert, update, delete on public.solo_campaigns to authenticated;
grant select, insert, update, delete on public.solo_messages to authenticated;
grant select, insert, update, delete on public.solo_memories to authenticated;
grant select, insert, update, delete on public.solo_rolls to authenticated;
grant select, insert, update, delete on public.solo_chapters to authenticated;
grant select, insert, update, delete on public.workspace_characters to authenticated;

alter table public.maps enable row level security;
alter table public.map_objects enable row level security;
alter table public.solo_campaigns enable row level security;
alter table public.solo_messages enable row level security;
alter table public.solo_memories enable row level security;
alter table public.solo_rolls enable row level security;
alter table public.solo_chapters enable row level security;
alter table public.workspace_characters enable row level security;

drop policy if exists workspace_characters_owner_all on public.workspace_characters;
create policy workspace_characters_owner_all on public.workspace_characters
  for all to authenticated
  using (owner_id::text = auth.uid()::text)
  with check (owner_id::text = auth.uid()::text);

drop policy if exists maps_owner_all on public.maps;
create policy maps_owner_all on public.maps
  for all to authenticated
  using (owner_id::text = auth.uid()::text)
  with check (owner_id::text = auth.uid()::text);

drop policy if exists maps_public_select on public.maps;
create policy maps_public_select on public.maps
  for select to authenticated
  using (is_public = true);

drop policy if exists map_objects_owner_all on public.map_objects;
create policy map_objects_owner_all on public.map_objects
  for all to authenticated
  using (
    exists (
      select 1 from public.maps m
      where m.id = map_objects.map_id
        and m.owner_id::text = auth.uid()::text
    )
  )
  with check (
    exists (
      select 1 from public.maps m
      where m.id = map_objects.map_id
        and m.owner_id::text = auth.uid()::text
    )
  );

drop policy if exists solo_campaigns_owner_all on public.solo_campaigns;
create policy solo_campaigns_owner_all on public.solo_campaigns
  for all to authenticated
  using (owner_id::text = auth.uid()::text)
  with check (owner_id::text = auth.uid()::text);

drop policy if exists solo_messages_owner_all on public.solo_messages;
create policy solo_messages_owner_all on public.solo_messages
  for all to authenticated
  using (
    owner_id::text = auth.uid()::text
    and exists (
      select 1 from public.solo_campaigns c
      where c.id = solo_messages.campaign_id
        and c.owner_id::text = auth.uid()::text
    )
  )
  with check (
    owner_id::text = auth.uid()::text
    and exists (
      select 1 from public.solo_campaigns c
      where c.id = solo_messages.campaign_id
        and c.owner_id::text = auth.uid()::text
    )
  );

drop policy if exists solo_memories_owner_all on public.solo_memories;
create policy solo_memories_owner_all on public.solo_memories
  for all to authenticated
  using (
    owner_id::text = auth.uid()::text
    and exists (
      select 1 from public.solo_campaigns c
      where c.id = solo_memories.campaign_id
        and c.owner_id::text = auth.uid()::text
    )
  )
  with check (
    owner_id::text = auth.uid()::text
    and exists (
      select 1 from public.solo_campaigns c
      where c.id = solo_memories.campaign_id
        and c.owner_id::text = auth.uid()::text
    )
  );

drop policy if exists solo_rolls_owner_all on public.solo_rolls;
create policy solo_rolls_owner_all on public.solo_rolls
  for all to authenticated
  using (
    owner_id::text = auth.uid()::text
    and exists (
      select 1 from public.solo_campaigns c
      where c.id = solo_rolls.campaign_id
        and c.owner_id::text = auth.uid()::text
    )
  )
  with check (
    owner_id::text = auth.uid()::text
    and exists (
      select 1 from public.solo_campaigns c
      where c.id = solo_rolls.campaign_id
        and c.owner_id::text = auth.uid()::text
    )
  );

drop policy if exists solo_chapters_owner_all on public.solo_chapters;
create policy solo_chapters_owner_all on public.solo_chapters
  for all to authenticated
  using (
    owner_id::text = auth.uid()::text
    and exists (
      select 1 from public.solo_campaigns c
      where c.id = solo_chapters.campaign_id
        and c.owner_id::text = auth.uid()::text
    )
  )
  with check (
    owner_id::text = auth.uid()::text
    and exists (
      select 1 from public.solo_campaigns c
      where c.id = solo_chapters.campaign_id
        and c.owner_id::text = auth.uid()::text
    )
  );

-- Busca semântica da própria campanha. SECURITY INVOKER mantém grants e RLS.
create or replace function public.match_solo_messages(
  p_campaign_id uuid,
  query_embedding vector(768),
  match_count integer default 8
)
returns table (
  id uuid,
  role text,
  content text,
  sequence_number integer,
  created_at timestamptz,
  similarity double precision
)
language sql
stable
security invoker
set search_path = pg_catalog, public, extensions, pg_temp
as $function$
  select
    sm.id,
    sm.role,
    sm.content,
    sm.sequence_number,
    sm.created_at,
    1 - (sm.embedding <=> query_embedding) as similarity
  from public.solo_messages sm
  join public.solo_campaigns sc on sc.id = sm.campaign_id
  where sm.campaign_id = p_campaign_id
    and sm.owner_id::text = auth.uid()::text
    and sc.owner_id::text = auth.uid()::text
    and sm.embedding is not null
    and query_embedding is not null
  order by sm.embedding <=> query_embedding
  limit least(greatest(coalesce(match_count, 8), 1), 50);
$function$;

revoke execute on function public.match_solo_messages(uuid, vector, integer) from public;
revoke execute on function public.match_solo_messages(uuid, vector, integer) from anon;
grant execute on function public.match_solo_messages(uuid, vector, integer) to authenticated;

-- Assets privados: "<auth.uid()>/<arquivo>" dentro de campaign-assets.
insert into storage.buckets (id, name, public)
values ('campaign-assets', 'campaign-assets', false)
on conflict (id) do update set public = excluded.public;

-- O Supabase já gerencia o RLS de storage.objects. Não execute ALTER TABLE
-- nessa tabela interna: ela pertence ao papel administrativo do Storage.

drop policy if exists campaign_assets_owner_select on storage.objects;
create policy campaign_assets_owner_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'campaign-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists campaign_assets_owner_insert on storage.objects;
create policy campaign_assets_owner_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'campaign-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists campaign_assets_owner_update on storage.objects;
create policy campaign_assets_owner_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'campaign-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'campaign-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists campaign_assets_owner_delete on storage.objects;
create policy campaign_assets_owner_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'campaign-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
