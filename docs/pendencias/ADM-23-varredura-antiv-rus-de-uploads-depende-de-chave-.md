# ADM-23 — Varredura antivírus de uploads depende de chave ausente

- Origem: Usuários, papéis e segurança (Admin, BI e IA)
- Status auditoria: BLOQUEADA_EXTERNA | Prioridade: P2 | Esforco: P
- Impacto no negocio: arquivos de arte de clientes entram sem checagem de malware.

## Estado real conferido

BLOQUEADA EXTERNA: a varredura depende de credencial de antivirus que nao existe em nenhum cofre do projeto (`vault.secrets` so tem `sicoob_approval_worker_secret`, `sicoob_internal_function_secret`, `sicoob_project_url`; os secrets do repo nao tem chave de scanner). Sem a chave o upload nao tem como ser analisado - decisao de compra/contratacao, nao de codigo.

NAO IMPLEMENTADO

## O que falta (auditoria)

configurar a credencial e tratar arquivo desconhecido (enviar para análise ou colocar em quarentena).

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
