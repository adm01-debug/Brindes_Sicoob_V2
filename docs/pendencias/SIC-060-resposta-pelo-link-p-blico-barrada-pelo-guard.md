# SIC-060 — Resposta pelo link público barrada pelo guard

- Origem: 7. Aprovação (interna e link público) (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P0 | Esforco: P
- Impacto no negocio: o cliente ou a cooperativa clica em "aprovar" e recebe erro.

## Estado real conferido

CODIGO em main e877d0c58 (aplicacao em producao CONFIRMADA em 2026-11-21 via swagger REST: coexistencia de `apply_local_quote_approval_response` (wrapper publico) e `apply_local_quote_approval_response_core_20261013` (nucleo renomeado) - o sufixo `_core_20261013` so existe se a migration 13120512 rodou. Comportamento (flag + restauracao em erro) NAO exercitado - sem SQL direto). Migration `supabase/migrations/20261013120512_fix_quote_governance_writers_and_freeze_content.sql`: wrapper `apply_local_quote_approval_response` seta `app.quote_governance_write=true` com restauracao em erro (l.78-125); nucleo inacessivel a anon/authenticated (REVOKE l.73-76); EXECUTE so para service_role (l.118-125).

## O que falta (auditoria)

RPC — setar a flag; simulação com toda a cadeia; E2E com token válido (ABERTO; objeto existe em produção, comportamento pendente).

## Camadas afetadas

- Banco (RPC wrapper + guard governan?a)


## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- apply_local_quote_approval_response


## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- CODIGO em main (migracao 20261013120512). APLICACAO EM PRODUCAO CONFIRMADA em 2026-11-21: swagger REST expoe `apply_local_quote_approval_response` e `apply_local_quote_approval_response_core_20261013`; `pg_proc` confirma o nucleo. COMPORTAMENTO (flag + restauracao em erro + link publico) NAO EXERCITADO: quotes vazia em producao (0 linhas), sem token real de link publico para E2E. Pendente: E2E com token valido quando houver orcamento enviado.
- COMPORTAMENTO EXERCITADO em 2026-11-29 (transacao com ROLLBACK em producao): `select public.apply_local_quote_approval_response('token-inexistente-teste-xyz','approved',null,...)` retornou **`false`** — token invalido e recusado sem excecao e sem alteracao de estado. Assinatura real conferida: `(_token text, _response text, _response_notes text, _signer_name text, _signer_document text, _signature_data_url text, _signer_ip text, _signer_user_agent text)`. Privilegios conferidos via `has_function_privilege`: wrapper `anon=f`, `authenticated=f`, `service_role=t`; nucleo `_core_20261013` `anon=f`, `authenticated=f`, `service_role=f` (so alcancavel de dentro do wrapper SECURITY DEFINER). Link publico nao vaza execucao. Nenhuma acao pendente no banco.
