# PENDING_TASKS.md — Checklist de Execução

- [x] Auditoria completa do repositório e inspeção visual de `https://mapa-rpg.vercel.app`
- [x] **ETAPA 1**: `npm ci`, baseline (`typecheck`, `test`, `build`) e criação da memória do projeto
- [x] **ETAPA 2**: Movimentação relativa à câmera, normalização diagonal e orientação suave do personagem
- [x] **ETAPA 3**: Sistema de progressão de nível, distribuição validada de pontos, derivados e histórico
- [x] **ETAPA 4**: Mestre IA (IC/OOC, autonomia do jogador, segredos 5 camadas, competência narrativa — motor, backend e UI concluídos)
- [x] **ETAPA 5**: Sistema de testes, múltiplos ataques, DT/CD e validação mecânica de rolagens (motor, persistência e UI concluídos)
- [x] **ETAPA 6 & 7**: Catálogo em 8 categorias (20 modelos CC0) + pipeline Rascunho→`FloorplanIR`→3D fiel (motor e UI em `MapEditor`/`SoloPage` concluídos)
- [x] **ETAPA 8**: Representação visual dos personagens (imagem fornecida + original procedural) e importação no mapa (aba `Visual & Token` e `?importCharacter=` em `SoloPage` concluídos)
- [x] **ETAPA 9**: Reorganização contextual dos menus e interface (`HomePage`, `SoloPage`, `MapEditor`)
- [x] **ETAPA 10**: Testes de integração fim-a-fim (`src/lib/integration.test.ts`), build de produção e atualização final da memória

## Pendências operacionais e externas
- [ ] Revisar diff local, realizar commit/push e deploy na Vercel para publicar as melhorias em `https://mapa-rpg.vercel.app`.
- [ ] Aplicar a migração aditiva `supabase/migrations/20261218000000_rpg_evolution.sql` e reimplantar a Edge Function `supabase/functions/ai-router/index.ts` no projeto Supabase (incluindo `deno check` em ambiente com Deno instalado).
- [ ] Finalizar o módulo multiplayer (`/room/*`), mantido honestamente como em desenvolvimento.
- [ ] Opcional futuro: integrar geração de imagem por IA para personagens originais caso uma API gratuita compatível passe a existir (atualmente usa standee/retrato procedural via `standeeArt.ts` + construtor de prompt textual gratuito em `character-visuals.ts`).

## world-v3 (2026-12-20)
- [ ] Rodar `npm run typecheck`, `npm test`, `npm run build` e conferir visualmente (casas, escadas, interior, laboratório).
- [ ] Natureza: árvores vivas e grama (baixar CC0 do Poly Haven/ambientCG com licença verificada), instanciação, props de rua (postes, cercas, barris, carroças, poço).
- [ ] Peças procedurais de laboratório (bancadas, tanques, monitores) e luz fluorescente.
- [ ] Atmosfera por horário (neblina, sombra seguindo o jogador, janelas acesas), seletor de qualidade.
- [ ] Migração dos interiores antigos gerados como "local separado" (continuam abrindo como interior avulso).
