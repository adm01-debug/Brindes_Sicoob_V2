# ADM-25 — n8n: credenciais de API configuráveis, sem consumidor

- Origem: Conexões (Admin, BI e IA)
- Status auditoria: PARCIAL | Prioridade: P3 | Esforco: M
- Impacto no negocio: baixo; a credencial é guardada e testada à toa.

## Estado real conferido

DECISAO DE ESCOPO PENDENTE: `N8nTab.tsx` guarda URL e token de n8n em `integration_credentials`, mas nenhuma edge consome essas credenciais. E configuracao sem consumidor.

NAO IMPLEMENTADO

## O que falta (auditoria)

definir o uso da API (disparo de workflows ou status) ou remover os campos.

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
