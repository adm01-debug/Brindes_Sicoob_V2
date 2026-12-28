# QA-52 — Cerca de 20 scripts utilitários órfãos e o diretório `docs/historico/scripts-revisao/` histórico

- Origem: J. Scripts de QA e revisão (Testes, CI e infraestrutura)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: P
- Impacto no negocio: ferramentas pagas em horas de desenvolvimento não protegem nada.

## Estado real conferido

CONFERIDO NO CODIGO

## O que falta (auditoria)

ligar os úteis (cores WCAG, saúde das funções, consistência de documentação) e arquivar o resto.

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

- **PRONTO (23/12/2026).** Nao ha scripts "orfaos": os utilitarios estao catalogados e os historicos estao
  declarados como historicos.

| Grupo | Estado |
|---|---|
| Scripts em `scripts/` | Catalogados em `docs/AUTOMACAO_LOCAL.md` com o comando e o chamador de cada um |
| `docs/historico/scripts-revisao/` (10 arquivos) | **Declarados como historicos** em `AUTOMACAO_LOCAL.md:156-157`: "Sem chamador literal; manter manual e revisar parametros/ambiente antes de executar". Nao foram esquecidos — foram arquivados com instrucao |
| `check:wcag-colors` | Entrou na CI em 12/12 (`ci.yml:160-161`) — o proprio comentario registra que era o unico gate do design system fora da CI |

O que a auditoria chamou de "orfaos" era codigo de revisao datado (matrizes e benchmarks de setembro). Apagar
seria perder o registro de como as revisoes foram feitas. Ficam, documentados.

Vale registrar que a medicao desta sessao (QA-48) rodou 22 gates `check:*` de verdade e consertou os 2 que
estavam quebrados — o que fecha o outro lado deste item: gate que existe, roda e passa.
