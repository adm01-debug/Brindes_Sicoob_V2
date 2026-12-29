# Anexo C: CI/CD, Documentação, Infraestrutura, Operacionalidade, Testes e Operações

> Anexo da [auditoria técnica rumo ao 10/10](../AUDITORIA_10_10_2026-11-28.md). Código lido em `a2432e87e` (25/12/2026); comparação com a edição de 28/11 (`ab8d28aa59`). Gerado só por leitura: nada foi corrigido. **NÃO VERIFICADO** = sem como medir, com o motivo. "Função" ou "edge" é edge function; "RPC" é função do banco chamável pela API; "retrato" é a coleta do banco publicada na branch `contexto` (25/12, 06:49 UTC).

---

### 5. CI/CD: nota 5,5 (28/11: 6)

**Por que essa nota**
- Melhorou: de 17 para 23 workflows, todas as actions pinadas por SHA de 40 hex, drift diário do fonte das edges, drift semanal do schema, Dependency Review, suíte Deno, 100 de 100 funções publicáveis com pré-voo e conferência.
- Não sobe porque os dois gaps principais de 28/11 seguem iguais: `main` vermelha vai para produção e ninguém é avisado de falha.
- Cai meio ponto porque há controles novos que aparentam proteger e não protegem: metade dos arquivos de cenário deixou de rodar (dimensão 17), o "piso global" de cobertura não pode falhar (dimensão 17), o workflow `ENTREGAR` está quebrado, e o preview por PR foi desligado para branches de agente.
- Não é 5 ou menos: a proteção da `main` está de pé (conferida ao vivo: **14** checks obrigatórios, `strict`, vale para administradores, histórico linear e conversas resolvidas), com Gitleaks, npm audit e CodeQL entre eles.

**Situação dos gaps de 28/11**

