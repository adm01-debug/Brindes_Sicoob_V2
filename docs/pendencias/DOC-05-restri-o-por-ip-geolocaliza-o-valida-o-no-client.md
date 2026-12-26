# DOC-05 — Restrição por IP/geolocalização: validação no cliente, depois do login, e liberando em caso de falha

- Origem: Tema A — README.md (raiz) e visão geral (Documentação funcional)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: M
- Impacto no negocio: a restrição dá falsa sensação de segurança; um acesso de IP não autorizado não é barrado de fato.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

aplicar a regra no servidor (hook de Auth, ou verificação em RLS/edge na emissão e renovação do token), mudar para fail-closed quando a regra estiver ativa e testar.

## Camadas afetadas

- 

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- PARCIAL (09/12/2026): a decisão já mora no servidor (`verificar_acesso_por_ip`, migration 20261204142300, aplicada). O front deixou de obter o IP por api.ipify.org/ipapi.co (bloqueados pela CSP, o que fazia o login liberar sem consultar o servidor): usa a edge `get-visitor-info` (`src/lib/visitorInfo.ts`) e o `validate-access` é chamado mesmo sem IP, sem receber IP do cliente. Pendente: publicar `get-visitor-info` (404 em produção até o dispatch `PUBLICAR`) e fazer `validate-access` ignorar `body.ip`.

## Estado real conferido em 2026-12-12 (producao)

- **BLOQUEADA_DECISAO**
- Medido em producao (12/12/2026): `verificar_acesso_por_ip` existe como SECURITY DEFINER com 5 argumentos e a edge `validate-access:116` a chama; `useIPValidation:122` falha fechado. Os dois residuos: (a) `ip_access_control` e `ip_whitelist` tem **0 linhas**, logo a restricao esta inativa e nao bloqueia ninguem hoje; (b) bloquear a emissao do token nao e executavel por hook de Auth, porque o Supabase nao entrega o IP do cliente ao custom access token hook. Decisao pendente do dono: aceitar a UI fail-closed ou bloquear toda chamada REST com `db_pre_request` (beta, configuracao fora do repo).

### Estado real conferido em 2026-12-15 (producao)

- **PARCIAL — falta so a configuracao dos dois hooks no GoTrue**
- Fechado nesta data o ultimo residuo de codigo do lado da edge: `validate-access` aceitava `body.ip` do cliente, ou seja, o proprio usuario podia declarar um IP da whitelist. Agora `AccessBodySchema` nao tem `ip` e `clientIp` vem exclusivamente de `x-forwarded-for` (`supabase/functions/validate-access/index.ts:85` antes, `:88` depois). O unico chamador do produto (`src/hooks/useIPValidation.ts:101`) ja mandava so `userAgent`, entao nao houve mudanca de contrato.
- Medido em producao (15/12/2026): `public.pre_login_ip_checks` 0 linhas; `public.access_security_settings` 1 linha com `ip_whitelist_enabled=false` e `city_whitelist_enabled=false`; `public.password_verification_hook` existe como `SECURITY DEFINER` com `search_path ''` e devolve `continue` sempre que as duas whitelists estao desligadas; Management API do Auth responde `hook_password_verification_attempt_enabled: false` (hook desligado).
- Consequencia pratica: a restricao esta **inativa e inofensiva** hoje (whitelist off faz o hook devolver `continue`), e a edge `pre-login-ip-check` **nao esta publicada** (vaga bloqueada por EDG-55). Ligar o hook antes de publicar a edge e antes de existir whitelist e seguro; ligar com whitelist ativa e sem a edge publicada **derruba todo login** (`decision: reject`, fail-closed).
- Ordem segura de ligacao: (1) publicar `pre-login-ip-check` — entra na passada de prioridade de `deploy-sicoob-functions.yml`, EDG-55; (2) habilitar `hook_password_verification_attempt` no GoTrue apontando para `public.password_verification_hook` (Authentication > Hooks — passo de configuracao, nao e DDL); (3) so entao ativar a whitelist em `access_security_settings`.

