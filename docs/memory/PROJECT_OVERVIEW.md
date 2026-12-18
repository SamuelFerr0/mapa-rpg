# PROJECT_OVERVIEW.md — Forja de Mapas RPG

Plataforma web de RPG digital 3D/2.5D (campanhas solo com Mestre IA, editor de mapas 3D, mesa de dados 3D, fichas e personagens).

## Stack principal
- **Frontend**: React 18, TypeScript 5.5, Vite 5.4, React Router v7, Zustand, Tailwind CSS 3.4, Lucide icons.
- **3D & Renderização**: Three.js 0.168, `@react-three/fiber` v8, `@react-three/drei` v9, standees 2.5D em `CanvasTexture`, 20 modelos GLTF CC0 (Poly Haven) + peças procedurais.
- **Backend & Persistência**: Supabase (Auth Magic Link, PostgreSQL + `pgvector` 768d, RLS, Storage privado `campaign-assets`, Edge Function `ai-router` em Deno).
- **IA**: Roteador multi-provedor gratuito (`ai-router`) + fallback local WebGPU (`@mlc-ai/web-llm`).
- **Testes**: Vitest 2.1 (`src/lib/*.test.ts`).

## Rotas principais (`src/App.tsx`)
- `/` — `HomePage`: hub inicial e atalhos principais.
- `/solo` — `SoloPage`: tabuleiro 3D, crônica com Mestre IA, ficha de personagem, mesa de dados 3D.
- `/editor`, `/editor/:mapId` — `MapEditor`: editor 3D de mapas, importação `.glb` e construtor.
- `/campaigns`, `/campaigns/history`, `/maps`, `/characters`, `/library`, `/settings` — `WorkspacePage`.
- `/room/*` — placeholder honesto informando multiplayer ainda incompleto.
