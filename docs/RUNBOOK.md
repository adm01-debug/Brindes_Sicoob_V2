# 📘 Runbook Operacional — Promo Brindes

> Guia de procedimentos para incidentes e operações de rotina  
> **Última atualização:** 23/12/2026

---

## 🚨 Resposta a Incidentes

### Classificação de Severidade

| Nível | Descrição | SLA Resposta | SLA Resolução |
|-------|-----------|-------------|---------------|
| **P0** | Sistema fora do ar / dados corrompidos | 15 min | 1 hora |
| **P1** | Funcionalidade crítica indisponível | 30 min | 4 horas |
| **P2** | Bug impactando fluxo de vendas | 2 horas | 24 horas |
| **P3** | Bug cosmético / melhoria | 24 horas | Sprint seguinte |

### Fluxo de Resposta

```
1. DETECTAR → Alerta automático (error-reporter) ou relato manual
2. CLASSIFICAR → Determinar severidade (P0-P3)
3. COMUNICAR → Notificar equipe no canal de incidentes
4. INVESTIGAR → Checar logs, métricas e banco de dados
5. MITIGAR → Aplicar fix temporário se possível
6. RESOLVER → Implementar correção definitiva
7. POSTMORTEM → Documentar usando [`docs/POSTMORTEM_TEMPLATE.md`](./POSTMORTEM_TEMPLATE.md)
```

> **Pós-incidente obrigatório:** todo P0/P1 gera post-mortem em até 48h usando o template padrão. Arquivar em `docs/postmortems/YYYY-MM-DD-slug.md`.


---

## 🔄 Procedimentos de Rotina

### Deploy de Edge Functions

Não há deploy automático nem deploy manual pela CLI. `supabase functions deploy` direto é
proibido (`AGENTS.md`). O único caminho é o workflow
[`deploy-sicoob-functions.yml`](../.github/workflows/deploy-sicoob-functions.yml):
**Actions → Publicar funções Sicoob → Run workflow**, branch `main`, confirmação `PUBLICAR`,
environment protegido `construction`. Passo a passo em
[`RUNBOOKS/EDGE_FUNCTION_DEPLOY.md`](./RUNBOOKS/EDGE_FUNCTION_DEPLOY.md).

### Deploy do frontend

O **Vercel** é o publicador oficial: merge em `main` publica em produção **sem esperar o CI**
(decidido em 08/11/2026). Nenhum workflow deste repositório publica o front. Confirme o deploy
antes de dar por concluída qualquer correção. Detalhe em
[`DEPLOYMENT.md`](./DEPLOYMENT.md) e [`agentes/servicos.md`](./agentes/servicos.md).

### Aplicação de migrations

Somente pelo workflow
[`apply-sicoob-migrations.yml`](../.github/workflows/apply-sicoob-migrations.yml)
(Run workflow, confirmação `APLICAR`, environment `construction`), com a migration já na
allowlist. `supabase db push` é proibido.

### Verificação de Saúde

1. **Frontend:** Acessar a URL publicada e verificar carregamento
2. **Backend:** `node scripts/check-edge-functions-health.mjs` — é uma amostra, não um
   varredor: ele só testa `ai-recommendations`, `sicoob-approval-notifications`,
   `process-queue` e `health-check`
   ([`scripts/check-edge-functions-health.mjs:48-53`](../scripts/check-edge-functions-health.mjs)),
   e exige `VITE_SUPABASE_URL` e `SUPABASE_ANON_KEY` no ambiente — sem elas ele sai com
   código 2 sem testar nada. Para log por função, o painel de Edge Functions do projeto
   Supabase `cfmzkthhgliqelozlmwu`
3. **Banco:** Executar query de healthcheck:
   ```sql
   SELECT count(*) FROM profiles WHERE is_active = true;
   ```
4. **Integrações:** Testar o CRM nativo (`SELECT count(*) FROM crm_deals;`) e o vínculo de vendedores em `/admin/conexoes` > aba CRM

### Rotação de Secrets

