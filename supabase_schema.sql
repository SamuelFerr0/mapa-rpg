-- COLE ESTE SQL NO EDITOR SQL DO SEU PROJETO SUPABASE
-- Depois execute (clique em "Run")

-- 1) Criar tabelas
create table if not exists public.maps (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null,
  room_id text null,
  name text not null,
  description text null,
  thumbnail_url text null,
  version int not null default 1,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.map_objects (
  id uuid primary key default gen_random_uuid(),
  map_id uuid not null references public.maps(id) on delete cascade,
  kind text not null,
  asset_id text null,
  asset_name text null,
  position_x float8 not null default 0,
  position_y float8 not null default 0,
  position_z float8 not null default 0,
  rotation_y float8 not null default 0,
  scale_x float8 not null default 1,
  scale_y float8 not null default 1,
  scale_z float8 not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2) Índices
create index if not exists idx_map_objects_map_id on public.map_objects(map_id);
create index if not exists idx_maps_room_id on public.maps(room_id);
create index if not exists idx_maps_owner_id on public.maps(owner_id);

-- 3) Row Level Security
alter table public.maps enable row level security;
alter table public.map_objects enable row level security;

-- 4) Políticas (usando DO $$ porque CREATE POLICY IF NOT EXISTS não existe)
do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='maps' and policyname='maps_public_read') then
    create policy "maps_public_read" on public.maps for select using (is_public = true);
  end if;

  if not exists (select 1 from pg_policies where schemaname='public' and tablename='maps' and policyname='maps_owner_manage') then
    create policy "maps_owner_manage" on public.maps for all using (owner_id = auth.uid()::text);
  end if;

  if not exists (select 1 from pg_policies where schemaname='public' and tablename='map_objects' and policyname='map_objects_public_read') then
    create policy "map_objects_public_read" on public.map_objects for select
      using (exists (select 1 from public.maps m where m.id = map_objects.map_id and m.is_public = true));
  end if;

  if not exists (select 1 from pg_policies where schemaname='public' and tablename='map_objects' and policyname='map_objects_owner_manage') then
    create policy "map_objects_owner_manage" on public.map_objects for all
      using (exists (select 1 from public.maps m where m.id = map_objects.map_id and m.owner_id = auth.uid()::text));
  end if;
end $$;

-- 5) Habilitar Realtime (para movimento ao vivo entre jogadores)
alter publication supabase_realtime add table public.maps;
alter publication supabase_realtime add table public.map_objects;
