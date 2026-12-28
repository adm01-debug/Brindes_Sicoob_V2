# EDG-32 — `verify-email` confirma e-mail de qualquer conta pelo UUID

- Origem: Segurança / auth (Edge Functions e integrações)
- Status auditoria: ORFA | Prioridade: P1 | Esforco: P
- Impacto no negocio: brecha que permite ativar contas sem posse do e-mail.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

despublicar e remover; a confirmação nativa do Supabase Auth já cobre o caso.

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

- PARCIAL (02/12/2026, reconferido em 23/12). A brecha de seguranca que esta ficha descrevia **nao
  existe mais no codigo**: `supabase/functions/verify-email/index.ts` tem 27
  linhas e todo metodo que nao e `OPTIONS` responde `410 endpoint_desativado`.
  Nao ha `auth.admin.getUserById` nem `email_confirm` no arquivo. Ninguem ativa
  conta por esse endpoint hoje; o risco foi fechado em commit anterior e a
  ficha ficou velha.
- O que sobra e endpoint morto ocupando vaga, e isso tem custo: o projeto esta
  no teto de edge functions do plano (deploy de 01/12 falhou com
  `402 entitlement_required / function.max_count`, run 46771480555) e restaram
  2 vagas.
- Medicao em producao (02/12/2026, por ping):
  - `verify-email` ................... 200 ao ping; e o ping nao distingue
    versao inerte de versao vulneravel, porque `OPTIONS` responde 200 nas
    duas. Entao invoquei de verdade (02/12/2026, POST com UUID zerado, que
    nao ativa conta de ninguem): resposta **410 `endpoint_desativado`**. A
    versao SERVINDO em producao e a inerte, nao so a do repositorio. Isso
    fecha a duvida: despublicar aqui libera vaga, nao corrige brecha.
  - `migrate-helper` ................. 404 (ja fora)
  - `generate-mockup-nanobanana` ..... 404 (ja fora)
  - `cleanup-novelties`, `product-webhook`, `quote-public-view` ... 404 (01/12)
  Chamadores de `verify-email` fora da propria pasta: so
  `supabase/functions/_shared/edge-authz-manifest.ts` e
  `scripts/check-edge-structured-logging.mjs` — contabilidade de contrato, nao
  invocacao. Nenhum arquivo de `src/` ou `e2e/` a chama.
- Entregue: as seis entraram na lista `INERTES` de
  `.github/workflows/despublicar-funcoes-inertes.yml`. As cinco que ja respondem
  404 ficam ali de proposito — o passo pula resposta inesperada, entao a
  execucao e idempotente, serve de conferencia e impede que uma delas volte
  publicada sem ninguem notar.
- Falta: o despacho com `DESPUBLICAR` e `simular=n`. E mudanca de perimetro de
  producao e fica com o dono.

## Revisao de 23/12

Uma correcao anterior desta sessao marcou a ficha como PRONTO por engano. **Revertido para
PARCIAL**, com a distincao que a ficha ja fazia:

- **Brecha de seguranca: FECHADA.** `supabase/functions/verify-email/index.ts` responde
  `410 endpoint_desativado` a qualquer metodo diferente de `OPTIONS`; a medicao de 02/12
  invocou a versao em producao com UUID zerado e recebeu 410 — a versao servindo e a inerte.
- **Endpoint morto: AINDA PUBLICADO.** Ocupa uma das vagas de edge function, e o projeto esta
  no teto (`402 function.max_count`). Despublicar libera vaga; nao corrige brecha.

Falta apenas o disparo do workflow `despublicar-funcoes-inertes.yml` com `simular=n`. E mudanca
de perimetro de producao — fica com o dono, como a ficha ja registrava.

## Achado de 24/12/2026 — a lista de "inertes" tinha DUAS funções vivas

Conferido por `curl` contra a produção (`cfmzkthhgliqelozlmwu`) e por leitura do código:

| Função | OPTIONS | Veredito |
|---|---|---|
| `verify-email` | 200 | inerte: `index.ts:13-25` responde 410 a qualquer método |
| `migrate-helper`, `generate-mockup-nanobanana`, `cleanup-novelties`, `product-webhook`, `quote-public-view` | 404 | já removidas |
| `quote-sync` | 410 | inerte: pasta não existe mais no repositório |
| **`cleanup-notifications`** | 200 | **VIVA** — cron semanal `23 3 * * 0` (`20261218240000_*:110` → `run_cleanup_notifications()` → `dispatch_internal_edge`) |
| **`sicoob-artwork-register`** | 200 | **VIVA** — chamada por `sicoob-document-ingest/index.ts:192` e exigida pelo banco (`p_identity_snapshot->>'verifier'`) |

**Corrigido.** As duas saíram da lista `INERTES` de
`.github/workflows/despublicar-funcoes-inertes.yml`, e entrou o passo
"Recusar lista com função viva", que aborta a execução quando algum nome listado tem
pasta no repositório sem responder 410 no código ou continua referenciado fora de
si mesmo e do manifesto de autorização. Testado nos dois sentidos: a guarda barra
`cleanup-notifications` e `sicoob-artwork-register`, e aprova as sete inertes.
`actionlint` no arquivo: exit 0.

**O que continua pendente** é só o disparo com `simular=n`, que exige o secret
`SUPABASE_ACCESS_TOKEN` (em rotação) e roda em `refs/heads/main`. Liberar as 4 vagas
destrava o teto `402 function.max_count`, que hoje impede todo deploy novo de edge
function do ecossistema.

## Fechado em 2026-12-24 — código removido do repositório

A vulnerabilidade nunca esteve no ar: o handler já havia sido substituído por um retorno fixo
`410 endpoint_desativado` (`supabase/functions/verify-email/index.ts`), sem ler `service_role` nem
tocar em `auth.users`. Faltava tirar o resto.

Medido e removido nesta rodada:

1. **Handler**: `git rm -r supabase/functions/verify-email` — o arquivo sai do repositório. A
   confirmação de e-mail passa a existir só no fluxo assinado e de uso único do Supabase Auth.
2. **Manifesto de autorização** (`supabase/functions/_shared/edge-authz-manifest.ts`): entrada
   `"verify-email"` apagada. Gate `check-edge-authorization.mjs` → **114/114 declaradas, exit 0**.
3. **`supabase/config.toml`**: bloco `[functions.verify-email]` removido (apontava para um diretório
   que não existe mais).
4. **Produção**: a função está publicada e responde 410. Quem a despublica é o workflow já existente
   `.github/workflows/despublicar-funcoes-inertes.yml:60,113`, que a lista em `INERTES` — nenhum
   deploy novo a publica porque ela saiu do repositório.

`NÃO VERIFICADO`: a execução do workflow de despublicação (`workflow_dispatch`) exige credencial e
aprovação do dono; o estado publicado só muda quando ele rodar.