1. Gerar nova chave no provedor (Dropbox, ElevenLabs, CNPJa, etc.)
2. Atualizar o segredo onde ele vive: dashboard do Supabase / `supabase secrets` (edge functions)
   ou `integration_credentials` por `/admin/conexoes`. Procedimento em
   [`RUNBOOKS/CREDENTIAL_ROTATION.md`](./RUNBOOKS/CREDENTIAL_ROTATION.md)
3. Verificar Edge Functions afetadas
4. Testar endpoints críticos

---

## 🗄️ Banco de Dados

### Backup e Restauração

- **Backups automáticos / PITR:** dependem do plano do projeto Supabase `cfmzkthhgliqelozlmwu` —
  **não verificado** neste repositório; confirmar no painel do Supabase antes de contar com eles
- **Prova de restauração versionada:** [`RUNBOOKS/DATABASE_RESTORE.md`](./RUNBOOKS/DATABASE_RESTORE.md)
  (`scripts/db/test-restore.mjs`, restaura o dump num Postgres descartável e confere contagens)
- **Exportação manual:**
  ```sql
  -- Exportar orçamentos dos últimos 30 dias
  SELECT * FROM quotes 
  WHERE created_at >= now() - interval '30 days'
  ORDER BY created_at DESC;
  ```

### Queries de Diagnóstico

```sql
-- Orçamentos travados (sem atualização > 7 dias)
SELECT id, quote_number, status, updated_at 
FROM quotes 
WHERE status NOT IN ('approved', 'rejected', 'cancelled')
AND updated_at < now() - interval '7 days';

-- Usuários inativos (sem login > 30 dias)
SELECT id, full_name, email, last_login_at 
FROM profiles 
WHERE last_login_at < now() - interval '30 days'
AND is_active = true;

-- Erros recentes (últimas 24h)
SELECT action, details->>'message' as error_msg, created_at
FROM admin_audit_log 
WHERE action = 'client_error'
AND created_at >= now() - interval '24 hours'
ORDER BY created_at DESC
LIMIT 20;
```

### Manutenção

```sql
-- Limpar logs antigos (> 90 dias)
DELETE FROM admin_audit_log 
WHERE created_at < now() - interval '90 days';

-- Limpar telemetria antiga (> 60 dias)
DELETE FROM query_telemetry 
WHERE created_at < now() - interval '60 days';

-- (Web Vitals removidos: rastreamento agora é feito por sistema externo.)
```

---

## 🔐 Segurança

### Resposta a Vazamento de Credenciais

1. **Revogar imediatamente** a credencial comprometida
2. Rotacionar todas as chaves do mesmo provedor
3. Auditar `admin_audit_log` para acessos suspeitos
4. Verificar `login_attempts` para tentativas anômalas
5. Notificar equipe e documentar no postmortem

### Bloqueio de Usuário

```sql
-- Desativar usuário comprometido
UPDATE profiles SET is_active = false WHERE user_id = '<UUID>';

-- Verificar últimas ações do usuário
SELECT * FROM admin_audit_log 
WHERE user_id = '<UUID>' 
ORDER BY created_at DESC LIMIT 50;
```

### Auditoria de RLS

```sql
-- Verificar tabelas sem RLS
SELECT schemaname, tablename 
FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename NOT IN (
  SELECT tablename FROM pg_tables t
  JOIN pg_class c ON c.relname = t.tablename
  WHERE c.relrowsecurity = true
);
```

---

## 🔥 Disaster Recovery

### Cenários e Procedimentos

#### Cenário 1: Frontend Inacessível
1. Verificar o deployment da `main` no projeto Vercel `brindes-sicoob-v2`
2. Checar DNS e certificado SSL
3. Verificar se o build está válido (último deploy)
4. Promover o deployment anterior na Vercel (ver "Rollback" abaixo)

#### Cenário 2: Edge Functions Falhando
1. Verificar logs da função específica
2. Checar se secrets estão configurados
3. Verificar limites de memória/CPU
4. Republicar pelo workflow `PUBLICAR` a partir do commit bom (ver "Rollback" abaixo)

