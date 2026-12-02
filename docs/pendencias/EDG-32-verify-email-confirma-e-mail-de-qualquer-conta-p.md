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

- PARCIAL (02/12/2026). A brecha de seguranca que esta ficha descrevia **nao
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
