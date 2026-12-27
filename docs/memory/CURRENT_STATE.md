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

## Atualização 2026-12-20 — world-v3 jogável
- **Geometria única** (`architecture/BuildingGeometry.ts`): paredes com vãos reais (porta de entrada na frente, interiores ligados por portas, janelas), pisos por andar, escadas e oitões. O renderer desenha e a colisão testa EXATAMENTE as mesmas peças (`core/CollisionWorld.ts`, `core/WorldNavigation.ts`). Altura do jogador = terreno, degraus da porta, piso do andar ou rampa da escada.
- **Jogador** (`rendering/WorldRenderer.tsx`): WASD/setas relativos à câmera (Shift corre; ignora campos de texto), clique no chão = andar até o ponto (sem teletransporte), câmera acompanha por delta, posição reportada ao `SoloPage` só ao parar ou a cada 500 ms. Rapier removido do v3.
- **Entrar na casa** sem trocar de local: ao cruzar a porta o telhado e os andares acima somem, paredes entre a câmera e o jogador ficam translúcidas, luz externa cai e as luminárias do prédio acendem. Interior avulso (criado pelo Mestre) nasce dentro, com saída pela porta.
- **Vila**: `SettlementPlanner` usa a pegada real (`planBuildingFootprint`), mede distância a TODAS as ruas e à praça, sem anel de fallback (cria ramais; o que não couber é omitido). Garante taverna, ferraria e capela; ferreiro/taverneiro/sacerdote e aldeões (`npcs`).
- **Materiais**: tabela `POLYHAVEN_TEXTURE_FILES` com os nomes reais (corrige 404/material branco); chão do terreno sem a dessaturação que o deixava cinza (declive agora pela normal).
- **Salvar**: `SoloPage` salva no máximo 1×/s quando só a posição muda (antes serializava a campanha com o mundo a cada passo); teclado antigo (±30 m, sem colisão) desligado no v3.
- **Laboratório**: nova função de prédio `laboratory` (cômodos: laboratório, amostras, depósito, câmara fria), estilo contemporâneo com piso de laboratório; mobília agora encostada nas paredes.
- **Testes**: `world-v3.gameplay.test.ts` (porta atravessável, parede bloqueia, salas alcançáveis, escada, vila fora das ruas, interior avulso, arquivos de textura/modelo existem).

## Atualização 2026-12-27 — Vegetação CC0 instanciada, Vila Viking na Neve e correção de sobreposição
- **Assets CC0 reais (Poly Haven)**: 9 modelos adicionados/otimizados (variante única centralizada, Draco + WebP 512px, todos < 950 KB): `fir_sapling`, `pine_sapling_small`, `island_tree_02`, `shrub_01`, `shrub_02`, `grass_medium_01`, `grass_medium_02`, `tree_stump_01` e `stone_fire_pit`. `public/assets` = `27M` (nenhum arquivo > 2 MB). Registrados em `AssetRegistry.ts` e `ASSET_LICENSES.md`.
- **Vegetação & grama instanciadas** (`ProceduralVegetation.tsx`, `VegetationGenerator.ts`): `InstancedGltfAssetGroup` extrai sub-malhas dos `.glb` para `THREE.InstancedMesh` (alphaTest, ancoragem no solo, frost tint na neve) e substitui as árvores pirulito; grama em tufos cruzados cônicos com vento GPU seguindo o jogador (esparsa e fria em bioma `snowy`).
- **Vila Viking na Neve** (`WorldInterpreter.ts`, `HeightmapGenerator.ts`, `TerrainChunkGenerator.ts`, `TerrainRenderer.tsx`, `BuildingRenderer.tsx`, `ProceduralProps.tsx`): detecção nórdica/viking (`snowy`, estilo `rural`, nomes nórdicos, fogueira central `stone_fire_pit`), bacia suave central em biomas `snowy`/`mountainous`/`rocky` (antes picos de 15 m no centro impediam 100% dos lotes), neve clara sem tint marrom/cinza escuro e telhados nevados (`snow_02`).
- **Correção de sobreposição / Mansão** (`SoloPage.tsx`, `WorldEngine.ts`, `SettlementPlanner.ts`): `mansão`/`taverna`/`ferraria`/`igreja` não forçam mais `scope = 'interior'` em cenas externas; `isInterior` limitado a 1 prédio (sem empilhar tudo em `0, 0`); `rural_house` filtrado em cenas de mansão/laboratório; folga OBB entre prédios = `4.2 m`.
- **Verificação**: `npm run typecheck` OK, `npm test` (14 arquivos, 80 testes) OK, `npm run build` OK.

