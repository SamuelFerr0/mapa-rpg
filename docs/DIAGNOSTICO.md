# Diagnóstico técnico do Forja de Mapas

Este documento é um handoff para outra IA ou desenvolvedor. Não contém segredos. Não compartilhe chaves, tokens de sessão ou senhas no chat.

## Estado atual e arquitetura

- Frontend: React 18, TypeScript, Vite, React Router, Three.js, React Three Fiber e Zustand.
- Hospedagem: Vercel.
- Backend: Supabase Auth, Postgres, RLS, Storage e Edge Functions.
- Login: `signInWithOtp` por Magic Link, sem senha.
- Migração: `supabase/migrations/20261211000000_rpg_cloud.sql`.
- Função: `supabase/functions/ai-router/index.ts`.
- Banco e Storage: RLS obrigatório; não desativar para “resolver” erros.
- Cache local: `localStorage` para campanha ativa e IndexedDB para cópia temporária de GLBs.

## Variáveis da Vercel

Apenas estas variáveis são esperadas no frontend:

```text
VITE_SUPABASE_URL=https://PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_...
```

O nome da segunda variável é legado, mas o valor recomendado é uma chave `sb_publishable_...`. A antiga anon JWT também funciona durante a transição. Não colocar chaves de IA, `service_role` ou `SUPABASE_SECRET_KEYS` na Vercel.

## Roteador de IA

A função exige usuário autenticado e tenta provedores FREE-ONLY na ordem configurada em `AI_PROVIDER_ORDER`:

1. Gemini — `gemini-2.5-flash`, embedding `gemini-embedding-001`;
2. Groq — `openai/gpt-oss-120b`;
3. Z.AI — `glm-4.7-flash`;
4. Cloudflare — `@cf/openai/gpt-oss-120b`;
5. OpenRouter — `openrouter/free`;
6. SambaNova — `gpt-oss-120b`, experimental.

Se todas falharem, `src/lib/ai-client.ts` usa WebLLM no navegador. WebLLM exige WebGPU. Portanto, um erro de WebGPU é normalmente o **segundo erro**: primeiro a chamada da nuvem falhou.

Secrets esperados na Edge Function:

```text
GEMINI_API_KEY
GEMINI_MODEL
GEMINI_EMBEDDING_MODEL
GROQ_API_KEY
GROQ_MODEL
ZAI_API_KEY
ZAI_MODEL
CLOUDFLARE_ACCOUNT_ID
CLOUDFLARE_API_TOKEN
CLOUDFLARE_MODEL
OPENROUTER_API_KEY
OPENROUTER_MODEL
SAMBANOVA_API_KEY
SAMBANOVA_MODEL
AI_PROVIDER_ORDER
```

`SUPABASE_PUBLISHABLE_KEYS` é injetado como dicionário JSON pela plataforma; a função usa `default` e aceita a antiga `SUPABASE_ANON_KEY`. Não usar `SUPABASE_SERVICE_ROLE_KEY` nem `SUPABASE_SECRET_KEYS`.

## Sintomas relatados

- Todas as nuvens falham e o WebLLM mostra erro de GPU.
- Salvamento de mapas/campanha mostrava apenas “nuvem indisponível”.
- Mapa e site lentos.
- Personagens muito simples.
- Animação dos dados considerada fraca.
- `email rate limit exceeded` após poucos Magic Links.

## Melhorias já aplicadas neste diagnóstico

- `ai-client.ts` agora tenta ler o corpo de erro da Edge Function e mostra status + tentativas por provedor.
- `SoloPage.tsx` possui detalhes separados para erro de IA e erro de persistência.
- `ProceduralMeshes.tsx` compartilha materiais com cache limitado e evita RoundedBox em todas as pequenas peças.
- `Scene3D.tsx` limita luzes reais, DPR e sombras por qualidade.
- `CharacterAvatar.tsx` substitui cilindro+esfera por um avatar articulado e vestido.
- `DiceTray3D.tsx` usa materiais físicos, números nas faces e trajetória com giro/desaceleração.

## O que falta determinar com dados do ambiente

Não é possível afirmar a causa raiz das falhas de IA sem a resposta da função ou seus logs. As causas mais prováveis são:

