# AGENTS.md — Guia de Continuidade (Forja de Mapas RPG)

Este repositório usa memória estruturada enxuta em `docs/memory/` para evitar reanálise desnecessária de arquivos e economizar tokens entre sessões.

## Fluxo obrigatório ao iniciar sessão
1. Leia `docs/memory/SESSION_CHECKPOINT.md` e `docs/memory/CURRENT_STATE.md` primeiro.
2. Consulte `docs/memory/PENDING_TASKS.md` e `docs/memory/KNOWN_BUGS.md`.
3. Consulte `docs/memory/DECISIONS.md` antes de alterar contratos, schema SQL ou prompts.
4. Consulte `docs/memory/PROJECT_OVERVIEW.md` e `docs/memory/ARCHITECTURE.md` apenas para módulos novos; não releia arquivos estáveis sem necessidade.

## Comandos de verificação
- `npm run typecheck` — checagem TypeScript (`tsc --noEmit`)
- `npm test` — suíte Vitest (`src/lib/*.test.ts`)
- `npm run build` — build de produção Vite
- `deno check supabase/functions/ai-router/index.ts` (quando Deno estiver instalado)

## Regras invariantes do projeto
- **Free-only AI**: `supabase/functions/ai-router/index.ts` aceita apenas modelos gratuitos allowlisted (Gemini, Groq, Z.AI, Cloudflare, OpenRouter `:free`, SambaNova) + fallback WebLLM no navegador. Nunca adicionar API paga.
- **Limites do router**: `MAX_SYSTEM_CHARACTERS = 8_000`, `MAX_PROMPT_CHARACTERS = 50_000`. Manter prompts modulares e abaixo dos limites.
- **Segurança & Supabase**: RLS obrigatório em todas as tabelas (`owner_id::text = auth.uid()::text`); `AuthGate` Magic Link obrigatório. Novas colunas devem ser adicionadas em migrações idempotentes separadas e o cliente deve manter compatibilidade via JSONB (`character_data`, `pending_roll`) caso a migração remota ainda não tenha sido aplicada.
- **Fonte única de verdade**: atributos, perícias, progressão, rolagens, conhecimento/segredos e mapa da campanha pertencem ao estado da campanha (`SoloCampaign`) sincronizado em `solo_campaigns`.
- **Produção verificada**: `https://mapa-rpg.vercel.app` (Vercel + Supabase).
