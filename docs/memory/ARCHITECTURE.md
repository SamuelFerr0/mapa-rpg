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
