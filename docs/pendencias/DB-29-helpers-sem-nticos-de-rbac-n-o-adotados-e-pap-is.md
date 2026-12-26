# DB-29 — Helpers semânticos de RBAC não adotados e papéis legados não removidos

- Origem: Segurança/RBAC (Banco e migrations)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: M
- Impacto no negocio: as regras de acesso continuam espalhadas e dependentes de papéis antigos; mudar um perfil exige revisar dezenas de policies.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

migrar as policies de telemetria, conexões e auditoria para os helpers, executar a "onda" de remoção de `admin` e `manager` (já existe infraestrutura `role_migration_batches`) e eliminar os helpers redundantes.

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

## Execucao (DB-29 fechada no escopo de telemetria/conexoes/auditoria)

### Achado principal: a policy nao "negava" — ela **estourava**

`sicoob_merged_4bb6533070d1ac18_select` (SELECT em `telemetry_events`) fazia a
subconsulta em `public.user_roles` **dentro da policy**. O `authenticated` nao tem
GRANT nessa tabela (o baseline nao tem **nenhum** GRANT em `user_roles`), e
subconsulta de policy roda com os privilegios de quem consulta. Resultado medido:

| Cenario | Leitura de `telemetry_events` por `authenticated` |
| --- | --- |
| antes | `ERROR: permission denied for table user_roles` — erro 500, nao "sem permissao" |
| depois da migration | `dev=1 supervisor=1 gestor_compras=1 admin=1 manager=1 vendedor=0` |

As outras 91 policies que citam `user_roles` nunca tiveram o problema porque chamam
helpers `SECURITY DEFINER` (`is_admin`, `is_dev`, `is_supervisor_or_above`) — e o
padrao do schema. Esta era a excecao que comparava papel por nome.

### Correcao

| Peca | O que faz |
| --- | --- |
| `public.can_read_telemetry(uuid)` | helper com nome de negocio, `SECURITY DEFINER`, `search_path = public`; dev, supervisor, gestor_compras, admin, manager |
| policy `sicoob_merged_4bb6533070d1ac18_select` | passa a usar `USING (public.can_read_telemetry((SELECT auth.uid())))` — sem `pg_has_role`, sem lista de papeis escrita a mao |

**Ninguem perdeu acesso**: medido com as roles reais, admin e manager continuavam
entrando pela primeira clausula (`is_supervisor_or_above`), e o conjunto efetivo
depois da migration e identico ao conjunto que a policy *pretendia* liberar.

**Medido em Postgres descartavel** (roles `authenticated`/`anon`/`service_role`,
`auth.uid()`, `auth.role()`, enum `app_role`, RLS ligado — tres bancos, todos apagados):
preparo 0 erros; migration 0 erros; segunda execucao 0 erros (idempotente).

### O que ficou de fora, e por que

A ficha tambem pede "executar a onda de remocao de `admin` e `manager`". Isso **muda quem
acessa o que** em todo o sistema — e decisao de negocio, nao refatoracao. A infraestrutura
`role_migration_batches` existe, mas ninguem decidiu o destino de quem hoje e `admin`/`manager`.
Fica registrado para o dono decidir; a migration aqui **preserva** o acesso atual de proposito.
