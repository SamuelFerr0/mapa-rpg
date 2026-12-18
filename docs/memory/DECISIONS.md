# DECISIONS.md — Decisões Técnicas e Arquiteturais

1. **Compatibilidade retroativa de banco (JSONB-first + migração aditiva)**
   - Manter `20261211000000_rpg_cloud.sql` intacta e criar `20261218000000_rpg_evolution.sql` de forma idempotente.
   - Persistir progressão, regras da campanha, fila `pendingRolls`, camada de conhecimento/segredos e perfil visual dentro de `solo_campaigns.character_data` e `solo_campaigns.pending_roll` para funcionar imediatamente mesmo antes da aplicação manual da nova migração no Supabase remoto.

2. **Movimentação relativa à câmera no plano XZ**
   - Projetar `camera.getWorldDirection` no plano XZ (com fallback pelo vetor `up` da câmera em visão top-down) e normalizar o vetor de entrada `(forward, right)` antes de escalar pela velocidade.
   - Manter `rotationY = Math.atan2(dx, dz)` para coincidir com a orientação frontal `+Z` de `CharacterAvatar.tsx`.

3. **Progressão configurável sem regra rígida inventada**
   - Como `rpg-system.ts` define atributos base (0..4 inicial) e perícias (+0/+2/+5/+10), mas não define regra de pontos por nível, adotou-se configuração flexível por campanha (`DEFAULT_PROGRESSION_CONFIG`: 2 pts/nível, marco a cada 5 níveis +1, max atributo 10, editável pelo jogador/mestre) com controle idempotente via `grantedLevels`.

4. **Mestre IA em camadas + economia de tokens**
   - Separar mensagens OOC do fluxo IC (OOC não altera mapa, HP, posição ou inventário).
   - Filtrar segredos em 5 camadas antes de montar o prompt (`world_truth`, `gm_secret`, `character_known`, `player_known`, `discovered`) e reforçar redação de `redactionTerms` no backend `ai-router` (sem enviar segredos fechados ao LLM narrativo).
   - Separar interpretação da ação (IA/analisador) da rolagem determinística (`dice.ts` + `roll-engine.ts`).

5. **Rascunho → Mapa 3D via Visão Computacional determinística + IR Espacial (`FloorplanIR`)**
   - Em vez de depender de redes pesadas ou chamadas pagas, extrair grade espacial, segmentar cômodos/corredores, paredes, divisórias, portas, janelas e objetos diretamente da imagem para `FloorplanIR`, compilando para `SceneObject[]` sem deslocar salas nem inventar elementos.

6. **Representação visual alinhada ao motor 2.5D atual**
   - O projeto usa standees 2.5D (`CharacterAvatar.tsx`) e mapas 3D em diorama. Não criar modelos 3D completos de corpo inteiro; aprimorar standee frente/verso procedural parametrizado por descrição física + pipeline de imagem de referência com enquadramento ajustável.

7. **Reorganização contextual da UI e eliminação de controles duplicados**
   - `HomePage.tsx` mantém 5 destinos únicos e status honesto do multiplayer.
   - `MapEditor.tsx` agrupa ferramentas em 4 abas contextuais (`Biblioteca`, `Rascunho`, `IA / Base`, `Cena`), evitando dois blocos de upload `.glb`.
   - `SoloPage.tsx` concentra ações nos dropdowns `Mapa` e `Mestre`, transforma o card HUD do personagem no atalho principal da Ficha (eliminando o botão duplicado) e adota o `DiceTray3D` como único rolador manual no rodapé.

