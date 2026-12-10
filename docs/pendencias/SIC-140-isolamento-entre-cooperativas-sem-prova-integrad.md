# SIC-140 — Isolamento entre cooperativas sem prova integrada

- Origem: 15. Expansão para segunda cooperativa (Fluxos Sicoob)
- Status auditoria: PARCIAL | Prioridade: P1 | Esforco: M
- Impacto no negocio: a cadeia pedido→aprovação→verba já tem prova automatizada; falta só arte→entrega.

## Estado real conferido

A suíte SQL que o ticket pedia já existe — `scripts/qa/simular-rls-cruzada-sicoob.py` (rotulada
"PLA-T024" no próprio arquivo, por isso nunca foi referenciada aqui). Roda contra PostgreSQL
descartável em contêiner, usa `SET ROLE` por ator (`actor_sql()`) e faz 20+ asserções cobrindo
exatamente a cadeia pedido→aprovação→verba entre duas cooperativas (A e B): gestor/comprador só veem
pedido, itens, histórico e log da própria cooperativa (UUID alheio sempre conta 0); aprovação cruzada
é recusada; verba da outra cooperativa não é lida nem gravável (UPDATE recusado com "permission
denied"); perfil desativado perde acesso na hora; `anon` e usuário sem persona não leem pedido nem
verba; privilégios de função (`EXECUTE`) e contagem de políticas RLS (`pg_policies`) são verificados
diretamente. Está em `.github/workflows/ci.yml:190` e `.github/workflows/sicoob-ci.yml:64` — roda e
é exigida em **toda** PR, incluindo as que fecharam hoje mesmo (lotes 3 e 4 desta varredura).

O que falta é só o segundo item: E2E real com duas cooperativas estendendo a cadeia até arte e entrega
(upload de arte, produção, expedição) — essas camadas não têm fixture SQL equivalente e dependem do
ambiente de homologação segregado do PLA-T005 (decisão de infraestrutura do dono).

## O que falta (auditoria)

E2E com duas cooperativas reais cobrindo arte→entrega — depende do ambiente segregado de PLA-T005.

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

- NAO INICIADO
- PARCIAL em 2026-12-10: a suíte SQL já existia (`simular-rls-cruzada-sicoob.py`, rotulada PLA-T024,
  rodando em toda PR via `ci.yml`/`sicoob-ci.yml`) — só nunca foi referenciada neste ticket. Falta
  só o E2E de arte→entrega com duas cooperativas reais, que depende do ambiente segregado de PLA-T005.
