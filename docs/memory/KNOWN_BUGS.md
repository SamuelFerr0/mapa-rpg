# KNOWN_BUGS.md — Problemas Identificados na Auditoria

| ID | Módulo | Descrição e Causa Raiz | Status |
|---|---|---|---|
| BUG-01 | Movimentação (`SoloPage.tsx`) | Setas e D-pad aplicam deltas fixos no espaço do mundo `(0,±1)/(±1,0)` ignorando a rotação da câmera; diagonais não são normalizadas. | Resolvido (`camera-movement.ts`, `SoloPage.tsx`) |
| BUG-02 | Câmera (`Scene3D.tsx`) | `CameraKeyboard` não normaliza diagonais e pode degenerar quando `forward.y` aproxima de `±1`. | Resolvido (`CameraBasisSync` + `CameraKeyboard`) |
| BUG-03 | Ficha (`SoloPage.tsx`) | `adjustAttribute` permite alterar atributos livremente sem pool de pontos, sem subida de nível, sem histórico e sem recalcular PV/PE/SAN/CA. | Resolvido (`progression.ts`, `SoloPage.tsx`) |
| BUG-04 | Mestre IA (`solo-engine.ts` / `gm-protocol.ts` / `SoloPage.tsx`) | Sem distinção IC/OOC; sem bloqueio de ações/posturas presumidas; sem cofre de segredos em camadas. | Resolvido (motor, `ai-router` e UI) |
| BUG-05 | Rolagens (`solo-engine.ts` / `roll-engine.ts` / `SoloPage.tsx`) | Múltiplas ações (ex.: "disparar 5 vezes") colapsavam em 1 rolagem; faltava DT/CD e validação determinística. | Resolvido (motor, persistência e UI) |
| BUG-06 | Mapas (`asset-library.ts` / `sketch-analyzer.ts` / `floorplan-ir.ts` / `MapEditor.tsx` / `SoloPage.tsx`) | 15 dos 20 modelos CC0 não eram expostos; upload 2D não reconstruía geometria espacial fiel. | Resolvido (motor, `Scene3D.tsx` e UI) |
| BUG-07 | Personagens (`character-visuals.ts` / `standeeArt.ts` / `CharacterAvatar.tsx` / `WorkspacePage.tsx` / `SoloPage.tsx`) | `SoloPage` não enviava `portrait_url`; `standeeArt` ignorava descrição física; `/characters` não importava para o mapa. | Resolvido (núcleo, `/characters` e `SoloPage`) |
| BUG-08 | Menus (`HomePage`, `SoloPage`, `MapEditor`) | Botões e ações duplicados (ex.: 2 botões Ficha no Solo, 2 barras de dados livres, 2 blocos de upload `.glb` no MapEditor, múltiplos links redundantes na Home). | Resolvido (Etapa 9) |
| ENV-01 | Multiplayer (`/room/*`) | Fluxo multiplayer continua incompleto (fora do escopo de simulação; mantido honesto). | Conhecido / Documentado |
| ENV-02 | Deploy remoto (Vercel / Supabase) | Migração `20261218000000_rpg_evolution.sql`, Edge Function `ai-router` e frontend local ainda não aplicados/publicados em produção; cliente usa fallback JSONB para compatibilidade imediata. | Pendente de deploy manual |
| BUG-09 | world-v3 (`SoloPage.tsx`) | `cameraKeyboardEnabled={false}` no v3 e teclado antigo com limite de ±30 m sem colisão; câmera não acompanhava; clique teletransportava. | Resolvido (WorldRenderer/PlayerController) |
| BUG-10 | world-v3 (`WorldNavigation.ts` / `BuildingRenderer.tsx`) | Colisão só do retângulo externo com porta fixa no centro; paredes por cômodo sem colisão; porta desenhada em local errado (parede interna); piso 0,5 m acima dos pés. | Resolvido (BuildingGeometry + CollisionWorld) |
| BUG-11 | world-v3 (interior) | Entrar numa casa gerava OUTRO prédio por palavras-chave; spawn em cima da parede; saída fixa; fundo preto; luz estourada. | Resolvido (modo interior no mesmo prédio; interior avulso com spawn/saída pela porta) |
| BUG-12 | world-v3 (`PBRMaterialLibrary.ts`) | Nomes de textura errados (`_diff_` x `_diffuse_`, `stone_wall_1k`) davam 404 e material branco. | Resolvido (tabela de arquivos + teste de existência) |
| BUG-13 | world-v3 (`SettlementPlanner.ts`) | Lotes sorteados menores que as casas e anel de fallback colocavam casas sobre ruas. | Resolvido (pegada real, clearance a todas as ruas, sem anel) |
| BUG-14 | world-v3 (`TerrainRenderer.tsx`) | Shader usava a cor como proxy de declive e pintava o chão todo de rocha cinza. | Resolvido (declive pela normal) — confirmar visualmente |
| VIS-01 | world-v3 (natureza) | Sem árvores vivas, grama e props de rua; vegetação clonada sem instanciar. | Pendente |
| BUG-15 | world-v3 (`WorldRenderer.tsx`) | `LIGHT_EMITTING_ASSETS` comparava ids em minúsculas com ids do registro em maiúsculas (`Lantern_01`, `Chandelier_01`): lampiões e lustres nunca acendiam. | Resolvido (comparação sem diferenciar maiúsculas) |
