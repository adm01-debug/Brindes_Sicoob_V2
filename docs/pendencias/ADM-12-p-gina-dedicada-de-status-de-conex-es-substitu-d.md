# ADM-12 — Página dedicada de status de conexões substituída

- Origem: Painel admin, navegação e rotas (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: baixo, porque o hub de Conexões cobre o assunto.

## Estado real conferido

`AdminConexoesStatusPage.tsx` nao existe mais no repositorio (confirmado por grep/find), consistente com a evidencia ja registrada no doc. O hub `AdminConexoesPage.tsx` (rota `/admin/conexoes`) continua cobrindo status por conexao e log de sincronizacao.

## O que falta (auditoria)

nada.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): O proprio doc ja registra 'RESOLVIDO POR REMOCAO' com evidencia de que `AdminConexoesStatusPage.tsx` (344 linhas) foi removida. Confirmado agora: `grep -rn "AdminConexoesStatusPage"` em todo `src/` nao retorna nenhuma ocorrencia e `find src -iname "*ConexoesStatus*"` nao encontra o arquivo — a remocao realmente aconteceu e o hub `/admin/conexoes` continua cobrindo status e log de sincronizacao.