| Gap / ação | Situação | Evidência no HEAD |
|---|---|---|
| `main` vermelha publicada em produção | ABERTO | `AGENTS.md` ("Vercel publica a `main` sem esperar o CI"); `vercel.json` não tem `ignoreCommand` nem gate. Deployment Checks no painel: NÃO VERIFICADO. Ao vivo: das 100 últimas execuções do CI em push na `main` (15 a 25/12), 2 falharam e 50 foram canceladas |
| Sem notificação de falha | ABERTO | `grep -rniE 'issues: *write\|gh issue\|issues\.create\|slack' .github/workflows` = 0 |
| E2E autenticado não roda | ABERTO | `e2e.yml:101-103` só por `workflow_dispatch`; o obrigatório `e2e` usa `https://e2e-public.invalid` (`e2e.yml:63`) |
| Paridade PR/push no lint | NÃO VERIFICADO | `ci.yml:63` agora usa `fetch-depth: 0` e fetch sem `--depth=1` (#893), o que remove a causa provável; o efeito depende dos runs |
| `github.actor != 'Copilot'` pula job obrigatório | ABERTO | `ci.yml:43,254`, `codeql.yml:27`, `security.yml:28,50`, `sicoob-ci.yml`, `bundle-check.yml`, `lighthouse.yml`, `e2e.yml` |
| CodeQL com `upload: never` por "repositório privado" | ABERTO | `codeql.yml:59-63`; o repositório é público |
| Sem release, tag ou changelog | ABERTO | `CHANGELOG.md` alterado pela última vez em 15/05/2026, última versão 3.4.0 (04/2025); `package.json` 2.0.0; as tags existentes são de resgate, não de versão |
| Preview por PR | **PIOROU** | `vercel.json:3-11` desliga deploy de `claude*/**`, `copilot/**`, `codex/**`, `devin/**`, `dependabot/**` (commit `d0be26053`, 05/12). São os prefixos usados pelos agentes que escrevem quase todo o código. `README.md:335` ainda diz "Preview automático por PR" |
| Actions pinadas, cache, timeouts | MANTIDO | script próprio: 0 `uses:` sem SHA; 1 job sem timeout (`validate-source`, `e2e.yml:38`) |

**Achados novos**

1. **ALTA — O workflow `ENTREGAR` executa pacote npm de terceiro com o token de administração do Supabase, e falha depois de publicar.** `scripts/deploy/publicar-funcoes.mjs:52-56` chama `spawnSync("npx", ["functions", "list", ...], { env: process.env })`; o certo é `supabase`. O pacote `functions` existe no npm (1.0.9, de outro autor) e não tem `bin`. Pela documentação do npm, em CI o `npx` assume `--yes`, baixa o pacote e termina com erro quando não há executável. Efeito hoje: banco e 100 funções são alterados, o job fica vermelho e a sonda pós-deploy (`pipeline-entrega.yml:146`) não roda. Efeito possível: uma versão nova desse pacote roda código com `SUPABASE_ACCESS_TOKEN` no ambiente (`pipeline-entrega.yml:104`). O teste `tests/deploy/contrato-publicacao.test.ts:112` injeta `executar` e não cobre esse trecho. *Negócio:* a "porta única" de entrega não é confiável e abre um caminho de tomada do banco. Refutação tentada: `npm ci --ignore-scripts` não cria `node_modules/.bin/functions`, então o fallback vai mesmo ao registro.
2. **MÉDIA — A chave mestra e a string de conexão do banco são segredos de repositório, não de environment.** `docs/secrets.md:42` lista `SUPABASE_SERVICE_ROLE_KEY` e `SUPABASE_DB_URL` como "Secrets do repositório", e a API do GitHub confirma (gravados em 28/09). Jobs sem `environment:` os usam: `contexto.yml:223`, `inventario-runtime-semanal.yml:67`, `security-compliance.yml:47-78`, `db-performance-audit.yml:45`. Qualquer pessoa, bot ou token com escrita que suba uma branch com workflow próprio lê os dois, sem PR e sem aprovação. PR de fork não recebe segredo (não há `pull_request_target`). `docs/RUNBOOKS/DATABASE_RESTORE.md:10` afirma que o environment `construction` é "o único dono" do `SUPABASE_DB_URL`: falso. *Negócio:* uma credencial de agente vazada vira acesso total ao banco.
3. **MÉDIA — `pipeline-entrega.yml` promete travas que não existem.** O cabeçalho (linhas 3-14) diz que CI vermelho não é publicado e que há "sonda de saúde local" antes de tocar o banco. O job `entrega` não consulta o resultado do CI do SHA e não há sonda antes (linhas 96-133). O `dry-run` "sem segredo nenhum" (linha 8) recebe `SUPABASE_ACCESS_TOKEN` (linha 62). `contexto.yml:221` diz que esse token só existe no environment `construction`; conferido ao vivo: é assim, então o dry-run do ledger é sempre pulado com aviso (linha 70). `docs/DEPLOYMENT.md:19-23` e `README.md:333` o chamam de gate obrigatório e citam "build + CSP", que só rodam no dispatch.
4. **MÉDIA — Merge rápido cancela o CI do commit anterior na `main`, que já foi publicado.** `ci.yml:17-19` usa grupo por `github.ref` com `cancel-in-progress: true` também em push. Com média de 23 commits por dia (613 em 27 dias), metade dos commits recentes da `main` ficou sem resultado de CI (50 de 100 execuções canceladas). O mesmo vale para `security.yml`, `codeql.yml`, `sicoob-ci.yml` e `security-compliance.yml`.
5. **BAIXA — Drift do schema e contexto do banco ficam verdes sem medir** quando falta `SUPABASE_DB_URL` (`schema-baseline-drift.yml`, passo "Conferir secret"; `contexto.yml:226-233`).
6. **BAIXA — Interpolação em `run:`**: `pipeline-entrega.yml:87` injeta `${{ inputs.confirmar }}` no shell. Só quem tem escrita dispara e o job não tem segredo. Também há `${{ secrets.X }}` dentro de `run:` em `edge-published-drift.yml:42`, `migration-ledger-drift.yml:35`, `db-performance-audit.yml:35-36` e `inventario-runtime-semanal.yml:57-58`. Não há injeção por título de PR, nome de branch ou corpo de issue.
7. **BAIXA — Publicação de funções sem `concurrency`** (`deploy-sicoob-functions.yml`) e em grupo diferente do `ENTREGAR`: os dois podem rodar juntos. As migrations estão protegidas por `pg_advisory_xact_lock` no lote.
8. **BAIXA — `branch-protection-sentinel.yml` confia no nome do autor do commit** (`git log --pretty=%an`), que qualquer um define.

**Checklist**

| Item | Estado | Evidência |
|---|:-:|---|
| Build | ✔ | `ci.yml`, passo "Compilar artefato de produção" + `check-dist-clean` |
| Lint + format | parcial | lint por baseline; `format:check` não roda em workflow nenhum |
| Testes | parcial | Vitest e Deno sim; 26 arquivos de cenário fora (dimensão 17) |
| Typecheck | ✔ | `ci.yml` `typecheck:baseline` + `deno check` em todas as edges; `tests/` fora |
| Security scan | ✔ | Gitleaks, npm audit, CodeQL, Dependency Review; `actions` e Python fora do CodeQL (`codeql.yml`, `matrix.language`) |
| Preview por PR | ✘ | desligado para branches de agente |
| Deploy automatizado | parcial | front automático sem gate; edges e banco por dispatch |
| Rollback | ✘ | dimensão 13 |
| Semver + changelog | ✘ | acima |
| Cache | ✔ | npm e browsers do Playwright |
| Notificação de falha | ✘ | nenhuma |
| Branch protection | ✔ | conferida ao vivo: 14 checks; `AGENTS.md` ainda diz 10; 0 aprovações exigidas |

**Gaps para 10/10:** SHA vermelho não chega a produção; aviso automático de falha; todo teste existente executado; caminho único de entrega que funcione; segredos de produção só em environment; preview de volta; versões publicadas.

**Ações corretivas**

- **[ALTA] Corrigir o `npx functions list`** · Impacto A · Esforço B · Código · `scripts/deploy/publicar-funcoes.mjs`, `tests/deploy/contrato-publicacao.test.ts`
  ```js
  const saida = spawnSync("supabase",
    ["functions", "list", "--project-ref", projeto, "--output-format", "json"],
    { encoding: "utf8", env: process.env });
  ```
  Extrair a listagem para função injetável e testar o comando. Até corrigir, não disparar `ENTREGAR`. *Aceite:* o teste falha se o binário não for `supabase`; run verde com a sonda executada.
- **[ALTA] Mover `SUPABASE_SERVICE_ROLE_KEY` e `SUPABASE_DB_URL` para environments** · A · M · Config (dono) · criar `leitura-producao` restrito à `main`, sem revisor, para não travar agendamentos. Declarar `environment:` nos 4 workflows, apagar os segredos do nível de repositório e rotacionar os dois. O ideal é o `contexto.yml` usar um usuário de banco somente leitura. *Aceite:* workflow de teste em branch não enxerga os segredos; `contexto.yml` segue publicando.
- **[ALTA] Gate de deploy do front** · A · M · Decisão do dono · Deployment Checks da Vercel ligados a "Segurança, contratos e build". *Aceite:* SHA vermelho não vira Production.
- **[ALTA] Avisar falha na `main` e nos agendados** · A · B · CI · workflow `avisar-falha.yml`:
  ```yaml
  on:
    workflow_run:
      workflows: ["Qualidade contínua", "Migration ledger drift", "Edge published drift", "Schema baseline drift", "Enterprise Compliance & Audit Reporting", "Portal Sicoob"]
      types: [completed]
      branches: [main]
  permissions: { issues: write }
  ```
  Abrir ou atualizar uma issue única com `failure`, `timed_out` e `cancelled`. *Aceite:* falha provocada gera issue em até 5 min.
- **[MÉDIA] Não cancelar CI de push na `main`** · M · B · CI · `cancel-in-progress: ${{ github.event_name == 'pull_request' }}` e grupo com `github.sha` em push. *Aceite:* todo SHA da `main` com conclusão.
- **[MÉDIA] `entrega` exigir CI verde do SHA** · M · B · CI · consultar `check-runs` do `github.sha` antes de `--apply`; passar `inputs.confirmar` por `env`; corrigir o cabeçalho e `DEPLOYMENT.md`. *Aceite:* dispatch em SHA vermelho é recusado.
- **[MÉDIA] Preview por PR** · M · B · Config · reativar por label ou só quando `src/**` mudar. *Aceite:* PR de tela tem URL de preview.
- **[BAIXA] Release semanal** com tag e notas · B · B · Processo.

---

### 7. Documentação: nota 5,5 (28/11: 5)

**Por que essa nota**
- Melhorou: `docs/DR.md` e `docs/SLO.md` passaram a separar o medido do não medido; há runbooks novos (`DATABASE_RESTORE.md`, `EDGE_FUNCTION_DEPLOY.md`), ADR-0011 (CRM nativo), README apontando a Vercel e branch `contexto` como dicionário vivo.
- Não sobe mais porque os documentos que alguém abre num incidente ou no primeiro dia seguem errados: `RUNBOOK.md` e `ONBOARDING.md` não receberam as correções pedidas.
- As contagens voltaram a divergir e surgiram afirmações novas falsas sobre travas de deploy.

**Situação dos gaps de 28/11**

| Gap | Situação | Evidência |
|---|---|---|
| `RUNBOOK.md` manda usar Lovable Cloud e `supabase functions deploy` | ABERTO | `docs/RUNBOOK.md:41,43,49,59,69,162,175`; revisão "Julho 2026" vencida (`:210`) |
| `ONBOARDING.md` desatualizado | ABERTO | `:4` Node 20 (o repositório exige 24), `:12` `npm install`, `:16` `.env` do Lovable, `:28` 50 funções; último commit 17/04/2026 |
| `OBSERVABILITY.md` descreve Slack e PagerDuty | ABERTO | `:56-61` |
| `DR.md` descreve o que não existe | PARCIAL | hoje marca PITR como não verificado (`:16`) e nega réplica (`:53`), mas ainda manda usar PITR (`:58`) |
| Contagem da allowlist | ABERTO | real: 100 (`requiredFunctions`). `AGENTS.md:129` diz 102, `README.md:338` diz 101, `docs/agentes/servicos.md:36` diz 34, `docs/agentes/banco.md:176` diz 28 |
| Contagem de workflows e negações | ABERTO | real: 23 workflows, 3 com `contents: write`, 4 `continue-on-error`. `docs/agentes/github-ci.md:104,127-130` diz 13, "nenhum" e "nenhum" |
| Edges e migrations | ABERTO | real: 115 funções e 755 migrations. `AGENTS.md:150` diz 716 e 137 na allowlist (são 268); `EDGE_FUNCTION_DEPLOY.md:7` diz 117; `README.md:182,256` diz 534; `mapa-repo.md:33-34` diz 106 e 590 |
| `PENDENCIAS.md` e `RELATORIO_CI.md` gerados | ABERTO | cabeçalho "Atualizado em: 2026-10-30"; `RELATORIO_CI.md` parado em 18/11. `ci-health.json` (22/12) é gerado, mas só repete a cobertura de 05/12 |
| OpenAPI / contrato das edges | ABERTO | `docs/API.md:36` ainda documenta `bitrix-sync`, removida em 21/12; não há `docs/api/` nem OpenAPI |
| ER gerado | PARCIAL | `ER_DIAGRAM.md` corrigido em 07/12, mas manual e com cerca de 14 entidades |

**Achados novos**

1. **ALTA — O runbook manda apagar a trilha de auditoria.** `docs/RUNBOOK.md:107-108`: `DELETE FROM admin_audit_log WHERE created_at < now() - interval '90 days'`, como manutenção de rotina. *Negócio:* quem seguir o manual destrói a prova de quem mudou verba, papel e aprovação.
2. **MÉDIA — Runbook de deploy de edge diz que o merge publica.** `docs/RUNBOOKS/EDGE_FUNCTION_DEPLOY.md:48`: "Merge → o workflow roda em produção". O workflow só tem `workflow_dispatch` (`deploy-sicoob-functions.yml:3-4`). *Negócio:* correção dada como publicada que nunca subiu.
3. **MÉDIA — Dois templates de PR que só diferem em maiúsculas** (`.github/PULL_REQUEST_TEMPLATE.md` e `.github/pull_request_template.md`). Em Windows e macOS um sobrescreve o outro no checkout, e o GitHub escolhe um só.
4. **BAIXA — `DR.md` se contradiz:** `:65` diz que o dump cobriu `public` + `auth` + `storage`; `:68-69` diz que Auth e Storage não fazem parte.
5. **BAIXA — Dono da conta Vercel divergente:** `docs/DEPLOYMENT.md` cita um team e `docs/agentes/servicos.md` cita outro.
6. **BAIXA — `docs/SLA_REVIEW.md` promete SMS e relatório automático** que não existem.

**Checklist**

| Item | Estado | Evidência |
|---|:-:|---|
| README | parcial | bom conteúdo; números e preview errados |
| API (OpenAPI) | ✘ | manual e velha |
| ADRs | ✔ | 11 arquivos em `docs/adr`; dois com número 0001 e falta o 0010 |
| Comentários do porquê | ✔ | workflows e scripts explicam a causa com data |
| ER | parcial | manual |
| Runbook | ✘ | principal errado; específicos melhores |
| Onboarding | ✘ | não executável como escrito |
| CHANGELOG | ✘ | parado |
| Integrações externas | ✔ | tabela em `docs/agentes/servicos.md` |
| Dicionário de dados | parcial | `contexto` atual; `DATA_DICTIONARY.md` de 04/2026 cita 63 tabelas |

**Gaps para 10/10:** runbook e onboarding executáveis; contagens geradas; contrato das edges gerado; nenhum documento operacional com comando proibido ou destrutivo.

**Ações corretivas**

- **[ALTA] Reescrever `RUNBOOK.md`** · A · B · Documentação · tirar Lovable, `supabase functions deploy` e o `DELETE` em `admin_audit_log`; incluir Vercel, workflows, rollback e contatos reais. *Aceite:* `grep -ciE 'lovable cloud|functions deploy|DELETE FROM admin_audit_log' docs/RUNBOOK.md` = 0.
- **[ALTA] Reescrever `ONBOARDING.md`** · M · B · Documentação · Node 24, `npm ci`, `.env` manual, leitura de `AGENTS.md`. *Aceite:* sessão nova sobe o projeto só com o documento.
- **[MÉDIA] Contagens geradas** · M · B · CI · marcador `<!-- contagem:edges -->` preenchido por `release:manifesto` e gate `--conferir` no `ci.yml`. *Aceite:* alterar a allowlist sem atualizar o documento reprova a PR.
- **[MÉDIA] `PENDENCIAS.md` gerado** a partir do campo `Status auditoria` de `docs/pendencias` pelo workflow semanal · M · B · CI. *Aceite:* data e ID do run no cabeçalho.
- **[MÉDIA] Contrato das edges** gerado dos esquemas zod em `docs/api/` · M · M · Código; apagar `docs/API.md`.
- **[BAIXA] Unificar o template de PR** e corrigir as contradições listadas · B · B · Documentação.

---

### 8. Infraestrutura / DevOps: nota 4,5 (28/11: 4)

**Por que essa nota**
- Sobe meio ponto por um avanço real: existe script de restore com hash e comparação de contagens, com registro de execução em 13/12 (dump de 23,1 MB, restore em 24 s, 305 tabelas). A evidência é só documental: não há log nem anexo.
- Não passa de 4,5 porque o restore foi pontual, o dump é apagado em seguida e **não há backup recorrente fora da Supabase**. PITR segue sem confirmação e não há homologação.
- A IaC continua sem funcionar.
- O workflow da prova de restore nunca foi executado (0 execuções, conferido ao vivo).

**Situação dos gaps de 28/11**

| Gap | Situação | Evidência |
|---|---|---|
| Terraform não funciona | ABERTO | `infra/modules/cloudflare/main.tf`: 2 recursos, `var.*` sem declaração, `cloudflare_worker_script.cors_proxy` inexistente; `infra/README.md` cita módulos e pasta inexistentes |
| Sem homologação | ABERTO | `docs/agentes/github-ci.md` registra `e2e-qa` sem segredos; `docs/pendencias/PLA-T005`: "NÃO INICIADO" |
| PITR não confirmado | ABERTO | `docs/DR.md:16,43,70`; `DATABASE_RESTORE.md`, "Limite conhecido" (403 na API) |
| Restore nunca testado | PARCIAL | `scripts/db/test-restore.mjs`; `docs/RUNBOOKS/DATABASE_RESTORE.md`; `docs/DR.md:63-66` |
| Sem backup fora da plataforma | ABERTO | nenhum workflow envia dump para fora; `prova-de-restore.yml` só tem `workflow_dispatch` e o script apaga o dump |
| Segredos em texto puro no banco | ver Anexos A e D | as migrations `20261201125000` e `20261201126000` constam no ledger |
| `health-check` não toca o banco | ABERTO (por desenho) | `supabase/functions/health-check/index.ts`; o banco é coberto por `probe_sicoob_portal_health` a cada 5 min |
| Runner com `docker.sock` | ABERTO | `infrastructure/github-runner/docker-compose.yml`; nenhum workflow usa `self-hosted` |

**Achados novos**

1. **ALTA — A prova de restore por workflow provavelmente não consegue conectar.** O commit `2a6234408` (22/12) registra que o host direto do banco só tem IPv6 e que o runner do GitHub falhou por isso em 15 e 22/12. O conserto (cair para o pooler) entrou em `dump-schema-baseline.mjs`; `scripts/db/test-restore.mjs` não tem esse caminho (`grep -c pooler` = 0) e roda dentro de container Docker. *Negócio:* o botão de provar o backup pode não funcionar no dia em que for preciso. Conferido ao vivo: 0 execuções até hoje.
2. **MÉDIA — A prova confere só número de linhas.** `restoreDump()` usa `--no-privileges`, conta os erros sem listar quais são, e só aborta se `public` ficar sem tabelas. `compare()` não olha funções, policies, triggers nem permissões. Um restore sem RLS seria aprovado. *Negócio:* o banco voltaria com dados e sem as travas de acesso.
3. **MÉDIA — A contagem de origem é lida depois do restore**, com o banco em uso; só 3 tabelas são toleradas como voláteis. Tabela de log que cresça no intervalo reprova sem perda real.
4. **MÉDIA — Fraquezas do banco publicadas de hora em hora em repositório público.** `contexto.yml` grava na branch `contexto` policies, corpo das funções e `lints.md` com itens como "RPC executável por anônimo". Não há dado de cliente nem valor de segredo (o Vault sai só com nomes). *Negócio:* mapa pronto para quem procura brecha. É decisão do dono: branch em repositório privado ou aceite registrado.
5. **BAIXA — `prova-de-restore.yml` oferece "tamanho do runner" e ignora a escolha:** o input `tamanho_runners` não é usado e o job roda em `ubuntu-latest`.
6. **BAIXA — `test-restore.mjs` diz "nunca em argv", mas passa a senha em `-e PGPASSWORD=...`** na linha de comando do `docker`. Em runner descartável o risco é baixo; em VPS compartilhada, não.

**Checklist**

| Item | Estado | Evidência |
|---|:-:|---|
| IaC | ✘ | acima |
| Ambientes isolados | ✘ | sem homologação |
| Secrets | parcial | inventário e gate `check-secrets-inventory`; chaves mestras no nível do repositório (dimensão 5) e cópias sem uso na Vercel |
| DNS / SSL | N/A | domínio da Vercel |
| CDN | ✔ | Vercel |
| Sizing | parcial | teto de funções esgotado: 4 funções não sobem por limite do plano (`AGENTS.md`, EDG-55) |
| DR documentado e testado | parcial | testado uma vez; sem rotina |
| Health checks | parcial | sonda interna existe; sem monitor externo no código |
| Imagem base | N/A | sem container em produção |
| Rede do banco | NÃO VERIFICADO | painel |
| Backup off-site | ✘ | inexistente |

**Gaps para 10/10:** backup diário cifrado fora da Supabase; restore mensal automático conferindo funções, policies e permissões; PITR ou alternativa comprovada; homologação; IaC removida ou funcional.

**Ações corretivas**

- **[ALTA] Backup recorrente fora da Supabase** · A · M · CI (dono: bucket) · `backup-dados.yml` diário: `pg_dump -Fc` pelo pooler, cifrar com `age` (chave pública no repositório, privada com o dono), enviar a R2/S3, reter 30 dias. **Nunca** como artefato do Actions, porque o repositório é público. *Aceite:* 7 cópias seguidas no bucket e restore de uma delas.
- **[ALTA] Consertar e agendar a prova de restore** · A · B · CI · extrair `poolerUrl()` para módulo comum, usar em `test-restore.mjs` e agendar mensalmente. Comparar também:
  ```sql
  select 'funcoes', count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private')
  union all select 'policies', count(*) from pg_policies where schemaname='public'
  union all select 'triggers', count(*) from pg_trigger where not tgisinternal
  union all select 'rls', count(*) from pg_class where relrowsecurity;
  ```
  Restaurar privilégios e listar os erros ignorados. *Aceite:* run verde agendado; remover uma policy do dump reprova.
- **[ALTA] Confirmar plano e PITR no painel** · A · B · Processo (dono) · evidência datada em `docs/evidencias/`.
- **[ALTA] Homologação Supabase** · A · M · Infra (dono) · destrava E2E, RLS por persona e ensaio de migration.
- **[MÉDIA] Remover `infra/` e `infrastructure/github-runner/`** · M · B · Código. *Aceite:* diretórios fora ou `terraform validate` verde.

---

### 13. Operacionalidade: nota 5,5 (28/11: 5)

**Por que essa nota**
- Subiu porque o maior gap de 28/11 fechou no código: de 22 para 100 funções com caminho oficial de publicação, falha de uma não derruba as outras, conferência antes/depois e catraca contra dívida nova. Há flags com rollout percentual e sondas de saúde por cron.
- Não é 6 ou mais porque voltar atrás segue sem procedimento cronometrado, não há como desligar uma integração e o vigia dos jobs agendados está quebrado em produção.

**Situação dos gaps de 28/11**

| Gap | Situação | Evidência |
|---|---|---|
| 85 de 107 edges sem deploy oficial | RESOLVIDO no código | `check-edge-allowlist-coverage.mjs`: "115 funções, 74 invocadas pelo produto, 100 publicáveis, 0 sem caminho". 4 falham por teto do plano (EDG-55) |
| Rollback do front sem documento | ABERTO | `grep -ni 'vercel\|instant rollback' docs/RUNBOOK.md` = 0; `docs/qa/05-PROGRESSO.md:310` com a etapa 299 em aberto |
| Rollback de edge por ref ou função | ABERTO | `deploy-sicoob-functions.yml:4-9` só tem `confirmar`; `EDGE_FUNCTION_DEPLOY.md:59` "Não existe rollback automático" |
| Migrations só de ida | ABERTO (decisão, ADR 0009) | sem gate que exija a reversão na PR |
| Kill switch por integração | ABERTO | `_shared/external-fetch.ts` `fetchWithBreaker` só tem breaker automático; `src/lib/system-features.ts` cobre carrinho, newsletter e verba |
| Post-mortem | ABERTO | `docs/incidents/` e `docs/postmortems/` não existem |
| `RUNBOOK.md` perigoso | ABERTO | dimensão 7 |

**Achados novos**

1. **ALTA — O vigia dos jobs agendados falha em toda execução em produção.** `supabase/migrations/20261216230000_plc35_alertas_operacionais.sql:85,89` lê `d.jobname` de `cron.job_run_details`, coluna que não existe no `pg_cron` (o nome fica em `cron.job`). O retrato de 25/12 mostra o job 87 `sicoob-cron-job-health` com 3 falhas em 3 execuções: `column d.jobname does not exist`. Nenhuma migration posterior recria a função. O simulador passou porque **criou uma tabela falsa com a coluna** (`scripts/qa/simular-plc35-alertas-operacionais.py:140-142`), e o teste Vitest só confere o texto do SQL. *Negócio:* se a rotina de verba, SLA ou aprovação parar, ninguém é avisado, embora o item conste como pronto.
2. **MÉDIA — O pós-deploy não prova que a função publicada funciona.** O smoke chama só `health-check`, que não acessa nada, e é pulado se `SMOKE_HEALTH_FN_URL` faltar (`deploy-sicoob-functions.yml`, último passo). As outras 99 têm só o número da versão conferido.
3. **BAIXA — `PUBLICAR` sempre sobe as 100 funções**, e 4 delas duas vezes (`:60-62` e o laço seguinte). Correção pontual mexe em tudo.
4. **BAIXA — Despublicação decide por `OPTIONS` 200/204/410** (`despublicar-funcoes-inertes.yml`, passo "Despublicar (410 confirmados)"). `OPTIONS` 200 é a resposta de CORS de função ativa; não prova que está inerte. Hoje a lista fixa está certa e o padrão é simular.

**Checklist**

| Item | Estado | Evidência |
|---|:-:|---|
| Deploy reproduzível | parcial | `PUBLICAR` e `APLICAR` sim; `ENTREGAR` quebrado (dimensão 5) |
| Rollback < 5 min testado | ✘ | sem registro |
| Feature flags | parcial | 3 flags, com papel e percentual |
| Migrations reversíveis | parcial | expand/contract, sem ensaio |
| Zero-downtime | ✔ | front estático na Vercel; ordem banco → função |
| Incidente | parcial | matriz P0–P3 no papel |
| On-call | ✘ | "Desenvolvedor de plantão", "Tech Lead" e "CTO" sem pessoa (`RUNBOOK.md:202-204`) |
| Desligar integração | ✘ | só breaker automático |
| Graceful degradation | ✔ | busca com fallback; 503 com `Retry-After` no circuito aberto |
| Runbooks de cenários | parcial | 6 em `docs/RUNBOOKS`; o principal errado |

**Gaps para 10/10:** rollback cronometrado de front e edge; publicar uma função num SHA; chave por integração; monitor de cron funcionando; smoke de rota de negócio; plantão com nome.

**Ações corretivas**

- **[ALTA] Consertar o vigia de cron** · A · B · Migration + Teste
  ```sql
  SELECT j.jobname, count(*), max(d.start_time), max(d.return_message)
    FROM cron.job_run_details d JOIN cron.job j USING (jobid)
   WHERE d.start_time > now() - v_janela AND d.status = 'failed'
   GROUP BY j.jobname HAVING count(*) >= 2
  ```
  Recriar o simulador com as colunas reais (`jobid, runid, job_pid, database, username, command, status, return_message, start_time, end_time`), de preferência em imagem com `pg_cron`. O próprio vigia precisa de outro observador, por exemplo o workflow diário. *Aceite:* job 87 `succeeded` por 24 h e job de teste falho gera notificação.
- **[ALTA] Rollback em `RUNBOOK.md`, cronometrado** · A · B · Documentação + ensaio (dono). *Aceite:* tempo medido abaixo de 5 min.
- **[ALTA] Inputs `ref` e `funcoes` em `PUBLICAR`** · A · M · CI · `ref` precisa ser ancestral da `main` (`git merge-base --is-ancestor`) e os nomes validados contra `requiredFunctions`. *Aceite:* republicar uma função em SHA anterior sem tocar as demais.
- **[MÉDIA] Chave por integração** · M · M · Código · `system_settings.integrations_enabled`, com cache curto, lida em `fetchWithBreaker` e nas pontes; tela em `/admin/conexoes`. *Aceite:* desligar gera 503 controlado sem deploy.
- **[MÉDIA] Smoke de 4 ou 5 funções críticas** com resposta esperada (401 sem token, 200 na pública) e falha se a URL faltar · M · B · CI.

---

### 17. Testes: nota 5,5 (28/11: 5)

**Por que essa nota**
- Subiu por volume e alvo: arquivos Vitest de 675 para 982, 52 arquivos Deno unitários no CI (eram 5), piso próprio para 12 módulos de verba, pedido e RBAC, simulação de isolamento entre cooperativas e da jornada orçamento → aprovação → pedido em Postgres descartável.
- Não chega a 6 porque a rede tem furos escondidos: 26 arquivos de cenário não rodam desde 14/12, o piso global de cobertura não mede o que diz e a jornada autenticada nunca rodou no CI.
- O simulador do cron mostra o risco de testar contra um banco imitado (dimensão 13).

**Situação dos gaps de 28/11**

| Gap | Situação | Evidência |
|---|---|---|
| Cobertura real ~23% e gate de 80% em 9 arquivos | PARCIAL | 21 arquivos em `coverage.include` (`vitest.config.ts`); última medida global 24,38% (05/12). O valor de hoje é NÃO VERIFICADO |
| Preço, aprovação e transição mal cobertos | ABERTO no gate | `useQuoteBuilderState`, `useGravacaoPriceV2`, `useWizardPricing`, `approvalService` e `constants/orders` fora de `coverage.include` |
| CI roda 5 testes Deno | RESOLVIDO | `ci.yml` "Testes unitários das Edge Functions (Deno)" + `sicoob-ci.yml:191`; `deno-test.mjs`: 52 unitários, 1 integração fora, 2 de ambiente fora |
| E2E autenticado como gate | ABERTO | só 23 de 135 specs entram na PR (8 públicos, 9 de rota pública, 6 P0) |
| Skip crítico 26/26 | PARCIAL | `check-critical-test-skip-budget.mjs`: 22/23 |
| Contratos externos gravados | ABERTO | 0 arquivos com `msw` ou `nock` |
| Teste de carga | ABERTO | `scripts/load-test.mjs` sem chamador em workflow |
| `tests/` fora do typecheck | ABERTO | `tsconfig.app.json` cobre `src`; `tests` só em `tsconfig.eslint.json:17` |
| `retries: 2` esconde instabilidade | ABERTO | `playwright.config.ts`, `RETRIES` |

**Achados novos**

1. **ALTA — 26 dos 53 arquivos de cenário deixaram de rodar no CI em 14/12, sem aviso.** O commit `ccdf9ee7e` trocou `node --test tests/scenarios/*.mjs` por `run-sicoob-scenarios.mjs`. Com `SICOOB_TEST_DATABASE_URL` definido, como em `ci.yml:128`, ele só executa `*.scenario.mjs` (`run-sicoob-scenarios.mjs:36`). Ficaram fora 172 declarações de teste, várias de segurança: `gate-autorizacao`, `workers-internos-seguros`, `operacoes-internas-seguras`, `step-up-otp`, `catalogo-somente-leitura`, `quality-gates`, `csp-providers`, `producao-publicada`. Prova de que ninguém roda: `operacoes-internas-seguras.mjs:160` falha no HEAD, porque ainda exige `bitrix-sync`, removida em 21/12. *Negócio:* uma regressão de autorização passa verde. Refutação tentada: nenhum outro workflow os chama, exceto `csp-providers` no dispatch do `ENTREGAR`. `README.md:326` ainda afirma que `producao-publicada` roda em toda execução.
2. **ALTA — O "piso global de cobertura" não pode falhar.** `coverage-ratchet.mjs` compara `total` de `coverage-summary.json` com o piso de 23,38%, mas `coverage.include` limita a medição a 21 arquivos críticos, bem acima disso. O commit `1544283c4` (#890) já registrava que era "no-op" (~94%) e o próprio `vitest.config.ts` comenta o fato. Mesmo assim o passo segue em `ci.yml:136-140` dizendo que "impede que a cobertura do resto do `src/` regrida". Há ainda um defeito: `--update` lê `baseline[m]` em vez de `baseline.piso[m]` (`:48`), então pode **rebaixar** o piso que promete só subir. *Negócio:* a cobertura do sistema pode cair a zero fora desses arquivos sem alarme.
3. **MÉDIA — Testes de guarda de rota que não precisam de senha nunca rodam.** O projeto `routes-guards` do `playwright.config.ts` verifica se rota protegida barra visitante, e nenhum workflow o chama. *Negócio:* rota administrativa aberta por engano não é detectada.
4. **MÉDIA — 5 simuladores de permissão órfãos:** `simular-access-log-marketing-acl.py`, `simular-kit-fixado-atomico.py`, `simular-realtime-negocio.py`, `simular-storage-acl-hardening.py`, `simular-views-notifications-hardening.py` (nenhum workflow os cita).
5. **BAIXA — Muito teste de texto:** 126 arquivos de `tests/` leem código-fonte com `readFileSync`. Parte é contrato legítimo; não prova comportamento.
6. **BAIXA — A suíte Vitest inteira roda duas vezes por PR** (`qualidade` e `strict-ref`), e a Deno também (`ci.yml` e `sicoob-ci.yml`).

**Checklist**

| Item | Estado | Evidência |
|---|:-:|---|
| > 70% em lógica crítica | parcial | pisos de 45–55% em `budgetService` e `orderService`; preço fora |
| Unit | ✔ | 982 arquivos |
| Integração | parcial | 56 arquivos `simular-*`, 51 ligados ao CI ou a teste/script; 26 de 53 cenários fora |
| E2E | parcial | só público |
| Contrato | parcial | internos sim; externos não |
| Carga | ✘ | manual |
| RLS por papel | parcial | `simular-rls-cruzada-sicoob.py` no CI; personas reais puladas |
| Mocking | parcial | `vi.mock`, sem gravação de API externa |
| Fixtures | ✔ | `tests/fixtures`, `docs/FIXTURES_E2E_POR_PAPEL.md` |
| < 5 min no CI | NÃO VERIFICADO | 10 a 16 min em 28/11; hoje há mais passos e limite de 25 min |
| Determinismo | parcial | fuso fixado em Brasília; `retries: 2` |

**Gaps para 10/10:** nenhum teste existente fora do CI; cobertura de `src/**` com catraca real; preço e transição acima de 80%; E2E por papel como gate; simuladores com o esquema real das extensões.

**Ações corretivas**

- **[ALTA] Religar os 26 cenários** · A · B · Código · em `run-sicoob-scenarios.mjs`, depois do laço:
  ```js
  const semBanco = (await readdir(DIR)).filter((n) => n.endsWith(".mjs") && !n.endsWith(".scenario.mjs"));
  if (await rodarNodeTest(semBanco.map((n) => resolve(DIR, n)))) falhas += 1;
  ```
  Corrigir antes o teste que cita `bitrix-sync`. Tirar `producao-publicada.mjs` da PR (depende da produção no ar) e pô-lo no cron diário. Falhar se arquivos executados + exclusões explícitas for diferente do total. *Aceite:* log com 53 arquivos contabilizados.
- **[ALTA] Cobertura global de verdade** · A · M · Config · segunda execução com config própria e `include: ['src/**/*.{ts,tsx}']`, gravando em outro diretório para o ratchet ler; corrigir para `baseline?.piso?.[m]`. *Aceite:* apagar um teste relevante fora da lista crítica reprova.
- **[ALTA] Preço, aprovação e transição no gate** · A · M · Teste · piso no valor atual e subida até 80%.
- **[MÉDIA] `--project=routes-guards` no job `e2e`** · M · B · CI. *Aceite:* visitante barrado em todas as rotas do catálogo.
- **[MÉDIA] Ligar os 5 simuladores órfãos** e trocar a lista fixa por glob com lista de exclusão · M · B · CI.
- **[MÉDIA] E2E autenticado** quando houver homologação (dimensão 8) · A · A · Infra (dono).
- **[BAIXA] `tests/` no typecheck** com baseline congelado · M · M · Config.

---

### 20. Operações (processos do time): nota 5,5 (28/11: 6)

**Por que essa nota**
- O fluxo de Git continua bem descrito e os commits seguem o padrão. Há rotinas novas: inventário semanal por PR automática, drift diário, Dependency Review.
- Cai meio ponto porque nenhum dos três gaps de 28/11 fechou, e o período teve incidentes reais sem registro formal. O ritmo (613 commits em 27 dias) cresceu sem revisão humana correspondente.
- Não é menor porque a rastreabilidade por PR e por documento é acima da média para uma empresa deste porte.

**Situação dos gaps de 28/11**

| Gap | Situação | Evidência |
|---|---|---|
| Revisão só por bots, CODEOWNERS sem efeito | ABERTO (confirmado ao vivo) | 0 aprovações exigidas, code owner desligado, 20 das 20 últimas PRs mescladas sem aprovação. 588 dos 613 commits saem da mesma conta |
| Backlog invisível e datado | ABERTO | `PENDENCIAS.md` "2026-10-30"; `docs/pendencias` com 697 arquivos: cerca de 230 resolvidos, 167 parciais, 113 não iniciados, 88 bloqueados. O próprio `PENDENCIAS.md` avisa que "as fichas não são confiáveis" |
| Sem notas de versão | ABERTO | dimensão 5 |
| Majors ignoradas | ABERTO | `.github/dependabot.yml`: o grupo de desenvolvimento lista `major`, mas o `ignore` global anula |

**Achados novos**

1. **MÉDIA — Incidentes reais sem post-mortem.** Em 01/12 um laço de notificação gravou 52.061 linhas (`docs/RUNBOOKS/EDGE_FUNCTION_DEPLOY.md:30`). Em 14/12 a produção respondeu `DEPLOYMENT_PAUSED` (comentário em `tests/scenarios/producao-publicada.mjs`). O `RUNBOOK.md` exige post-mortem em 48 h e só existe o modelo. *Negócio:* a causa fica em comentário de código e o erro pode voltar.
2. **MÉDIA — O processo escrito exige o que o repositório não cobra.** `docs/deploy-flow.md:31` e `CONTRIBUTING.md:52` pedem aprovação humana para mudança em produção; `AGENTS.md` manda mergear sem aprovação e merge é produção.
3. **MÉDIA — Migrations mergeadas e nunca aplicadas.** 6 arquivos recentes estão fora do ledger do retrato de 25/12 **e** fora da allowlist, entre eles `20261222203000_sic056_expiracao_automatica_orcamento.sql`, `20261222210000_sic002_papel_central.sql` e `20261223235500_sic080_recompra_herda_arte_aprovada.sql`. Uma sétima (`20261224190000_cria_tabela_local_products.sql`) está autorizada e pendente. *Negócio:* função anunciada como pronta que não existe em produção. A conferência objeto a objeto está no Anexo D.
4. **BAIXA — PR automática do inventário aprova os próprios checks e se mescla** (`inventario-estado-semanal.yml:41` `actions: write`, e auto-merge). Só altera 3 JSON; risco baixo, mas é escrita na `main` sem pessoa.

**Checklist**

| Item | Estado | Evidência |
|---|:-:|---|
| Git flow | ✔ | `AGENTS.md`, `CONTRIBUTING.md` |
| Code review (quem, SLA) | parcial | SLA de 24 h no papel; só bots |
| Deploy documentado | parcial | `DEPLOYMENT.md` bom, com afirmação falsa sobre o gate |
| Hotfix | parcial | `HOTFIX_PROCEDURE.md` sem rollback imediato |
| Incidentes | ✘ | sem registro |
| Backlog técnico visível | ✘ | disperso e não confiável |
| Rotina de dependências | parcial | semanal; majors nunca |
| Revisão de segurança periódica | ✔ | `security.yml`, CodeQL e compliance semanais |
| Troubleshooting | parcial | README e runbooks |
| Release notes | ✘ | nenhuma |

**Gaps para 10/10:** aprovação do dono em mudança de alto risco; backlog único gerado; registro de incidente; nota de versão em linguagem de negócio; nada mergeado fica sem aplicar sem alarme.

**Ações corretivas**

- **[ALTA] Alarme de migration mergeada e não aplicada** · A · B · CI · falhar o job diário quando arquivo com mais de 3 dias estiver fora do ledger e sem entrada na allowlist nem no manifesto de "não aplicar". *Aceite:* os 6 arquivos listados ou aplicados, ou classificados.
- **[MÉDIA] `docs/incidents/`** com os registros de 01/12 e 14/12 · M · B · Processo. *Aceite:* dois documentos com causa, impacto e prevenção.
- **[MÉDIA] Aprovação do dono só no alto risco** · M · B · Config (dono) · regra para `supabase/migrations/**`, `.github/**` e `scripts/deploy/**`; exige que o agente use conta diferente da do dono. *Aceite:* PR nesses caminhos não mescla sem aprovação.
- **[MÉDIA] Backlog único** gerado (mesma ação da dimensão 7) e notas de versão semanais · M · B · Processo.
- **[BAIXA] Majors em ondas** · B · M · Processo · retirar `ignore` do grupo de desenvolvimento e tratar uma major de produção por mês.

---

## Conferências ao vivo (25/12/2026, só leitura)

**GitHub**

| Item | Resultado |
|---|---|
| Checks obrigatórios da `main` | 14, com `strict` e valendo para administradores; 0 aprovações exigidas |
| Segredos | `SUPABASE_SERVICE_ROLE_KEY` e `SUPABASE_DB_URL` no nível do repositório; `SUPABASE_ACCESS_TOKEN` só no environment `construction`; `e2e-qa` vazio |
| Environment `construction` | só branch protegida e com revisor; por isso as rotinas agendadas ficam paradas em `waiting` |
| Token padrão dos workflows | leitura, mas o repositório permite que Actions aprove PR |
| `ENTREGAR` (`pipeline-entrega.yml`) por dispatch | 2 execuções, ambas falharam (15/12); nenhuma desde então |
| `prova-de-restore.yml` | 0 execuções |
| CI em push na `main` | 470 execuções desde 28/11; nas 100 últimas, 48 verdes, 50 canceladas, 2 vermelhas |
| Acúmulo | 28 PRs abertas, 0 issues, 47 branches |

**Vercel**

- Produção no ar no commit auditado. Quatro deploys de produção de 24/12 ficaram **bloqueados** (BLOCKED), sem motivo exposto pela API; voltou em 25/12.
- **Não existe `VITE_SENTRY_DSN`**: o rastreamento de erros da tela está desligado. A ficha PLC-34, que diz o contrário, está errada.
- O projeto, que é só site estático, guarda segredos de servidor do banco que ele não usa. Devem sair.

**Sentry:** nenhum monitor de disponibilidade aponta para este sistema.

### Correções que já esperam em PR aberta

| Gap | PR |
|---|---|
| Aviso de falha da `main` por issue | #1187 (e #1235, parcial) |
| Atalho por autor (`github.actor`) nos jobs e catracas cegas | #1239 |
| Runbook, cabeçalhos da Vercel | #1238 |
| Migrations SIC-002 e SIC-056 | #1212 |
| Crons de 18/12 fora de produção | #1213 |
| Numeração atômica de orçamento | #1192 |
| E2E: rodada noturna e fatia vazia | #1184, #1185 |

A existência da PR não prova que a correção funciona; o conteúdo delas não foi auditado aqui.
