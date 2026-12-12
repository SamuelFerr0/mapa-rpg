# Arquitetura do Forja de Mapas

## Visão geral

Aplicação React/TypeScript hospedada na Vercel, com Supabase como backend e um roteador server-side para IAs gratuitas. Não existe aplicativo desktop, Ollama, proxy local ou PowerShell no fluxo do jogador.

```text
React + Three.js (Vercel)
  ├── Supabase Auth — Magic Link obrigatório
  ├── PostgreSQL + RLS + pgvector
  ├── Storage privado — modelos GLB
  ├── Edge Function ai-router — provedores gratuitos
  └── WebLLM — contingência no navegador
```

## Turno do modo solo

1. O jogador envia uma ação.
2. A ação é adicionada ao histórico local e indexada para memória vetorial quando houver Gemini gratuito.
3. `solo-engine.ts` monta um contexto limitado por orçamento:
   - estado canônico e ficha;
   - fatos fixados e memórias relacionadas;
   - capítulos anteriores;
   - rolagens;
   - mensagens recentes;
   - eventos antigos recuperados por embeddings e busca lexical.
4. `ai-client.ts` chama `ai-router`.
5. A função tenta, na ordem configurada: Gemini, Groq/GPT-OSS, Z.AI, Cloudflare, OpenRouter Free e SambaNova. Apenas modelos allowlisted como gratuitos são aceitos.
6. Se todas as nuvens falharem, o WebLLM usa o mesmo prompt no navegador.
7. O JSON do turno é validado e aplicado; ação, narrativa, memórias, ficha e rolagens são persistidas.
8. Se a cena mudar, `map-generation.ts` faz outra chamada. Se ela falhar, `scene-builder.ts` monta um fallback procedural.
9. Blocos antigos de 24 eventos são resumidos em capítulos sem consumir um resumo a cada turno.

## Memória integral

A IA não mantém memória entre requisições. A continuidade pertence ao banco:

- `solo_messages`: cada evento, sem apagar o passado;
- `solo_memories`: fatos canônicos, NPCs, pistas, missões e locais;
- `solo_chapters`: resumos progressivos de blocos antigos;
- `solo_messages.embedding`: vetores de 768 dimensões;
- `match_solo_messages`: recuperação semântica restrita ao dono da campanha.

Guardar tudo não significa enviar tudo em toda chamada. O prompt possui orçamento para memória, capítulos, relevância e eventos recentes, evitando estourar os limites das APIs. Fatos `pinned` têm prioridade.

## IAs gratuitas e segurança

O frontend conhece apenas a URL e a chave pública do Supabase. As chaves de IA ficam nos Secrets da Edge Function.

- Não há OpenAI pago, compra de créditos ou fallback pago.
- OpenRouter aceita somente `openrouter/free` ou `:free`.
- Todos os provedores possuem allowlist de modelos.
- Erros de autenticação, pagamento, cota e disponibilidade passam ao próximo provedor.
- A autenticação da função é validada pelo JWT do Supabase.
- Logs do roteador não incluem prompts nem segredos.

## Mapas

A IA produz uma especificação JSON de alto nível: ambiente, salas, aberturas e objetos. `scene-builder.ts` converte isso em geometria, valida assets e preserva a área inicial.

- Até 160 objetos por cena, sem exigir preenchimento.
- Mais de 35 peças procedurais e cinco modelos GLB locais.
- Clima, neblina, horário e cores de ambiente.
- Fallback determinístico para interior, floresta, ruína e masmorra.
- Mapas continuam editáveis e são salvos na campanha e em `maps/map_objects`.
- Uploads próprios vão para `campaign-assets/<user-id>/<asset>.glb`, privados.

## Dados

`dice.ts` usa WebCrypto com rejection sampling, sem `eval` nas fórmulas. Aceita `d2` a `d1000`, Fate, percentil, vantagem/desvantagem, keep e explosões limitadas. `rollExpression` aceita combinações como `2d6 + 1d4 + 3`.

A mesa 3D representa os tipos tradicionais, percentuais com dois d10, Fate e dados virtuais. O resultado é calculado antes da animação e registrado na campanha.

## Persistência

- Supabase é a fonte principal para usuário autenticado.
- `localStorage` guarda cache da campanha ativa e preferências.
- IndexedDB guarda cópia temporária de GLBs importados.
- Storage privado guarda a versão permanente dos GLBs.
- A sincronização de mensagens, capítulos e rolagens usa IDs estáveis e upserts idempotentes.

## Organização

- `src/lib/ai-client.ts`: contingência e contrato com a função.
- `src/lib/campaign-memory.ts`: indexação e recuperação vetorial.
- `src/lib/solo-engine.ts`: domínio, prompts e parsing da campanha.
- `src/lib/map-generation.ts`: catálogo e chamada da IA de mapas.
- `src/lib/scene-builder.ts`: construção e fallback 3D.
- `src/lib/supabase*.ts`: repositórios de persistência.
- `supabase/functions/ai-router`: roteador FREE-ONLY.
- `supabase/migrations`: schema completo e RLS.

## Limites conhecidos

- Nenhum provedor gratuito é ilimitado; a continuidade usa várias cotas e WebLLM.
- WebLLM exige WebGPU e download inicial do modelo.
- Modelos menores no navegador podem narrar e gerar JSON com menos qualidade.
- A IA monta mapas com geometria/assets disponíveis; não gera malhas GLB novas sob demanda.
- Multiplayer em tempo real continua separado e marcado como incompleto.
