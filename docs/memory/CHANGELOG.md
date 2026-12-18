# CHANGELOG.md — Histórico de Evoluções

## [2026-12-18] — Etapa 10: Testes de Integração, Build de Produção e Revisão Final
- Adicionada suíte fim-a-fim `src/lib/integration.test.ts` (4 testes cobrindo progressão → modificadores → múltiplos ataques → DT/CD → desbloqueio/proteção de segredos, classificação IC/OOC, pipeline `Rascunho → FloorplanIR → cena 3D` sem invenção de móveis e serialização do perfil visual para o mapa).
- Verificação completa executada: `npm run typecheck` (`tsc --noEmit`) sem erros, `npm test` (10 arquivos / 57 testes passando em 2.28s) e `npm run build` (`vite build`, 2908 módulos em 21.27s). `deno` não está instalado nesta VM (`deno check` pendente em ambiente local com Deno).
- `package.json` preservado intacto (nenhuma dependência npm externa adicionada).

## [2026-12-18] — Etapa 9: Reorganização Contextual de Menus e Conexão Final da UI
- `src/components/home/HomePage.tsx`: cabeçalho simplificado (sem `Criar sala` redundante), hero focado, 5 cards de destino únicos, remoção da seção duplicada `"Comece por aqui"` e card honesto do estado do multiplayer.
- `src/components/editor/MapEditor.tsx`: reorganizado em 4 abas contextuais — `Biblioteca` (busca + 8 categorias + badges CC0/PBR/Proc + primitivas rápidas + importação única `.glb`), `Rascunho` (upload + 3 presets + preview IR + métricas + `"Construir Mapa 3D Fiel"`), `IA / Base` e `Cena (N)`.
- `src/components/solo/SoloPage.tsx`: cabeçalho unificado (`Ficha` com badge `+N`, dropdown `Mapa` com `Rascunho → 3D` e envio ao Editor, dropdown `Mestre` com `Segredos`, `Regras` alinhadas a `ActionEconomyMode` e `Motor IA`, `Nova`, `Sair`), remoção de botões flutuantes duplicados sobre o canvas, HUD inferior esquerdo clicável com retrato, remoção da barra de rolagem livre duplicada no rodapé do chat (`DiceTray3D` como rolador manual único), aba `Visual & Token`, suporte a `?importCharacter=<id>`, seletor `Auto`/`Em Jogo (IC)`/`Fora (OOC)`, integração completa do protocolo IC/OOC, segredos em 5 camadas, verificação de autonomia, fila de rolagens múltiplas (`Rolar próximo` e `Rolar todos (N)`) e execução via `executeRollRequest`.

## [2026-12-18] — Etapa 8: Representação Visual de Personagens e Migração Aditiva
- Criado `src/lib/character-visuals.ts` (`CharacterAppearance`, `TokenFraming`, `CharacterVisualProfile`, parser PT-BR `parseAppearanceFromDescription`, `clampTokenFraming`, `buildCharacterImagePrompt`, `prepareUploadedReferenceImage`, `renderFramedStandeeCanvas`, serialização `__visual` nos atributos e `resolveCharacterMapTokenMode`).
- Atualizado `src/components/game/standeeArt.ts` para aplicar paleta/espécie/cabelo/barba/óculos/cicatriz/tapa-olho/chapéu/capuz/aura, incluir hash visual no cache e exportar `renderOriginalPortraitDataUrl`.
- Atualizado `src/components/game/CharacterAvatar.tsx` para enquadrar imagem de referência frente/verso (`standee` ou `medallion`) e cor de anel configurável.
- Criada migração aditiva idempotente `supabase/migrations/20261218000000_rpg_evolution.sql` mantendo RLS intacta.
- Atualizado `src/lib/localWorkspace.ts` (upsert por `id` + `visual`), `src/lib/supabaseWorkspace.ts` (fallback seguro sem `character_data`), `src/lib/solo-engine.ts` (`description` e `visual`), `src/lib/supabaseSolo.ts` (`oocMessageIds` em `__campaignMeta`) e `src/components/workspace/WorkspacePage.tsx` (criação original vs imagem existente + prévia + botão Importar no mapa).
- Criado `src/lib/character-visuals.test.ts` (53/53 testes passando no total).

