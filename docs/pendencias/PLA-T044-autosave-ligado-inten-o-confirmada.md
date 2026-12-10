# PLA-T044 — Autosave ligado à intenção confirmada

- Origem: Fase 5 — Rascunhos e notificações (Plano de encerramento (100 etapas))
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: o usuário acha que salvou no sistema quando só salvou no navegador.

## Estado real conferido

Estados distintos existem e são visíveis na UI: local (localStatus='local'), remoto pendente (status='saving'/hasChanges sem onServerSaved), confirmado (onServerSaved=true) e conflito (status='conflict', mensagem dedicada). A chave do rascunho só é removida no descarte explícito ao sair sem salvar, não é apagada silenciosamente.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): src/components/quotes/QuoteAutoSave.tsx:16-22 define SaveStatus ('idle'|'saving'|'saved'|'error'|'offline'|'conflict') e LocalStatus ('aguardando'|'local'|'erro'|'conflito'); o prop onServerSaved (linhas 34-38) distingue explicitamente 'bate com o servidor' de 'só salvou no navegador', refletido no texto da UI (textoDeEstado/statusText, linhas 137-161: 'Salvo neste dispositivo — não está no servidor' vs 'No servidor'). A chave do rascunho persiste entre navegações e só é apagada explicitamente ao sair sem salvar (limparRascunhoDoOrcamento, linhas 67-85, chamada via useDescartarRascunhoAoDesmontar em QuoteBuilderPage.tsx:182-184).
