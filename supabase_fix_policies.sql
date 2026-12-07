-- COLE ESTE SQL NO SUPABASE SQL Editor → Run
-- Seguro para rodar mais de uma vez (ignora "já existe")

do $$
begin
  -- 1) RLS nas tabelas
  begin
    alter table public.maps enable row level security;
  exception when others then null; end;

  begin
    alter table public.map_objects enable row level security;
  exception when others then null; end;

  -- 2) Políticas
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

  -- 3) Realtime
  begin
    alter publication supabase_realtime add table public.maps;
  exception when others then null; end;

  begin
    alter publication supabase_realtime add table public.map_objects;
  exception when others then null; end;
end $$;

-- Verificar
select 'maps' as tabela, count(*) as linhas from public.maps
union all
select 'map_objects', count(*) from public.map_objects;
