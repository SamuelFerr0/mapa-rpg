# Configuração obrigatória do Supabase e das IAs gratuitas

Siga esta ordem. Para o jogador, tudo acontece pelo site. As etapas abaixo são feitas uma única vez por você, como administrador do projeto.

## 1. Criar o projeto gratuito

1. Abra [supabase.com](https://supabase.com) e crie um projeto no plano **Free**.
2. Em **Project Settings → Data API**, copie a **Project URL**.
3. Em **Project Settings → API Keys**, copie somente a chave **publishable/anon public**.
4. Não coloque `service_role`, `secret`, senha do banco ou JWT secret no frontend nem na Vercel como variável `VITE_*`.

No `.env.local` do desenvolvimento e nas variáveis da Vercel:

```env
VITE_SUPABASE_URL=https://SEU_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=SUA_CHAVE_PUBLISHABLE_OU_ANON
```

## 2. Criar tabelas, permissões, memória vetorial e Storage

No Supabase Dashboard, abra **SQL Editor → New query**.

Copie e execute **todo** este arquivo do repositório:

```text
supabase/migrations/20261211000000_rpg_cloud.sql
```

A migração é repetível e cria os recursos ausentes sem apagar dados. Projetos antigos com `maps.owner_id` como `text` também são suportados pelas comparações de RLS com `::text`; não é necessário criar outro projeto nem converter os IDs antigos.

Ela inclui:

- `maps` e `map_objects`;
- `solo_campaigns`, `solo_messages`, `solo_memories`, `solo_chapters` e `solo_rolls`;
- `workspace_characters`;
- embeddings `vector(768)` e a função `match_solo_messages`;
- políticas **Row Level Security** por `owner_id = auth.uid()`;
- bucket privado `campaign-assets` e políticas por pasta do usuário.

Não é necessário criar o bucket manualmente nem torná-lo público. Os GLBs são abertos por URL assinada.

## 3. Ativar o login por e-mail

Em **Authentication → Sign In / Providers**:

- deixe **Email** ativado;
- o login anônimo não é necessário;
- o primeiro Magic Link cria a conta automaticamente.

Em **Authentication → URL Configuration**, configure:

```text
Site URL: https://SEU-DOMINIO-NA-VERCEL.app
Redirect URLs:
https://SEU-DOMINIO-NA-VERCEL.app/solo
http://localhost:5173/solo
```

Se tiver domínio próprio ou preview separado, cadastre essas URLs também. Para uso pessoal, o e-mail padrão do Supabase é suficiente para os primeiros testes, mas possui cota pequena. Se aparecer `email rate limit exceeded`, configure um SMTP gratuito seguindo [docs/SMTP.md](SMTP.md); não é necessário alterar o aplicativo.

## 4. Publicar a função das IAs

O arquivo é:

```text
supabase/functions/ai-router/index.ts
```

### Opção A — Dashboard, sem instalar CLI

1. Abra **Edge Functions**.
2. Crie uma função chamada exatamente `ai-router`.
3. Mantenha **Verify JWT** ativado.
4. Copie o conteúdo de `supabase/functions/ai-router/index.ts` para o editor da função e faça deploy.

### Opção B — Supabase CLI

```bash
supabase login
supabase link --project-ref SEU_PROJECT_REF
supabase functions deploy ai-router
```

A função confere o JWT do usuário e só então chama os provedores. As chaves de IA nunca são enviadas ao React.

Ela aceita tanto a variável atual `SUPABASE_PUBLISHABLE_KEYS` (dicionário JSON injetado pelo Supabase, usando `default`) quanto a antiga `SUPABASE_ANON_KEY`. Os avisos `DEPRECATED` na tela não exigem desativar as chaves antigas durante a transição. Não use `SUPABASE_SERVICE_ROLE_KEY` ou `SUPABASE_SECRET_KEYS` nesta integração.

## 5. Cadastrar as chaves gratuitas

Em **Edge Functions → Secrets**, adicione as chaves dos provedores que quiser usar. Você pode começar com uma, mas **duas ou mais aumentam a continuidade**.

### Recomendado no início

```text
GEMINI_API_KEY=sua_chave_gratuita_do_Google_AI_Studio
GROQ_API_KEY=sua_chave_gratuita_da_Groq
AI_PROVIDER_ORDER=gemini,groq,zai,cloudflare,openrouter,sambanova
GEMINI_MODEL=gemini-2.5-flash
GEMINI_EMBEDDING_MODEL=gemini-embedding-001
GROQ_MODEL=openai/gpt-oss-120b
```

O Gemini também alimenta os embeddings da memória semântica. Sem `GEMINI_API_KEY`, narrativa e mapas continuam com os outros provedores e a memória usa fatos, capítulos e busca lexical.

`APP_ORIGIN` é opcional. Deixe-o de fora durante a configuração inicial para permitir localhost e produção; o acesso continua protegido pelo JWT. Se quiser restringir o CORS depois, configure-o com o domínio exato da Vercel.

### Contingências opcionais

```text
ZAI_API_KEY=sua_chave_ZAI
ZAI_MODEL=glm-4.7-flash

CLOUDFLARE_ACCOUNT_ID=seu_account_id
CLOUDFLARE_API_TOKEN=seu_token_com_permissao_Workers_AI
CLOUDFLARE_MODEL=@cf/openai/gpt-oss-120b

OPENROUTER_API_KEY=sua_chave_OpenRouter
OPENROUTER_MODEL=openrouter/free

SAMBANOVA_API_KEY=sua_chave_SambaNova
SAMBANOVA_MODEL=gpt-oss-120b
```

### Como evitar qualquer cobrança

- Não ative billing/pay-as-you-go nos provedores.
- Não cadastre `OPENAI_API_KEY`; o projeto não usa a API paga da OpenAI.
- Na OpenRouter, use somente `openrouter/free` ou um modelo terminado em `:free`. O backend rejeita qualquer outro valor.
- Na Z.AI, o backend só aceita `glm-4.7-flash` e `glm-4.5-flash`.
- Na Groq, o backend só aceita os modelos gratuitos permitidos no código, incluindo GPT-OSS.
- Na Cloudflare, permaneça no Workers Free e use somente os modelos da allowlist gratuita.
- SambaNova é uma contingência experimental/Preview, não a dependência principal.
- Se um provedor responder `401`, `402`, `403`, `429` ou erro de servidor, a função passa para o próximo. Não há compra nem fallback pago.

As allowlists ficam em `supabase/functions/ai-router/index.ts`. Se um provedor mudar seu catálogo gratuito, atualize somente a allowlist depois de confirmar o preço oficial.

## 6. Configurar a Vercel

No projeto da Vercel, em **Settings → Environment Variables**, cadastre apenas:

```text
VITE_SUPABASE_URL
VITE_SUPABASE_ANON_KEY
```

Não cadastre chaves de IA na Vercel: elas pertencem aos **Secrets da Edge Function no Supabase**.

Faça deploy da branch `master`. O `vercel.json` já define build Vite e rewrites para o React Router.

## 7. Testar depois do deploy

1. Abra o site e entre pelo Magic Link.
2. Crie uma campanha e envie uma ação.
3. Verifique se a IA narrativa respondeu e se um mapa apareceu.
4. Faça uma rolagem `d20`, um `d9` e um `d100`.
5. Recarregue a página e confirme que toda a história voltou.
6. Abra em outro dispositivo e entre com o mesmo e-mail.
7. No Table Editor, confira que a campanha tem seu `owner_id` e que mensagens/mapas/rolagens foram gravados.
8. Se uma nuvem atingir a cota, observe a troca de provedor no indicador da tela. Sem nuvens e com WebGPU, o site oferecerá a contingência do navegador e baixará o modelo na primeira utilização.

## O que mais você precisa fazer fora do Supabase?

1. **Criar as contas gratuitas dos provedores de IA que escolher** e colocar as chaves nos Secrets da função.
2. **Configurar as duas variáveis públicas na Vercel** e fazer deploy.
3. **Usar Chrome ou Edge atualizado com aceleração de hardware** se quiser a contingência local em um dispositivo sem cota disponível.
4. **Não comprar créditos nem vincular cobrança.** O projeto foi bloqueado para modelos gratuitos por allowlist.

## Problemas comuns

### `Invalid JWT` ou erro 401

Confirme que o login terminou, que a URL do Magic Link foi cadastrada e que a função foi publicada como `ai-router` com Verify JWT.

### Erro de tabela/coluna inexistente ou `PGRST`

Execute a migração consolidada inteira. Os SQLs antigos foram removidos do fluxo para evitar configurações parciais.

### `row-level security` ou erro 403

Não desative a RLS. Confirme que o registro tem `owner_id` igual ao usuário autenticado e que as policies da migração foram criadas.

### `must be owner of table objects`

É um erro de propriedade da tabela interna `storage.objects`. A migração atual não executa `ALTER TABLE` nela, pois o RLS já é gerenciado pelo Supabase. Use a versão mais recente do arquivo e execute-a novamente; comandos já aplicados são idempotentes.

### Upload GLB negado

Verifique se o bucket `campaign-assets` existe, continua privado e se as policies de `storage.objects` foram criadas. O caminho sempre começa com o UUID do usuário.

### Todas as nuvens falharam

A campanha e os dados continuam salvos. O site tenta o WebLLM; sem WebGPU, tente outro navegador/dispositivo ou aguarde a cota. Mapas possuem fallback procedural.

### A IA mudou de modelo no meio da história

É o comportamento esperado quando uma cota falha. O estado, as memórias e o histórico pertencem à campanha, não ao modelo.
