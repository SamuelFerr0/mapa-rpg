# Como configurar o Supabase (passo a passo)

## Pré-requisito
Você já tem um projeto no Supabase (`SamuelFerro's Project`, ambiente Production).

---

## 1. Criar as tabelas

No painel do Supabase, vá em **SQL Editor** (lado esquerdo, ícone de documento com `</>`):

1. Cole todo o conteúdo do arquivo `supabase_schema.sql`
2. Clique em **Run**

Você deve ver `Success. No rows returned` nas tabelas e políticas.

Confirme que as tabelas foram criadas em **Table Editor** → deve aparecer `maps` e `map_objects`.

---

## 2. Habilitar Realtime (movimento ao vivo entre jogadores)

No painel esquerdo, vá em **Realtime**:

1. Clique em **"Set up realtime for me"**
2. Ou vá em **Realtime → Tables** e ative as tabelas:
   - `maps`
   - `map_objects`

Isso permite que quando um jogador move um objeto, os outros vejam ao vivo.

---

## 3. Configurar políticas de acesso

No painel esquerdo, vá em **Policies**:

Você deve ver as políticas criadas automaticamente pelo SQL:
- `maps_public_read`
- `maps_owner_manage`
- `map_objects_public_read`
- `map_objects_owner_manage`

Se não aparecer, re-execute o SQL do passo 1.

---

## 4. Obter URL e Chave Anônima

No painel do Supabase, vá em **Settings → API** (ícone de engrenagem → API):

Copie:
- **Project URL** → ex: `https://xyz.supabase.co`
- **anon public** key → ex: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`

---

## 5. Configurar no site

Crie um arquivo `.env` na raiz do projeto (`E:\siterpg\.env`):

```env
VITE_SUPABASE_URL=https://seu-projeto.supabase.co
VITE_SUPABASE_ANON_KEY=sua-chave-anonima-aqui
```

Reinicie o servidor de desenvolvimento (`npm run dev`) para ler as novas variáveis.

---

## 6. Testar

No site:
1. Abra o editor de mapas (`/editor`)
2. Se o Supabase estiver configurado, você verá opção de salvar na nuvem
3. Crie um mapa, adicione objetos e clique em **Salvar mapa**
4. Abra o mesmo mapa em outra janela/navegador para ver se sincroniza

---

## Solução de problemas

| Problema | Solução |
|----------|---------|
| `Supabase não configurado` | Crie o arquivo `.env` com URL e ANON KEY |
| Tabelas não aparecem | Re-execute o `supabase_schema.sql` no SQL Editor |
| Realtime não funciona | Ative as tabelas `maps` e `map_objects` em Realtime |
| Erro de policy | Verifique em Policies se as 4 políticas existem |

---

## Se não quiser usar Supabase agora

O site funciona 100% local (localStorage) sem Supabase. Basta não criar o arquivo `.env`. O editor salva e carrega mapas no navegador normalmente.
