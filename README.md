# Forja de Mapas

RPG solo online com Mestre IA, mapas 3D gerados durante a narrativa, memória de campanha e mesa de dados animada. O jogador usa somente o site e entra por Magic Link; não há aplicativo, Ollama, proxy local ou instalador.

## Recursos

- **Conta e nuvem:** Supabase Auth, PostgreSQL, RLS e Storage privado.
- **IA sem cobrança:** roteador server-side para Gemini, GPT-OSS na Groq, Z.AI, Cloudflare Workers AI, OpenRouter Free e SambaNova Free.
- **Contingência:** WebLLM no navegador quando as nuvens falham; geração procedural de mapas como segurança adicional.
- **Memória:** histórico integral, fatos canônicos, capítulos resumidos, busca lexical e embeddings com `pgvector`.
- **Mapas pela IA:** salas, portas, aberturas, mobília, natureza, iluminação, clima e mais de 35 peças procedurais editáveis.
- **Dados:** qualquer `dN` de 2 a 1000, Fate, percentuais, fórmulas combinadas, vantagem, keep e explosões; mesa 3D animada.
- **Assets próprios:** upload de GLB para o bucket privado da conta, com cópia local de emergência.

## Rodar localmente

```bash
npm install
cp .env.example .env.local
# Preencha VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
npm run dev
```

No Windows, se o PowerShell bloquear `npm.ps1`, use `npm.cmd` em vez de `npm`.

## Validar

```bash
npm run typecheck
npm test
npm run build
```

## Configurar produção

Siga **[docs/SUPABASE.md](docs/SUPABASE.md)**. O documento contém a migração, Magic Link, bucket, deployment da Edge Function, segredos das IAs gratuitas e variáveis da Vercel.

## Estrutura

```text
src/
  components/
    auth/       login obrigatório
    editor/     editor de mapas e upload GLB
    game/       cena 3D, mesa de dados e IA compartilhada
    solo/       campanha com Mestre IA
    workspace/  campanhas, mapas e personagens da conta
  lib/
    ai-client.ts            nuvens + contingência no navegador
    campaign-memory.ts      embeddings e recuperação semântica
    solo-engine.ts          estado, prompts, capítulos e validação do turno
    scene-builder.ts        construção e fallback dos mapas
    map-generation.ts       contrato da IA e catálogo de peças
    dice.ts                 motor de dados e fórmulas
    supabase*.ts            persistência e Storage
supabase/
  functions/ai-router/      roteador FREE-ONLY das IAs
  migrations/               schema, RLS, vetores e Storage
```

## Limites honestos

Nenhuma API gratuita é ilimitada. O projeto não ativa cobrança nem faz fallback pago: ele troca de provedor e, por fim, usa a IA do navegador. Em um dispositivo sem WebGPU, se todas as nuvens estiverem indisponíveis, a ação fica registrada e pode ser tentada novamente; mapas ainda podem ser montados proceduralmente.