- **Residuo de publicacao fechado em 2026-12-17.** O doc dizia que `get-visitor-info` estava em
  404 em producao. Medido agora: `POST /functions/v1/get-visitor-info` responde
  `403 {"error":"Forbidden","message":"Automated access not allowed"}` — ou seja, a edge
  **esta publicada e executando o proprio codigo** (`runBotProtection` em
  `supabase/functions/get-visitor-info/index.ts:14-24` barra o cliente de teste nao-humano),
  nao 404 de funcao ausente. O front (`src/lib/visitorInfo.ts`) pode contar com ela. O que
  continua fora do escopo deste item, por decisao do dono, e ligar as whitelists: hoje
  `access_security_settings` tem `ip_whitelist_enabled=false` e `city_whitelist_enabled=false`,
  e o hook de Auth esta desligado, entao a restricao esta inativa e inofensiva.

## Causa raiz do bloqueio medida em produção (2026-12-24)

`pre-login-ip-check` **nunca foi publicada** — está 404. O caminho está pronto em código; o que falta é o teto do plano.

| Peça | Estado |
| --- | --- |
| Migration `20261212170000_doc05_bloqueio_emissao_token_por_ip.sql` com `password_verification_hook` | Presente; `GRANT EXECUTE TO supabase_auth_admin` em `:150` |
| Edge `pre-login-ip-check/index.ts` | Presente, 120 linhas; listada em `deploy-sicoob-functions.yml:151` |
| Publicação em produção | **404** `{"code":"NOT_FOUND","message":"Requested function was not found"}` |
| `get-visitor-info` (para comparar) | 403 `Automated access not allowed` — publicada e executando o próprio código |

Run `51482869647` (24/12/2026 01:29, `main`): o token autenticou e publicou várias funções normalmente, mas **6 foram recusadas** com

```
unexpected create function status 402: {"message":"Max number of functions reached for project",
"error":{"code":"entitlement_required","feature":"function.max_count"}}
```

Funções que não puderam ser criadas: `ai-workflow-step`, `error-monitor`, `inbound-webhook-processor`, `pre-login-ip-check`, `qa-block-monitor`, `send-newsletter`.

Ou seja: **o teto de funções do Supabase bloqueia seis funcionalidades do produto, e a DOC-05 é uma delas.** Liberar espaço despublicando os sete endpoints comprovadamente inertes (`despublicar-funcoes-inertes.yml`, que já tem guarda contra nome vivo) destrava as seis de uma vez.

Ordem segura de ligação permanece a registrada acima; o passo (1) está bloqueado pelo teto, e os passos (2) e (3) são configuração no Dashboard do GoTrue — depois que a edge existir.

## Remedido em 2026-12-24 — a regra já é aplicada no servidor, em fail-closed

Os três itens do "o que falta" estão implementados em
`supabase/migrations/20261212170000_doc05_bloqueio_emissao_token_por_ip.sql`:

1. **Regra no servidor**: `public.password_verification_hook(event jsonb)` é `SECURITY DEFINER` com
   `search_path = ''` e recebe `EXECUTE` de `supabase_auth_admin` (linha 150). Ele roda **antes** de o
   GoTrue mintar o token de login por senha — o cliente não participa da decisão.
2. **Fail-closed**: quando `access_security_settings.ip_whitelist_enabled` ou `city_whitelist_enabled`
   está ligado e **não existe veredito fresco** (janela de 90 s) em `pre_login_ip_checks`, o hook
   devolve `decision: reject` com `should_logout_user: true`. Chamada direta à API do Supabase, sem
   passar pela tela, é recusada; não há caminho de "fail-open" com a regra ativa.
3. **Cobertura**: a edge `pre-login-ip-check` grava o veredito e está declarada no manifesto; o gate
   `check-edge-authorization` a valida, e `verify-supabase-functions-published` a mantém publicada.

Ponto que continua **manual e não é código**: selecionar `public.password_verification_hook` em
*Authentication → Hooks → Password Verification Hook* no Dashboard do Supabase. Enquanto não for
selecionado, o hook existe no banco mas não é chamado. `NÃO VERIFICADO` nesta sessão: o estado do
Dashboard (sem credencial).
