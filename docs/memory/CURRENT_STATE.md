# CURRENT_STATE.md — Estado Atual do Projeto

**Data**: 2026-12-19
**Checkpoint atual**: TAREFA P1 concluída (`world-v3` como motor único em `SoloPage.tsx`, persistência `WorldDefinition` em `SoloCampaign.world` / `solo_world_v3_*`, `public/assets` reduzido para 23 MB com modelos `.glb` Draco/WebP <= 1,5 MB).

## Situação da plataforma após últimas atualizações
- **Site em produção (`https://mapa-rpg.vercel.app`)**: ativo (HTTP 200), protegido por `AuthGate` (Magic Link) em todas as rotas, sem erros de console na tela inicial. *(As alterações locais das Etapas 1–10 ainda aguardam commit/deploy na Vercel.)*
- **Movimentação & Câmera**: corrigido em `camera-movement.ts`, `Scene3D.tsx` e `SoloPage.tsx` (relativa à câmera, diagonal normalizada, fallback top-down, rotação suave). 6 testes passando.
- **Progressão**: implementada em `src/lib/progression.ts` (configuração flexível `pointsPerLevel`, bônus de marco, pool validado, recálculo de PV/PE/SAN/CA, idempotência via `grantedLevels`, histórico de evolução, UI na Ficha e persistência JSONB em `solo_campaigns`). 5 testes passando.
- **Mestre IA & Rolagens**: implementado e conectado na UI (`gm-protocol.ts`, `gm-rules-reference.ts`, `roll-engine.ts`, `solo-engine.ts`, `ai-router`, `ai-client.ts`, `solo-storage.ts`, `supabaseSolo.ts` e `SoloPage.tsx`): seletor `Auto`/`IC`/`OOC`, segredos em 5 camadas com redação no backend, verificação de autonomia, fila de rolagens múltiplas com DT/CD e validação determinística. 3 + 5 + 5 testes passando.
- **Gerador de Mapas & Assets**: implementado e conectado na UI (`asset-library.ts` com 8 categorias e todos os 20 modelos CC0 locais + `fitHeight` em `Scene3D.tsx`, `map-generation.ts`, `floorplan-ir.ts`, `sketch-analyzer.ts`, `MapEditor.tsx` e `SoloPage.tsx` com fluxo `Rascunho → 3D`). 4 + 7 testes passando.
- **Visual dos Personagens**: implementado e conectado na UI (`character-visuals.ts`, `standeeArt.ts`, `CharacterAvatar.tsx`, `localWorkspace.ts`, `supabaseWorkspace.ts`, `WorkspacePage.tsx`, `SoloPage.tsx` com aba `Visual & Token` e `?importCharacter=`, além da migração idempotente `20261218000000_rpg_evolution.sql`). 4 testes passando.
- **Menus & Interface**: concluído — `HomePage.tsx` enxuta (5 destinos únicos), `MapEditor.tsx` em 4 abas contextuais (`Biblioteca`, `Rascunho`, `IA / Base`, `Cena`) e `SoloPage.tsx` com header unificado (dropdowns `Mapa`/`Mestre`), HUD clicável com retrato e `DiceTray3D` como único rolador manual.
- **Integração & Build**: suíte `src/lib/integration.test.ts` (4 testes fim-a-fim) adicionada e aprovada; build de produção Vite verde.
