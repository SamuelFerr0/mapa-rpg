-- Forja de Mapas RPG: catálogo de assets CC0 sob demanda e banco de prefabs/landmarks.
-- Migração aditiva e idempotente (não altera nem apaga tabelas/dados existentes).

create table if not exists public.world_asset_catalog (
  id text primary key,
  name text not null,
  category text not null check (category in ('furniture', 'vegetation', 'lighting', 'architecture', 'prop', 'tool', 'prefab')),
  file_url text not null,
  file_size_bytes integer not null default 0,
  dimensions jsonb not null default '{"width":1,"height":1,"depth":1}'::jsonb,
  tags text[] not null default '{}',
  allowed_biomes text[] not null default '{}',
  architectural_styles text[] not null default '{}',
  collider text not null default 'box' check (collider in ('none', 'box', 'cylinder', 'sphere')),
  license text not null default 'CC0',
  source text not null default 'Poly Haven',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.world_prefabs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.uid() default auth.uid(),
  slug text unique not null,
  name text not null,
  kind text not null check (kind in ('landmark', 'building_cluster', 'wall_segment', 'gate', 'bridge', 'pier', 'camp', 'cemetery', 'ruin', 'plaza_center')),
  description text not null default '',
  footprint jsonb not null default '{"width":6,"depth":6}'::jsonb,
  parts jsonb not null default '[]'::jsonb,
  allowed_biomes text[] not null default '{}',
  tags text[] not null default '{}',
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Storage bucket público opcional para assets CC0 otimizados (<= 1.5 MB cada)
insert into storage.buckets (id, name, public)
values ('world-assets', 'world-assets', true)
on conflict (id) do nothing;

-- RLS obrigatório em todas as tabelas
alter table public.world_asset_catalog enable row level security;
alter table public.world_prefabs enable row level security;

drop policy if exists "world_asset_catalog_read" on public.world_asset_catalog;
create policy "world_asset_catalog_read"
  on public.world_asset_catalog
  for select
  using (true);

drop policy if exists "world_prefabs_read" on public.world_prefabs;
create policy "world_prefabs_read"
  on public.world_prefabs
  for select
  using (is_public = true or owner_id::text = auth.uid()::text);

drop policy if exists "world_prefabs_insert" on public.world_prefabs;
create policy "world_prefabs_insert"
  on public.world_prefabs
  for insert
  with check (owner_id::text = auth.uid()::text);

drop policy if exists "world_prefabs_update" on public.world_prefabs;
create policy "world_prefabs_update"
  on public.world_prefabs
  for update
  using (owner_id::text = auth.uid()::text)
  with check (owner_id::text = auth.uid()::text);

drop policy if exists "world_prefabs_delete" on public.world_prefabs;
create policy "world_prefabs_delete"
  on public.world_prefabs
  for delete
  using (owner_id::text = auth.uid()::text);