1. função publicada em versão antiga;
2. sessão/JWT inválido ou Verify JWT bloqueando antes do provedor;
3. função `ai-router` ausente ou nome diferente;
4. Secrets ausentes/digitados incorretamente;
5. modelo indisponível ou fora da cota gratuita;
6. RLS/owner_id diferente no caso do salvamento, não da IA.

### Verificar no Supabase

Abra **Edge Functions → ai-router → Logs** após uma ação. Procure entradas com:

```text
ai_provider_failed
```

O log contém apenas `provider`, `model`, `status` e `code`, sem prompt ou segredo.

Interpretação:

- `401`: chave do provedor ou sessão inválida; identifique se o log é do provedor ou da autenticação;
- `402`: provedor exigindo pagamento/crédito; não pagar, corrigir modelo ou desativar provedor;
- `403`: permissão/chave restrição/modelo bloqueado;
- `404`: função ou modelo inexistente;
- `429`: cota; o próximo provedor deve ser chamado;
- `5xx`: indisponibilidade do provedor;
- `invalid_response`: resposta incompatível com o adapter da função;
- `timeout`: provedor demorou mais que 25 segundos.

Se não houver nenhum `ai_provider_failed`, a requisição provavelmente falhou antes do roteador: JWT, CORS, nome da função, deploy ou rede.

## Salvamento de mapas e campanhas

Arquivos:

- `src/lib/supabaseMaps.ts`;
- `src/lib/supabaseSolo.ts`;
- `src/lib/supabaseWorkspace.ts`;
- `src/lib/supabaseAssets.ts`.

O erro detalhado agora aparece na interface em “Erro ao salvar ou carregar dados”.

Verificar:

1. se a migração completa terminou sem erro;
2. se `maps`, `map_objects`, `solo_campaigns`, `solo_messages`, `solo_rolls`, `solo_memories`, `solo_chapters` e `workspace_characters` existem;
3. se `map_objects` possui `variant`, `material`, `color`, `dimensions`;
4. se `maps.owner_id` é o mesmo UUID do usuário atual;
5. se mapas antigos pertencem a uma conta anônima antiga;
6. se o erro é RLS, chave duplicada, coluna ausente ou permissão.

A migração aceita `maps.owner_id` antigo como `text` usando `::text` nas policies. Não converter/apagar IDs sem antes mapear o usuário correto.

Para mapas de uma conta anônima antiga, é necessário obter o UUID do usuário atual em **Authentication → Users** e atualizar conscientemente apenas os registros que pertencem ao dono. Não executar um update global sem revisar os owner_ids.

## E-mail com limite

O erro `email rate limit exceeded` é do serviço de e-mail do Supabase Auth, não da IA. O limite embutido não é aumentado pelo código. A solução é configurar SMTP próprio gratuito. Ver `docs/SMTP.md`.

Até configurar: parar de solicitar novos links, aguardar a janela de limite e usar o link mais recente que ainda não tenha expirado.

## Performance

Principais riscos originais:

- centenas de CanvasTextures por subpeça;
- RoundedBox para cada perna/ripa;
- muitas pointLights;
- mapas de sombra de 2048 e DPR 1.5;
- WebLLM de aproximadamente 6 MB baixado quando a contingência é acionada.

Já foram aplicados cache de materiais, geometria simples, limite de luzes e ajuste de DPR/sombras. Para avaliar o restante, medir em navegador real com WebGL, não apenas pelo build.

## Testes disponíveis

```bash
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npx.cmd --yes deno@2.4.2 check supabase/functions/ai-router/index.ts
```

A suíte contém 22 testes de dados, mapas e memória.

## O que outra IA precisa solicitar ao usuário

1. Texto exibido em “Diagnóstico da nuvem de IA”.
2. Logs da função após uma ação, ocultando qualquer chave/token.
3. Texto de “Erro ao salvar ou carregar dados”, se houver.
4. Informar se o problema ocorre com mapas novos ou apenas antigos.
5. Confirmar se a função foi atualizada e publicada depois do commit atual.

## Regras para uma correção segura

- Não desativar RLS ou Verify JWT para esconder erros.
- Não adicionar OpenAI pago ou fallback pago.
- Não pedir service_role para o frontend.
- Não recomendar criar outro projeto como primeira solução.
- Não apagar tabelas antigas.
- Não prometer IA ou e-mail ilimitados.
- Não expor prompts, campanhas, chaves ou tokens em logs/documentação.
