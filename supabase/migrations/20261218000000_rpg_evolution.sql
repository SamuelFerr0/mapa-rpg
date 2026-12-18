-- Migração aditiva e idempotente para evolução da plataforma (2026-12-18)
-- Mantém compatibilidade total com 20261211000000_rpg_cloud.sql e todas as políticas RLS existentes.
-- O cliente também mantém fallback automático via JSONB caso esta migração ainda não tenha sido aplicada no remoto.

alter table if exists public.workspace_characters
  add column if not exists character_data jsonb not null default '{}'::jsonb;

alter table if exists public.solo_campaigns
  add column if not exists campaign_meta jsonb not null default '{}'::jsonb;

alter table if exists public.solo_messages
  add column if not exists channel text not null default 'ic';

alter table if exists public.solo_messages
  add column if not exists metadata jsonb not null default '{}'::jsonb;

-- Reforça garantia de RLS ativa nas tabelas evoluídas (sem alterar políticas existentes).
alter table if exists public.workspace_characters enable row level security;
alter table if exists public.solo_campaigns enable row level security;
alter table if exists public.solo_messages enable row level security;
