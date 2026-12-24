# 🆘 Plano de Recuperação de Desastres (DR)

Este documento estabelece os procedimentos e métricas de recuperação para o sistema.

## 1. Métricas de Recuperação (RTO / RPO)

| Métrica | Definição | Meta |
|---|---|---|
| **RTO** (Recovery Time Objective) | Tempo máximo para o sistema voltar a operar após falha | 2 horas |
| **RPO** (Recovery Point Objective) | Perda máxima de dados aceitável (idade do backup) | 24 horas |

## 2. Estratégia de Backup (SSOT)

*   **Banco de Dados (Supabase)**:
    *   Backups automáticos diários gerenciados pela plataforma.
    *   Snapshots PITR (Point-in-Time Recovery) ativos para os últimos 7 dias. **Não verificado**: a API de gestão respondeu 403 para o token disponível em 2026-12-13; a existência dos snapshots precisa ser confirmada no painel (ver §4).
    *   Logs de transações replicados em tempo real.
*   **Storage (Arquivos)**:
    *   Versionamento de objeto: **DESLIGADO nos 14 buckets** (`storage.buckets.versioning_status = DISABLED`),
        medido em 2026-12-14. Sobrescrever um arquivo de arte ou documento ainda apaga a versao anterior.
        Ligar custa armazenamento adicional e é decisão de negócio — procedimento no §5.
    *   Replicação regional: **não existe**. `pg_stat_replication` e `pg_subscription` vazios, medido em
        2026-12-14. Não há cópia de leitura em outra região; uma indisponibilidade regional para o sistema
        até a restauração do backup.

### 2.1 Como medir em vez de acreditar

Cada afirmação deste capítulo é medida por um comando, não por prosa:

```bash
SUPABASE_DB_URL='postgresql://...' node scripts/db/check-dr-claims.mjs
```

O script sai com `1` quando o documento contradiz o banco (`scripts/db/dr-claims.lib.mjs`,
testes em `tests/scripts/check-dr-claims.test.ts`). Ele lê `pg_settings`/`pg_stat_archiver`,
`storage.buckets` e `pg_stat_replication`/`pg_subscription`, e classifica cada alegação como
`CONFIRMADA`, `CONTRADITA` ou `INDETERMINADA`.

Estado medido em 2026-12-14 (o mecanismo de WAL arquivou `48.752` segmentos com `75` falhas):

| Alegação | Medida | Veredito |
|---|---|---|
| PITR 7 dias | `archive_mode=on` + `archive_command=admin-mgr wal-push`, WAL arquivando | `INDETERMINADA` — mecanismo existe, janela só no painel/Management API |
| Versionamento de buckets | 14/14 buckets `DISABLED` | `CONTRADITA` |
| Replicação regional | 0 réplicas, 0 assinaturas | `CONTRADITA` |

## 3. Cenários de Falha e Resposta

### A. Indisponibilidade Regional (Cloud Provider)
1.  Monitorar status oficial do provedor via `useCloudStatus`.
2.  Ligar o **modo leitura** (`§3.1`) se o banco principal estiver instável — antes de qualquer
    restore, para que ninguém escreva no que vai ser sobrescrito.
3.  Redirecionar tráfego para `public/maintenance.html` (`§3.2`).
4.  **Não existe failover:** sem réplica, o RTO de 2 h depende da restauração do backup em
    `docs/RUNBOOKS/DATABASE_RESTORE.md` (medido em 24 s para 23,1 MB em 2026-12-13).

### B. Corrupção de Dados / Erro Humano
1.  Identificar o `transaction_id` ou timestamp exato do incidente via `admin_audit_log`.
2.  **Ligar o modo leitura antes do restore.** Escrita feita durante o restore se perde no
    restore seguinte, e o usuário acredita que salvou.
3.  Utilizar o PITR do Supabase para restaurar uma nova instância do banco até 1 minuto antes do erro.
4.  Re-executar webhooks de entrada (n8n logs) para preencher o gap de dados entre o restore e o tempo atual.
5.  Desligar o modo leitura e confirmar com `escritaBloqueada = false` antes de avisar que voltou.

### 3.1 Modo leitura — procedimento

