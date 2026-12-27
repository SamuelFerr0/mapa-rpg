# SESSION_CHECKPOINT.md — Ponto de Continuidade

- **Último checkpoint**: TAREFA P1 concluída (`world-v3` motor único em `SoloPage.tsx`, persistência `WorldDefinition` em `SoloCampaign.world` + `localStorage`, `public/assets` otimizado para 23 MB).
- **Próximo passo imediato**: Revisar o diff local, commitar/publicar no repositório e na Vercel, aplicar `supabase/migrations/20261218000000_rpg_evolution.sql` e reimplantar `supabase/functions/ai-router/index.ts` no Supabase (rodando `deno check` onde Deno estiver instalado).
- **Site em produção**: `https://mapa-rpg.vercel.app` verificado online (AuthGate Magic Link ativo; build publicado ainda anterior às alterações locais).

## Atualização 2026-12-20 — Jogabilidade e prédios do world-v3
- **Checkpoint**: geometria única de prédios (`BuildingGeometry.ts`) + colisão (`CollisionWorld.ts`) + `BuildingRenderer`/`WorldRenderer` reescritos; planejador de lotes com pegadas reais; WASD/clique/câmera que acompanha; entrar na casa sem trocar de local; laboratório.
- **Próximo passo imediato**: rodar `npm run typecheck`, `npm test` e `npm run build` (o ambiente que gerou estas mudanças não tinha dependências instaladas); revisar visualmente (`?debug=1` ainda não existe); commitar com a identidade do dono do repositório.
- **Pendente**: árvores vivas, grama, props de rua, peças procedurais de laboratório, instanciação da vegetação (ver `PENDING_TASKS.md`).

## Atualização 2026-12-27 — Correção visual e espacial (world-v3)
- **Checkpoint**: 9 modelos CC0 Poly Haven otimizados e instanciados (`public/assets` = `27M`, todos <= 2 MB); Vila Viking na Neve corrigida (bacia central, neve clara, telhado nevado, coníferas, fogueira central); sobreposição de casas e casa dentro da mansão corrigidas (`SoloPage.tsx`, `WorldEngine.ts`, `SettlementPlanner.ts`, `WorldInterpreter.ts`).
- **Verificação**: `npm run typecheck`, `npm test` (80/80) e `npm run build` verdes.
- **Próximo passo imediato**: validar visualmente em `https://mapa-rpg.vercel.app` após deploy da Vercel (Vila Viking na Neve, Mansão, Cidade medieval e Ferraria).

## Atualização 2026-12-27 (b) — Cidades variadas e Ferraria própria
- **Checkpoint**: `cidade`/`town` com mix urbano real, praça com fonte/quadro/bancas, paralelepípedo e NPCs urbanos; `exteriorProps` renderizado; ferraria com alpendre aberto, fornalha acesa, bigorna e suporte de armas; identidade visual e cômodos próprios para `shop`, `guardhouse`, `tower`, `warehouse`, `clinic`, `prison` e `office`.
- **Verificação**: `npm run typecheck`, `npm test` (82/82) e `npm run build` verdes.

## Atualização 2026-12-27 (c) — Prefabs, Rios Escavados, Templates Urbanos, IBL e POIs
- **Checkpoint**: migração SQL `20261227000000_world_assets_and_prefabs.sql` + `sync-cc0-assets.mjs` + `resolveAssetUrl()`; 9 prefabs/landmarks prontos (`LandmarkPlacer.ts`, `ProceduralProps.tsx`); `channel` escavando leito de rios em `TerrainField.ts`; templates viários urbanos (`cityTemplates.ts`); `<Environment>` IBL procedural; rótulos clicáveis de POIs em `WorldRenderer.tsx`/`SoloPage.tsx`.
- **Verificação**: `npm run typecheck`, `npm test` (84/84) e `npm run build` verdes.
- **Próximo passo opcional**: aplicar a migração SQL no Supabase remoto e popular o bucket `world-assets` se desejar escalar para 200+ modelos fora do Git; validar visualmente na Vercel.