## [2026-12-18] — Etapas 6 e 7: Catálogo em 8 Categorias (20 CC0) e Pipeline Rascunho→IR→3D Fiel
- Criado `src/lib/asset-library.ts` com 8 categorias especializadas (`furniture`, `floors`, `walls`, `openings`, `lighting`, `decoration`, `vegetation`, `scenario_props`), expondo todos os 20 modelos CC0 de Poly Haven e peças PBR/procedurais com escala `POLYHAVEN_FIT_HEIGHTS`.
- Atualizado `src/lib/map-generation.ts` (`REAL_ASSETS` derivado de `POLYHAVEN_MODELS`) e `src/components/game/Scene3D.tsx` (`fitHeight` realista + `Suspense` em `kind === 'asset'`).
- Criado `src/lib/floorplan-ir.ts` (`FloorplanIR`, decomposição exata de pisos `extractExactFloorRectangles` e compilador `compileFloorplanIRToScene` sem mover cômodos nem inventar móveis).
- Criado `src/lib/sketch-analyzer.ts` com limiar Otsu, canais cromáticos (portas/janelas/objetos), fechamento colinear de vãos de portas em paredes espessas, flood-fill exterior/interior, segmentação de cômodos vs corredores, vetorização de paredes/divisórias e avaliação de fidelidade (`evaluateFloorplanFidelity` + 3 presets de referência).
- Criado `src/lib/sketch-analyzer.test.ts` (49/49 testes passando no total).

## [2026-12-18] — Etapas 4 e 5: Mestre IA (IC/OOC, Autonomia, 5 Camadas) e Motor Multi-Rolagens
- Criado `src/lib/gm-rules-reference.ts` com referência modular concisa de regras por modo de cena (`combat`, `investigation`, `social`, `exploration`) e ambientação.
- Criado `src/lib/gm-protocol.ts` com classificação IC vs OOC (`classifyPlayerInput`), detecção de presunção de postura/decisão/ação do jogador (`detectAutonomyViolations`), filtragem em 5 camadas de conhecimento/segredos (`filterKnowledgeForPlayer`, `extractLockedSecretTerms`, `sanitizeSecretLeaks`, `unlockMatchingSecrets`) e geração de contexto estruturado.
- Criado `src/lib/roll-engine.ts` para interpretação multi-ação/multi-ataque (`interpretActionRolls`), checagem de munição e economia de ações configurável (`CampaignRulesConfig`), cálculo de modificadores da ficha, suporte a fórmulas variadas (`d20`, `2d6`, `d100`, etc.) e execução determinística com exibição completa vs DT/CD (`executeRollQueue`, `formatRollOutcomeBreakdown`).
- Atualizado `supabase/functions/ai-router/index.ts` com `task: 'ooc'`, filtragem server-side `redactionTerms`, suporte multimodal (`imageDataUrl` em Gemini mantendo modelo free) e `MAX_BODY_BYTES = 500_000`.
- Atualizado `src/lib/ai-client.ts`, `src/lib/solo-engine.ts`, `src/lib/solo-storage.ts` e `src/lib/supabaseSolo.ts` preservando compatibilidade JSONB (`__campaignMeta`, `__queue`, `__outcome`).
- Criados `src/lib/gm-protocol.test.ts` e `src/lib/roll-engine.test.ts` (45/45 testes passando no total).

## [2026-12-18] — Etapa 3: Progressão de Nível e Distribuição de Pontos
- Criado `src/lib/progression.ts` com regra configurável (`DEFAULT_PROGRESSION_CONFIG`: 2 pts/nível, marco a cada 5 níveis, XP por nível, limites de atributo), concessão idempotente via `grantedLevels`, validação de gasto/reembolso (`allocateAttributePoint`), recálculo de derivados (`recalculateDerivedStats`) e histórico de evolução.
- Integrado em `solo-engine.ts` (alinhamento do agente inicial à classe `Investigador` + inicialização da progressão), `solo-storage.ts`, `supabaseSolo.ts` e `SoloPage.tsx` (barra de XP, pontos disponíveis, histórico, configuração e validação na ficha).
- Criado `src/lib/progression.test.ts` (5 testes unitários).

## [2026-12-18] — Etapa 2: Movimentação Relativa à Câmera e Orientação
- Criado `src/lib/camera-movement.ts` com projeção ortonormal no plano XZ (`computeCameraGroundBasis`), fallback para visão vertical (top-down), normalização diagonal (`computeRelativeMoveVector`) e interpolação angular pelo menor arco (`smoothAngleLerp`).
- Atualizado `src/components/game/Scene3D.tsx` com `CameraBasisSync` e `CameraKeyboard` multi-tecla frame-rate independent.
- Atualizado `src/components/solo/SoloPage.tsx` para mover jogador e NPCs selecionados via `WASD`/setas/D-pad relativos à câmera atual.
- Criado `src/lib/camera-movement.test.ts` (6 testes unitários).

## [2026-12-18] — Etapa 1: Auditoria Inicial, Baseline e Memória
- Auditoria completa do repositório (`/home/antigravity/SamuelFerr0/mapa-rpg`) e inspeção visual de `https://mapa-rpg.vercel.app`.
- Baseline validado (`npm ci`, `typecheck`, 26 testes, `vite build`).
- Criação de `AGENTS.md` e `docs/memory/*`.
