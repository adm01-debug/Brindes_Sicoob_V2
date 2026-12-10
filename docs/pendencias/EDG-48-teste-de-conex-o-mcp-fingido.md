# EDG-48 — Teste de conexão "MCP" fingido

- Origem: Saúde / monitoramento (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: conexão MCP aparece "ok" mesmo se o servidor estiver fora.

## Estado real conferido

connection-test-runner.ts:216-296 (pingMcp, comentário 'EDG-48') faz chamada JSON-RPC real a mcp-server (initialize + tools/list) com validação de status e, com chave, de corpo da resposta.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): supabase/functions/_shared/connection-test-runner.ts:216-296, função pingMcp (comentário explícito 'Ping real do servidor MCP (EDG-48)'), faz POST real de 'initialize' e 'tools/list' JSON-RPC contra o mcp-server com X-MCP-Key; sem chave espera 401/403 como prova de endpoint vivo, com chave exige 200 e tools/list válido. Chamada em runConnectionTest, linha 451-467, substituindo a contagem de chaves em mcp_api_keys que antes bastava para dar 'ok'.
