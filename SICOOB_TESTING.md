# Módulo Sicoob - Documentação de Usuários de Teste

Este documento descreve as credenciais e configurações para o ambiente de teste do módulo Sicoob.

## Variáveis de Ambiente (Opcionais)

As seguintes variáveis podem ser configuradas no Supabase/Lovable Secrets para sobrescrever os valores padrão:

| Variável | Descrição | Valor Padrão |
|----------|-----------|--------------|
| `SICOOB_TEST_USER_PASSWORD` | Senha comum a todos os usuários de teste | **nenhum — a edge responde 503 sem ela** |
| `SICOOB_TEST_EMAIL_PA` | Email do usuário nível PA | `pa@teste.com` |
| `SICOOB_TEST_EMAIL_SINGULAR` | Email do usuário nível Singular | `singular@teste.com` |
| `SICOOB_TEST_EMAIL_CENTRAL` | Email do usuário nível Central | `central@teste.com` |
| `SICOOB_TEST_EMAIL_GESTOR` | Email do usuário Gestor Comercial | `gestor@teste.com` |

`SICOOB_TEST_USER_PASSWORD` não tem fallback de propósito
(`supabase/functions/sicoob-seed/index.ts:13`): senha conhecida publicada no
repo permitiria redefinir contas depois de um deploy. Configure-a no secret da
edge, nunca no repositório.

## Estrutura de Teste Criada pelo Seed

O comando de seed (`/sicoob-seed`) garante a existência da seguinte topologia:

### 1. Organização
- **Central:** CENTRAL TESTE (Código: 0001) — registrada em `sicoob_centrais`.
- **Singular:** SINGULAR TESTE (Código: 0002) - Vinculada à Central (`cooperativas.central_id`).
- **Posto de Atendimento:** PA TESTE 01 (Código: 01) - Vinculado à Singular.

### 2. Papéis e Permissões
Os papéis seguem o enum `app_role` (hierarquia: dev > gestor_compras > comprador_singular > gerente_pa > comprador_pac) e são gravados em `user_roles` (fonte de verdade) e espelhados em `profiles.role`.
- **gerente_pa** (usuário PA): Acesso restrito aos pedidos do próprio PA.
- **comprador_singular** (usuário Singular): Acesso aos pedidos de todos os PAs vinculados à sua Singular.
- **gestor_compras** (usuário Central): Aprovação de alçada e visão gerencial da Singular. Não existe papel de nível Central no sistema; a Central é apenas organização.
- **supervisor** (usuário Gestor): Gestão comercial Promo Brindes, acesso a todas as cooperativas.

> Os usuários `*_EMAIL_CENTRAL` não recebem papel de Central — esse papel não
> existe no enum. A Central é só organização (`sicoob_centrais`); o usuário
> criado com `SICOOB_TEST_EMAIL_CENTRAL` atua como `gestor_compras` da
> Singular (`supabase/functions/sicoob-seed/index.ts:36-40`).

## Como Recriar o Ambiente

Para resetar ou criar os usuários, use o botão **Recriar usuários de teste fixos** em `/admin/qa/preflight`
(papel dev + segundo fator). Ele chama a Edge Function `sicoob-seed` com a sessão do dev — não é preciso
Service Role Key — e exige a senha `SICOOB_TEST_USER_PASSWORD` configurada na edge (sem ela responde 503).
O seed cria os usuários fixos que não existem e redefine a senha dos que já existem (nenhuma conta é apagada); cada execução fica em
`admin_audit_log` (`sicoob_seed_operation`).