#### Cenário 3: Banco de Dados Corrompido
1. **NÃO tente corrigir manualmente**
2. Chamar o dono: restauração de banco não é decisão de agente
3. Seguir [`RUNBOOKS/DATABASE_RESTORE.md`](./RUNBOOKS/DATABASE_RESTORE.md) e, se for preciso backup
   do provedor, acionar o suporte do Supabase
4. Validar integridade após restauração

#### Cenário 4: CRM nativo indisponível
1. Orçamentos continuam funcionando localmente (o CRM não é caminho obrigatório para salvar/aprovar)
2. O envio ao cliente falha de forma visível: a RPC `sync_quote_to_crm` devolve erro e o orçamento não muda de status
3. Reexecutar o envio pelo próprio orçamento (reprocessa `sync_quote_to_crm`)

---

## ↩️ Rollback

São três camadas independentes. **Voltar o front não desfaz migration nem edge function.**

| Camada | Como reverter |
|---|---|
| **Front (Vercel)** | Promover na Vercel o deployment anterior do projeto `brindes-sicoob-v2`. É a única camada com volta imediata. |
| **Edge functions** | Não existe rollback automático: republicar pelo workflow `deploy-sicoob-functions.yml` (`PUBLICAR`) a partir do commit bom, ou PR que restaura a versão anterior da função e novo deploy (`RUNBOOKS/EDGE_FUNCTION_DEPLOY.md`). |
| **Banco** | Migration mesclada é imutável. Reverter = **nova** migration pelo fluxo de `DEPLOYMENT.md` (allowlist + `apply-sicoob-migrations.yml` com `APLICAR`). Restauração de backup só com o dono (`RUNBOOKS/DATABASE_RESTORE.md`). |

Ordem quando o incidente envolve front + edge: publique a edge primeiro e o front depois — na ordem
inversa o front novo chama a versão antiga da função durante a janela (`agentes/servicos.md`).

O tempo de propagação de cada camada **não foi verificado** aqui; confirme no painel antes de
anunciar que o rollback surtiu efeito.

---

## 📊 Métricas de Monitoramento

| Métrica | Threshold Alerta | Threshold Crítico |
|---------|------------------|--------------------|
| Tempo de resposta API | > 2s | > 5s |
| Taxa de erro (5xx) | > 1% | > 5% |
| Erros JS no cliente | > 10/hora | > 50/hora |
| Login failures | > 5/min | > 20/min |
| Queries lentas (>1s) | > 5/hora | > 20/hora |

---

## 📞 Contatos de Escalação

| Nível | Quem | Quando |
|-------|------|--------|
| L1 | Desenvolvedor de plantão | P2-P3 |
| L2 | Tech Lead | P1 |
| L3 | Dono + suporte Supabase/Vercel | P0 |

---

**Mantido por:** Equipe de Desenvolvimento  
**Revisão:** Trimestral  
**Próxima revisão:** Março 2027

## Runbooks de `docs/RUNBOOKS/`

- [`CI_VERMELHA.md`](CI_VERMELHA.md)
- [`CREDENTIAL_ROTATION.md`](CREDENTIAL_ROTATION.md)
- [`CRON_FALHANDO.md`](CRON_FALHANDO.md)
- [`DATABASE_RESTORE.md`](DATABASE_RESTORE.md)
- [`EDGE_FUNCTION_DEPLOY.md`](EDGE_FUNCTION_DEPLOY.md)
- [`ENTREGA.md`](ENTREGA.md)
- [`MCP_DDL_APPLICATION.md`](MCP_DDL_APPLICATION.md)
- [`MIGRATIONS.md`](MIGRATIONS.md)
- [`PARTITION_MAINTENANCE.md`](PARTITION_MAINTENANCE.md)
- [`RESTORE_PITR.md`](RESTORE_PITR.md)
- [`RLS_INCIDENT.md`](RLS_INCIDENT.md)
