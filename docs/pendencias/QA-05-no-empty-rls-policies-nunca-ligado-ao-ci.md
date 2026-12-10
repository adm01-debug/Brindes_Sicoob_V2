# QA-05 — `no-empty-rls-policies` nunca é ligado ao CI

- Origem: A. Testes unitários (Vitest / Deno) (Testes, CI e infraestrutura)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: uma tabela nova pode ficar totalmente bloqueada (ou mal configurada) sem que ninguém perceba antes do usuário.

## Estado real conferido

.github/workflows/security-compliance.yml:56-62 roda 'npm run test:rls-empty-policies' (que executa tests/rls/no-empty-rls-policies.test.ts) com as credenciais VITE_SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY, no workflow disparado em push para main e semanalmente. Passo rotulado explicitamente '(QA-05)' com comentário citando o RPC audit_empty_rls_policies validado em 2026-12-03.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente): .github/workflows/security-compliance.yml linhas 56-62 tem o passo 'Gate de tabelas com RLS habilitado e zero policies (QA-05)', rodando 'npm run test:rls-empty-policies' com VITE_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY, no workflow que dispara em push para main e semanalmente (linhas 3-10). package.json:84 define test:rls-empty-policies = vitest run tests/rls/no-empty-rls-policies.test.ts. O teste usa describe.skip condicional (linha 32: 'enabled ? describe : describe.skip'), mas com as credenciais fornecidas pelo workflow ele executa de fato.
