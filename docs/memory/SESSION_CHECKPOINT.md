# SESSION_CHECKPOINT.md — Ponto de Continuidade

- **Último checkpoint**: TAREFA P1 concluída (`world-v3` motor único em `SoloPage.tsx`, persistência `WorldDefinition` em `SoloCampaign.world` + `localStorage`, `public/assets` otimizado para 23 MB).
- **Próximo passo imediato**: Revisar o diff local, commitar/publicar no repositório e na Vercel, aplicar `supabase/migrations/20261218000000_rpg_evolution.sql` e reimplantar `supabase/functions/ai-router/index.ts` no Supabase (rodando `deno check` onde Deno estiver instalado).
- **Site em produção**: `https://mapa-rpg.vercel.app` verificado online (AuthGate Magic Link ativo; build publicado ainda anterior às alterações locais).

## Atualização 2026-12-20 — Jogabilidade e prédios do world-v3
- **Checkpoint**: geometria única de prédios (`BuildingGeometry.ts`) + colisão (`CollisionWorld.ts`) + `BuildingRenderer`/`WorldRenderer` reescritos; planejador de lotes com pegadas reais; WASD/clique/câmera que acompanha; entrar na casa sem trocar de local; laboratório.
- **Próximo passo imediato**: rodar `npm run typecheck`, `npm test` e `npm run build` (o ambiente que gerou estas mudanças não tinha dependências instaladas); revisar visualmente (`?debug=1` ainda não existe); commitar com a identidade do dono do repositório.
- **Pendente**: árvores vivas, grama, props de rua, peças procedurais de laboratório, instanciação da vegetação (ver `PENDING_TASKS.md`).
