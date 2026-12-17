# Aumentar o limite de envio de Magic Links

O erro `email rate limit exceeded` vem do serviço de e-mail padrão do Supabase. Ele não é corrigido pelo código e não deve ser contornado com criação de várias contas.

A solução recomendada é configurar um SMTP próprio com plano gratuito. O exemplo abaixo usa Brevo porque permite começar com um remetente verificado; Resend ou outro SMTP também funciona.

## 1. Antes de tudo

- Pare de solicitar novos links temporariamente.
- Se um dos links anteriores ainda não expirou, use o mais recente.
- Não apague usuários nem campanhas.

## 2. Criar o remetente no Brevo

1. Crie uma conta gratuita em [Brevo](https://www.brevo.com/).
2. Abra a área **SMTP & API**.
3. Em **Senders / Remetentes**, adicione o e-mail que será usado como remetente.
4. Abra o e-mail de verificação enviado pelo Brevo e confirme o remetente.
5. Na área SMTP, gere/copie a **SMTP key**. Ela não é a senha normal da conta.

Não contrate plano pago. O volume gratuito fica sujeito às regras atuais do provedor.

## 3. Configurar no Supabase

Abra **Authentication → Emails → SMTP Settings** e ative **Custom SMTP**.

Preencha:

```text
Host: smtp-relay.brevo.com
Port: 587
Username: seu e-mail de login no Brevo
Password: a SMTP key gerada no Brevo
Sender email: o remetente verificado no Brevo
Sender name: Forja de Mapas
```

Se o Dashboard oferecer escolha de segurança, use **STARTTLS/TLS** para a porta 587. Não coloque a SMTP key no GitHub nem na Vercel.

Salve e use a opção de e-mail de teste, se disponível.

## 4. Testar o login

1. Abra o site em janela anônima.
2. Solicite um único Magic Link.
3. Confirme o recebimento e a abertura no mesmo navegador.
4. Verifique os logs de Auth no Supabase se houver falha.

O SMTP próprio remove o gargalo do remetente de teste do Supabase e oferece uma cota maior dentro do plano gratuito do provedor. Ainda podem existir limites antiabuso do Supabase e do provedor de e-mail; não é envio ilimitado.

## Se continuar falhando

- **Sender not verified:** confirme o remetente no Brevo antes de usar.
- **Authentication failed:** use a SMTP key, não a senha normal da conta.
- **TLS error:** confira host, porta 587 e STARTTLS.
- **Magic Link opens invalid/expired:** solicite um novo depois do SMTP estar funcionando e confirme as Redirect URLs.
- **Ainda aparece rate limit:** aguarde a janela anterior e revise os logs; não faça vários envios seguidos.
