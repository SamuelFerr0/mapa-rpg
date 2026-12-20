# ARCHITECTURE.md — Arquitetura Resumida

Referência detalhada complementar: `docs/ARQUITETURA.md`.

```text
React + Three.js (Vercel: mapa-rpg.vercel.app)
  ├── AuthGate (useSupabaseAuth -> Magic Link OTP)
  ├── SoloPage (crônica + GameScene + DiceTray3D + ficha + conhecimento)
  │     ├── solo-engine.ts (prompts, estado da campanha, parsing)
  │     ├── roll-engine.ts + dice.ts (análise de ações, fila de rolagens, WebCrypto)
  │     ├── gm-protocol.ts + gm-rules-reference.ts (IC/OOC, autonomia, segredos 5 camadas)
  │     └── progression.ts (XP, níveis, pontos idempotentes, derivados)
  ├── MapEditor + Scene3D (Three.js diorama 3/4 + 20 GLTF CC0 + procedurais)
  │     ├── asset-library.ts (catálogo 8 categorias)
  │     ├── sketch-analyzer.ts + floorplan-ir.ts (CV em grade + IR espacial -> 3D fiel)
  │     └── architectural-blueprints.ts + scene-builder.ts (blueprints + pós-processamento)
  ├── CharacterAvatar + standeeArt.ts + character-visuals.ts (imagem fornecida / original)
  └── Persistência & IA
        ├── localStorage (`solo-storage.ts`, `localWorkspace.ts`) + IndexedDB (`localAssets.ts`)
        ├── Supabase (`supabaseSolo.ts`, `supabaseMaps.ts`, `supabaseWorkspace.ts`, `campaign-memory.ts`)
        └── Edge Function `supabase/functions/ai-router/index.ts` (FREE-ONLY + filtro de segredos)
```

## Motor Único de Mapas (`world-v3`)
- **Fluxo único em `SoloPage.tsx`**: `generateMap` e `generateCurrentScene` usam exclusivamente `CampaignWorldCoordinator` (`src/engine/world-v3/campaign/CampaignWorldCoordinator.ts`) + `generateWorld` (`WorldEngine.ts`) e renderizam via `WorldRenderer.tsx`.
- **Persistência**: `WorldDefinition` completo (`locations`, `schemaVersion`, `playerModifications`) é salvo em `SoloCampaign.world` (sincronizado via `character_data.__campaignMeta` no Supabase) e em cache local (`solo_world_v3_<campaignId>`).
- **Transições determinísticas**: `locationId` estável (`slug(nome)` + `parentLocationId` quando interior); retorno a local já visitado usa `action: 'return'` sem regenerar.
- **Compatibilidade legada**: campanhas antigas com `campaign.map` e sem `campaign.world` abrem no `GameScene` em modo somente leitura.