## Atualização 2026-12-27 (b) — Cidades variadas, ferraria própria e identidade por prédio
- **Planejamento urbano** (`WorldInterpreter.ts`, `world-plan-client.ts`, `WorldEngine.ts`, `SettlementPlanner.ts`, `RoadGenerator.ts`): `cidade`/`town` agora gera mix real (`tavern`, `smithy`, `church`, `shop`, `guardhouse`/`tower`, `warehouse` e sobrados de 2 andares com estilos variados), praça maior (`18×18 m`), ruas principais de paralelepípedo (`cobblestone_floor_04`) e NPCs `Mercador`/`Feirante`/`Guarda`/`Vigia`.
- **Ferraria e identidade arquitetônica** (`BuildingGenerator.ts`, `BuildingRenderer.tsx`, `FloorPlanGenerator.ts`, `ProceduralProps.tsx`): `building.exteriorProps` finalmente é renderizado (e `'Barrel_03'` corrigido para `'barrel_03'`). `smithy` ganhou alpendre aberto lateral, fornalha de pedra acesa (`proc:forge_hearth` com luz quente), bigorna (`proc:anvil`), suporte de armas (`proc:weapon_rack`), tina de têmpera e chaminé larga. `shop` ganhou toldo listrado; `tavern`, lanterna acesa e barril de vinho; `church`, vitral e cruz; `tower`/`guardhouse`, ameias e estandarte; `warehouse`, portão largo. Interiores de `shop`, `guardhouse`, `tower`, `warehouse`, `clinic`, `prison` e `office` conectados ao `InteriorFurnisher`.
- **Praça urbana e mercado** (`PropGenerator.ts`): `proc:fountain` + `proc:notice_board` + até 4 `proc:market_stall` em cidades.
- **Verificação**: `npm run typecheck` OK, `npm test` (14 arquivos, 82 testes) OK, `npm run build` OK.

## Atualização 2026-12-27 (c) — Banco de Assets/Prefabs, Landmarks, Rios Escavados, Templates Urbanos e IBL
- **Fase 1 (Banco & CDN CC0)**: migração idempotente `supabase/migrations/20261227000000_world_assets_and_prefabs.sql` (`world_asset_catalog`, `world_prefabs`, bucket público `world-assets`, RLS ativo); script `scripts/sync-cc0-assets.mjs` (API pública Poly Haven, `User-Agent` único); `resolveAssetUrl()` em `AssetRegistry.ts` com fallback local.
- **Fase 2 (Prefabs/Landmarks)**: `PrefabDefinition.schema.ts`, `PrefabLibrary.ts` (9 prefabs) e `LandmarkPlacer.ts` posicionando automaticamente pontes (`proc:stone_bridge`), muralha + portão (`proc:city_wall_segment` / `proc:city_gate`), moinho com pás animadas (`proc:windmill`), cemitério (`proc:cemetery`), cais + barco (`proc:wooden_pier`), acampamento (`proc:wilderness_camp`) e círculo de pedras (`proc:stone_circle`).
- **Fase 3 (Malhas Urbanas)**: `cityTemplates.ts` (`crossroads_market`, `walled_ring`, `coastal_port`) integrado ao `SettlementPlanner.ts` para `isTown`.
- **Fase 4 (Rios escavados & IBL)**: modificador `channel` em `LocationDefinition.schema.ts` e `TerrainField.ts` escavando o leito dos rios antes do planejamento; `<Environment>`/`<Lightformer>` procedural em `WorldRenderer.tsx` (sem download externo).
- **Fase 5 (POIs interativos)**: rótulos HTML discretos em prédios especiais e landmarks em `WorldRenderer.tsx`; clique em landmarks preenche ação de exame no chat do Mestre em `SoloPage.tsx`.
- **Verificação**: `npm run typecheck` OK, `npm test` (14 arquivos, 84 testes) OK, `npm run build` OK.



