# PLA-X05 — Allowlist de referências de runtime desatualizada

- Origem: Itens adicionais descobertos na verificação (sem etapa própria no plano) (Plano de encerramento (100 etapas))
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: a exceção esquecida pode mascarar uma regressão futura.

## Estado real conferido

scripts/db/.check-runtime-refs-allowlist.json foi revisado no commit 270ccbed9 (PR #832, 09/12/2026): removidas as 42 entradas já presentes no inventário ao vivo renovado contra produção (#830); ficaram só as 9 que seguem genuinamente fora do contrato público (roles, sicoob_budgets, user_2fa_settings, personalization_techniques, error_logs, companies, mockup-assets, personalization, set_config), cada uma com justificativa própria no arquivo.

## O que falta (auditoria)

nada quanto ao pedido original; as 9 entradas remanescentes já foram revisadas no mesmo PR de ontem.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): scripts/db/.check-runtime-refs-allowlist.json foi revisado no commit 270ccbed9 (PR #832, 09/12/2026): a mensagem do commit diz que 42 nomes já presentes no inventário ao vivo renovado (#830, 09/12) foram retirados, ficando só as 9 entradas que seguem genuinamente fora do contrato público — exatamente o que o item PLA-X05 pedia ('remover as entradas resolvidas e revisar as restantes'). Li o arquivo atual: tem hoje 9 entradas (roles, sicoob_budgets, user_2fa_settings, personalization_techniques, error_logs, companies, mockup-assets, personalization, set_config), cada uma com justificativa própria.