Duas fontes, ambas implementadas (DOC-35):

| Fonte | Quando usar | Como ligar | Como desligar |
| --- | --- | --- | --- |
| Flag `feature_readonly_mode` em `system_settings` | Caminho normal; banco respondendo | Admin → Configurações → *Modo leitura (incidente/restore)* | O mesmo switch |
| `public/maintenance.json` (`{"enabled": true}`) | Banco fora do ar — a flag não é lida | Incluir o arquivo no deploy do incidente | Remover do deploy seguinte |

Efeito: `ReadonlyModeBanner` aparece no topo de todas as telas internas e
`useReadonlyMode().escritaBloqueada` fica `true` para todos **menos o papel `dev`**, que é quem
conduz o incidente. Administrador e gestor **não** passam — o risco do cenário é justamente alguém
operando durante a recuperação.

Limites, medidos:

- O banner é a barreira **de aplicação**. O banco continua aceitando escrita de quem tiver o
  JWT — travar no banco exigiria uma policy lendo a flag em toda tabela, e uma policy errada num
  incidente é pior que o risco que evita. Se a escrita tiver de parar de fato, é o `revoke` de
  `service_role`/papéis de aplicação no Postgres que faz isso, no mesmo passo do restore.
- Falha ao ler a flag **não** liga o modo leitura (travar escrita por leitura falha troca um risco
  por um incidente real).
- O arquivo `maintenance.json` não pode ficar commitado: `scripts/check-readonly-mode.mjs` reprova
  o PR (`node scripts/check-readonly-mode.mjs`).
- Coberto por `tests/lib/readonly-mode.test.ts` (8 casos) e `tests/scripts/check-readonly-mode.test.ts` (4).

### 3.2 Página de manutenção estática

`public/maintenance.html` — sem JavaScript, sem Supabase, sem build. Serve para o primeiro nível
abaixo do app: quando a aplicação nem carrega. Usá-la significa apontar a regra de rewrite/CDN para
`/maintenance.html` durante o incidente e reverter ao fim. O mesmo padrão visual de
`public/offline.html`.

## 3.3 Roteiro de teste de restauração

## 4. Testes de DR

*   **Backup lógico + restore: executado em 2026-12-13** contra produção. Dump de 23,1 MB
    (sha256 `c9720dd379713b3817f931b5287cad9afb29f4607c837b1a7a6e7d89e02b594b`), restore em Postgres 17
    descartável em 24 s, **305/305 tabelas** (`public` + `auth` + `storage`) e **371.501/371.501 linhas**.
    Reproduzível por `node scripts/db/test-restore.mjs` — procedimento em
    `docs/RUNBOOKS/DATABASE_RESTORE.md`.
*   **Restore completo (banco + Auth + Storage) em projeto isolado: não executado.** Auth e Storage
    não fazem parte do dump lógico.
*   **PITR: não verificado** (403 na API de gestão). Enquanto isso, o RPO comprovado é o intervalo
    entre dumps, não 24 h garantidas.
*   **Modo leitura: implementado em 24/12/2026 (DOC-35)** — flag, arquivo estático, banner e gate de
  CI (§3.1). O cenário completo (ligar, restaurar, desligar) ainda **não foi executado** contra
  produção; o que está provado é que o caminho de decisão e o bloqueio funcionam nos testes.
*   Simulação semestral de restauração: ainda não agendada.
*   Verificação de integridade de secrets e chaves de integração.

## 5. Ligar o versionamento de bucket (procedimento)

Só faz sentido nos buckets de documento e arte, onde sobrescrever perde histórico:
`order-documents`, `sicoob-order-documents`, `proposals`, `mockup-art-files`, `qa-evidences`.

```sql
update storage.buckets set versioning_status = 'ENABLED' where name in (
  'order-documents', 'sicoob-order-documents', 'proposals', 'mockup-art-files', 'qa-evidences'
);
```

Custo: cada versão anterior passa a ocupar espaço no Storage. Aplicar em produção exige autorização
do dono do negócio. Depois de aplicar, `node scripts/db/check-dr-claims.mjs` deixa de acusar
`CONTRADITA` nessa alegação — é a prova de que valeu.
