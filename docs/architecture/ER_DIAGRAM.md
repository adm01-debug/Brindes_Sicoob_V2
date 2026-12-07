# 🗄️ Diagrama Entidade-Relacionamento (ER)

Este diagrama representa as tabelas principais do banco de dados **SSOT (Local)** e seus relacionamentos.

```mermaid
erDiagram
    PROFILES ||--o{ USER_ROLES : has
    PROFILES ||--o{ QUOTES : creates
    ORGANIZATIONS ||--o{ PROFILES : employs
    ORGANIZATIONS ||--o{ QUOTES : owns
    
    QUOTES ||--|{ QUOTE_ITEMS : contains
    QUOTE_ITEMS ||--o{ QUOTE_ITEM_PERSONALIZATIONS : has
    
    QUOTES ||--o{ QUOTE_HISTORY : logs
    QUOTES ||--o{ QUOTE_APPROVAL_TOKENS : generates
    
    ORDERS ||--|{ ORDER_ITEMS : contains
    QUOTES ||--o| ORDERS : converts_to
    
    COOPERATIVAS ||--o{ POSTOS_ATENDIMENTO : manages
    PA_BUDGETS ||--|| POSTOS_ATENDIMENTO : assigned_to
```

## Tabelas Principais

### Núcleo de Vendas
- **quotes**: Orçamentos gerados por vendedores (Status: draft, pending, approved...).
- **quote_items**: Produtos vinculados ao orçamento (Referenciam `product_id` do catálogo externo).
- **quote_item_personalizations**: Detalhes de gravação/técnica para cada item.
- **orders**: Pedidos aprovados e prontos para faturamento.

### Organização Sicoob
- **cooperativas**: Unidades centrais/cooperativas — **tabela viva** usada pelas telas (`from("cooperativas")` em `src/`).
- **postos_atendimento**: Unidades de ponta (PA) que realizam pedidos — **tabela viva**, a mais referenciada do módulo.
- **pa_budgets**: Limites de verba e alçada por PA/Mês (com `pa_budget_entries` como livro-razão).

> **Legado vazio (DB-21/SIC-006):** `singulares`, `pontos_atendimento` e `pa_singularidades` existem no banco com **0 linhas** (medido em 07/12/2026) e **nenhum** `.from()` em `src/` — o fluxo usa `cooperativas`/`postos_atendimento`. As três foram substituídas e são candidatas a remoção numa migration de limpeza, que depende do dono. Enquanto existirem, ninguém deve cadastrar PA nelas.

### Segurança e Governança
- **profiles**: Dados estendidos do usuário Supabase Auth.
- **user_roles**: Papéis na hierarquia (dev, supervisor, agente).
- **quote_history**: Audit log completo de mudanças em orçamentos.
- **admin_audit_log**: Log de ações administrativas sensíveis.
