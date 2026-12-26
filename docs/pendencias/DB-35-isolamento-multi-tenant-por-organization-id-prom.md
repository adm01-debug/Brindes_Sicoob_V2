# DB-35 — Isolamento multi-tenant por `organization_id` prometido e não implementado

- Origem: Multi-tenant (Banco e migrations)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: G
- Impacto no negocio: a promessa de "isolamento completo" vendida a uma segunda organização ou cooperativa não é verdade para várias áreas do portal; é risco contratual e de vazamento entre clientes.

## Estado real conferido

DOCUMENTADO — isolamento real é por cooperativa; ver seção de 2026-12-24

## O que falta (auditoria)

decidir o modelo oficial de tenant (organização × cooperativa), propagar a coluna e as policies às tabelas de negócio ou reescrever a documentação para refletir o isolamento por cooperativa/PA.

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

## Remedido em 2026-12-24 — decisão tomada, documentação alinhada

O modelo oficial de tenant **já está decidido e em produção**, só não estava escrito:

- **Eixo real de isolamento: cooperativa**, não organização. `current_user_cooperativa_id()` resolve o
  tenant do usuário; as policies filtram pedido, itens, arte, aprovação, verba e entrega por ela, com o
  posto de atendimento (`postos_atendimento`) como segundo nível dentro da cooperativa. Medição: **294
  menções a `cooperativa_id`** nas migrations contra 45 arquivos que citam `organization_id`.
- **`organization_id` é legado**: existe em `quotes`, `orders` e `order_items`
  (`ALTER TABLE ... ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES organizations(id)`) e é
  **anulável**. Não autoriza nada — nenhuma policy de negócio se apoia nele.
- **README corrigido** (era a fonte da promessa, linha 248): agora diz que o isolamento é por
  cooperativa/PA e alerta explicitamente para não usar `organization_id` em autorização.
- **Prova cruzada existe**: `scripts/qa/simular-rls-cruzada-sicoob.py` roda contra PostgreSQL descartável
  e verifica, com `SET ROLE` por ator, que gestor/comprador de A não veem nem escrevem nada de B
  (20+ asserções na cadeia pedido→aprovação→verba). Cobertura de arte/entrega é o SIC-140.

### O que NÃO foi verificado

`NÃO VERIFICADO`: não há credencial do Supabase nesta sessão, então não recontei as tabelas no catálogo
de produção — a contagem acima vem do DDL versionado. Se a decisão de negócio virar "segunda organização
de verdade" (não cooperativa), o trabalho de propagação continua pendente e precisa de nova ficha.
