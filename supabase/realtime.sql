-- Realtime para public.map_objects, tabela ouvida pelo editor.
-- Execute no SQL Editor do Supabase depois que a tabela já existir.

-- Necessário para que DELETE com filtro por map_id funcione.
alter table public.map_objects replica identity full;

-- Adiciona a tabela à publicação apenas se ela ainda não estiver lá.
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'map_objects'
  ) then
    execute 'alter publication supabase_realtime add table public.map_objects';
  end if;
end
$$;

-- O usuário do Realtime também precisa de SELECT na tabela.
grant select on public.map_objects to authenticated;

-- SOMENTE PARA TESTE TEMPORÁRIO SEM LOGIN:
-- O código atual não tem autenticação e entra como anon. Se RLS estiver
-- ativado, a publicação acima não basta: sem policy de SELECT, os eventos
-- não chegam. O bloco abaixo libera a LEITURA dos objetos para qualquer
-- pessoa com a URL do projeto. Não use essa liberação em dados privados.
--
-- grant select on public.map_objects to anon;
-- create policy "dev_anon_read_map_objects"
-- on public.map_objects
-- for select
-- to anon
-- using (true);
--
-- Depois do teste, remova a liberação com:
-- drop policy if exists "dev_anon_read_map_objects" on public.map_objects;
-- revoke select on public.map_objects from anon;
