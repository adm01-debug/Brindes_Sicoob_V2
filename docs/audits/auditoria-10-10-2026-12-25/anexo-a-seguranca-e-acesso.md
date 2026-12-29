# Anexo A: Autenticação, Autorização e Segurança

> Anexo da [auditoria técnica rumo ao 10/10](../AUDITORIA_10_10_2026-11-28.md). Código lido em `a2432e87e` (25/12/2026); comparação com a edição de 28/11 (`ab8d28aa59`). Gerado só por leitura: nada foi corrigido. **NÃO VERIFICADO** = sem como medir, com o motivo. "Função" ou "edge" é edge function; "RPC" é função do banco chamável pela API; "retrato" é a coleta do banco publicada na branch `contexto` (25/12, 06:49 UTC).

---

### 2. Autenticação: nota 5,0 (28/11: 4)

**Por que essa nota**
- Subiu: o segundo fator passou a ser conferido no servidor em 5 funções e por gatilho em 2 tabelas; o bloqueio por tentativas passou a consultar o servidor; o IP do registro de login não vem mais do corpo da requisição; as funções de força-tarefa (`e2e-auth-test`, `QuickTestLogin`) saíram.
- Segura a nota: quem não cadastrou segundo fator passa direto (a trava só vale para quem já tem); o bloqueio de senha é contornável chamando o Supabase direto; a confirmação extra (senha + código por e-mail) pode ser pulada; o botão "Logout global" não encerra sessão nenhuma e diz que encerrou.
- Não dá para afirmar o básico da configuração (cadastro público ligado ou não, tamanho mínimo da senha, senhas vazadas): não está no código nem no retrato (`docs/contexto/supabase/auth.md`: "Configuração indisponível").

**Situação dos gaps de 28/11**

| Gap | Situação | Evidência no HEAD |
|---|---|---|
| Segundo fator (MFA) só na interface | PARCIAL | `_shared/mfa.ts:67-90` usado em `manage-users/index.ts:125` e `secrets-manager/index.ts:178`; `requireAal2` em `auth-integrity-check:17`, `sicoob-seed:110`, `github-fix-config:28`. Gatilho `assert_aal2_for_privileged_write` em `user_roles` e `integration_credentials` (migration 20261207330000). Quem não tem fator cadastrado recebe `ok:true` |
| Bloqueio por tentativas só no navegador | PARCIAL | `log-login-attempt/contract.ts`, `src/lib/loginLockout.ts`, `AuthContext.tsx:354` (commit dd29db497). Chamada direta a `/auth/v1/token` ignora; o hook de senha só trata IP |
| `log-login-attempt` forjável | PARCIAL | Sucesso exige JWT do mesmo e-mail e IP vem da borda; falha continua anônima, para qualquer e-mail |
| Política de senha fraca | ABERTO (config. NÃO VERIFICADA) | sem `[auth]` em `supabase/config.toml`; login aceita 6 (`authSchema.ts`); `manage-users/index.ts:22,34` pede 8 sem complexidade; `MeuPerfilPage.tsx:22,236` troca senha sem pedir a atual; DOC-06 aberta |
| Fluxo PKCE não declarado | ABERTO | `src/integrations/supabase/client.ts:58-64` sem `flowType`, sessão em `localStorage` |
| Tela de nova senha aceita qualquer sessão | ABERTO | `src/pages/ResetPassword.tsx:44-49` |

**Achados novos**

1. **ALTA — a confirmação extra (step-up: senha + código por e-mail) pode ser pulada por quem já tem a sessão de um dev.** O banco devolve o código em texto claro a quem pede (`request_step_up_challenge`, functions.md:371), marca "senha conferida" sem conferir senha (`mark_step_up_password_verified`, functions.md:285) e as duas são executáveis por qualquer logado. Com isso a sessão de um dev, mesmo sem segundo fator, emite o token e cria chave MCP em `mcp-keys-issue/index.ts:300`. Negócio: uma sessão de dev roubada vira chave permanente que lê todos os orçamentos, pedidos e clientes (`mcp-server/index.ts:289-349`). Origem: migrations `20260425203103:98,158` e `20261008010000:1350`.
2. **ALTA — "Logout global" não desconecta ninguém.** `force-global-logout/index.ts:64` e `:158` passam o **id** do usuário a `auth.admin.signOut`, que exige o **token de acesso (JWT)** dele (documentação oficial do Supabase). A resposta sai `success: true` mesmo com 100% de falha (`:75`) e a tela mostra "Logout global executado" (`ForceGlobalLogoutDialog.tsx:130-134`). Os testes só conferem que a linha existe (`tests/p0/auth-recovery.test.ts:46`). Já existia em 28/11 e passou. Negócio: numa conta invadida, a equipe acha que derrubou o invasor e ele continua dentro.
3. **ALTA se o cadastro estiver aberto (NÃO VERIFICADO: a rede desta sessão bloqueia a API de Auth) — conta nova já nasce vendedor ativo.** O gatilho `on_auth_user_created` → `handle_new_user` grava papel `vendedor` (triggers.md:5) e `profiles.is_active` nasce `true` (profiles.md:28). Se `disable_signup` estiver desligado, qualquer pessoa lê catálogo e o diretório de empresas e contatos do CRM (`crm-db-bridge`, operação `quote_directory`).
4. **MÉDIA — o limite de 5 tentativas do código não funciona.** `verify_step_up_otp` soma a tentativa e em seguida lança `RAISE EXCEPTION`, que desfaz a soma. O dono do desafio também lê o `otp_hash` (SHA-256 de 6 dígitos, quebrável na hora).
5. **MÉDIA — qualquer pessoa trava o login de outra.** `log-login-attempt` aceita falha anônima para qualquer e-mail; 5 envios bloqueiam a tela de login da vítima por 5 minutos, renovável. Negócio: cooperativa sem acesso no dia do pedido.
6. **MÉDIA — conta desativada continua com sessão.** Desativar (`UserService.ts:118-122`) só muda `is_active`; não apaga sessões, e as funções que usam `authenticateRequest` ou `authorize()` sem `enforceServerSide` não olham esse campo.
7. **BAIXA — `pre-login-ip-check` não está publicada.** Se alguém ligar a restrição por IP com o hook ativo, o hook fica sem veredito e nega todos os logins.

**Checklist**

| Item | Situação | Evidência |
|---|---|---|
| Mecanismo adequado | ✔ | Supabase Auth (JWT + refresh), `client.ts:58-64` |
| Login, logout e refresh completos e testados | parcial | login/logout próprios ok (`AuthContext.tsx:432-436`); logout global quebrado; ponta a ponta autenticado em skip (ambiente `e2e-qa` vazio) |
| Expiração com refresh automático | ✔ (prazo NÃO VERIFICADO) | `autoRefreshToken` em `client.ts` |
| Proteção contra roubo de token (HttpOnly/Secure/SameSite) | ✘ | sessão em `localStorage`; CSP permite script inline |
| MFA | parcial | TOTP existe; opcional até para dev; servidor só cobra de quem já cadastrou |
| Limite em endpoints de auth | parcial | limite nativo do Supabase (NÃO VERIFICADO); limite do registro em memória (30/min) |
| Força bruta / bloqueio | parcial | só na tela |
| Política de senha | ✘ | ver gap |
| Recuperação segura | parcial | link nativo de uso único, aprovado por admin (`usePasswordResetRequests.ts:67`); tela aceita sessão comum |
| Logout encerra no servidor | parcial | individual sim; global não |
| Corrida no refresh | ✔ | controlada pela biblioteca `supabase-js` (trava entre abas); sem código próprio concorrente |

**Gaps para 10/10**: segundo fator obrigatório (não opcional) para dev, admin e supervisor em toda escrita privilegiada; bloqueio dentro do hook de senha do Supabase; step-up fechado ao navegador; logout global real com teste de comportamento; configuração de Auth versionada e conferida no CI; reautenticação para trocar senha; sessão curta para papéis privilegiados.

**Ações corretivas**

- **[P0] Encerrar o incidente `migrate-helper`** · Impacto: crítico · Esforço: 2 a 4 h · Tipo: operação (só o dono) · Arquivos: `docs/RUNBOOKS/CREDENTIAL_ROTATION.md`, DOC-42, PLC-33 · Pausar ou apagar o projeto Supabase antigo; se ele precisar continuar, trocar a chave mestra e a senha dele. No projeto oficial, trocar as duas por precaução e tirar as cópias que sobram na Vercel. · Aceite: projeto antigo fora do ar ou chave antiga recusada com 401, data registrada, DOC-42 e PLC-33 fechadas.
- **[P1] Fechar o step-up** · Impacto: alto · Esforço: 4 h · Tipo: banco + função · Arquivos: migration nova, `supabase/functions/step-up-verify/index.ts`
  ```sql
  REVOKE EXECUTE ON FUNCTION public.request_step_up_challenge,
    public.mark_step_up_password_verified, public.verify_step_up_otp
    FROM PUBLIC, anon, authenticated;  -- só service_role, recebendo o user_id
  ```
  Nenhuma resposta ao navegador leva o código; tentativa errada devolve `{ok:false}` em vez de `RAISE`; tirar `otp_hash` da leitura do dono. (Usar a assinatura completa de cada função.) · Aceite: teste com JWT de dev chamando cada RPC recebe `permission denied`; 6ª tentativa errada bloqueia.
- **[P1] Logout global de verdade** · Impacto: alto · Esforço: 2 h · Tipo: banco + função · Arquivos: `force-global-logout/index.ts:64,158`, testes p0
  ```sql
  CREATE FUNCTION public.revogar_sessoes_usuario(p_user uuid) RETURNS int
  LANGUAGE sql SECURITY DEFINER SET search_path = '' AS
  $$ WITH d AS (DELETE FROM auth.sessions WHERE user_id = p_user RETURNING 1) SELECT count(*)::int FROM d $$;
  REVOKE EXECUTE ON FUNCTION public.revogar_sessoes_usuario(uuid) FROM PUBLIC, anon, authenticated;
  ```
  `success` só quando `errors = 0`. Reaproveitar ao desativar usuário. · Aceite: usuário de teste não renova a sessão depois do logout; falha aparece na tela.
- **[P1] Conferir e travar a configuração de Auth** · Impacto: alto · Esforço: 1 h · Tipo: painel (dono) · Cadastro público desligado, mínimo de 12 caracteres, senhas vazadas ligado, expiração do JWT anotada. · Aceite: DOC-06 fechada com a leitura da configuração; tentativa de cadastro recusada.
- **[P1] MFA obrigatório para privilegiados** · Impacto: alto · Esforço: 1 dia, mais o cadastro das pessoas · Tipo: função + banco · Arquivos: `_shared/mfa.ts`, `_shared/authorize.ts`, gatilho de aal2 · Prazo de cadastro e depois `!hasVerifiedFactor → ok:false`; estender a `force-global-logout`, `block-ip-temporarily`, `ownership-repair`, `mcp-keys-*`, `sicoob-seed-qa`, `connection-tester`, escrita do `crm-db-bridge`. · Aceite: dev sem fator recebe 403 em todas.
- **[P2] Bloqueio no hook de senha** · Impacto: médio · Esforço: 4 h · Tipo: banco · Contar falhas por conta e IP dentro de `password_verification_hook` e parar de aceitar falha anônima como fonte. · Aceite: 6ª senha errada direto na API é recusada; terceiro não trava a conta alheia.
- **[P2] Reautenticar para trocar senha; PKCE; tela de reset só com evento de recuperação** · Impacto: médio · Esforço: 3 h · Tipo: front · Arquivos: `MeuPerfilPage.tsx:236`, `client.ts:58`, `ResetPassword.tsx:44` · Aceite: teste de cada caso.

---

### 3. Autorização: nota 5,5 (28/11: 5)

**Por que essa nota**
- Subiu: as 4 funções anônimas de 28/11 foram fechadas; o portão do CI agora prova por análise de código que toda função "autenticada" confere o login; as 274 tabelas seguem com RLS (740 policies); nenhuma função do banco está sem `search_path` (eram 4).
- Segura a nota: a superfície cresceu mais do que foi revisada. São 418 funções que rodam com poder de dono; 188 chamáveis por qualquer logado (eram 165) e 8 por visitante (eram 3). Várias não conferem de quem é o dado pedido.
- As provas negativas (visitante, usuário sem papel) existem mas estão em skip: o ambiente `e2e-qa` não tem nenhum segredo (conferido ao vivo).
- O portão do CI não cobre as categorias `public`, `service` e `scoped`: 49 das 113 funções.

**Situação dos gaps de 28/11**

| Gap | Situação | Evidência no HEAD |
|---|---|---|
| 4 funções sem login (`detect-new-device`, `kit-ai-builder`, `kit-identity-suggest`, `quote-sync`) | RESOLVIDO | `detect-new-device/index.ts:41,60-61`, `kit-ai-builder:31`, `kit-identity-suggest:81` (#508); `quote-sync` saiu do repositório, a cópia publicada responde 410 e falta despublicar |
| Portão de autorização não checava login | RESOLVIDO em parte | `scripts/check-edge-authorization.mjs` em `ci.yml:120` e `pipeline-entrega.yml:57`; não cobre `public`/`service`/`scoped`. Não rodei (falta `typescript` instalado) |
| `integration_credentials` legível | RESOLVIDO quanto ao valor | migrations 20261201125000 (fora do realtime) e 20261201126000 (coluna revogada). Metadados seguem visíveis a `is_admin` sem segundo fator (policies.md:215); valor em texto comum, fora do Vault |
| 4 funções sem `search_path` | RESOLVIDO | 0 no retrato |
| Policy antiga em `limit_increase_requests` | PARCIAL | INSERT exige autor e escopo (policies.md:236-239); sobra a policy por PA sem conferir papel, somada por OR |
| Testes de visitante e de usuário sem papel | ABERTO | `tests/security/edge-authz-bypass.test.ts` e `tests/rls/personas.test.ts` em skip |
| Supervisor altera o perfil de qualquer um | ABERTO | policies.md:476 |

**Achados novos**

1. **MÉDIA — a correção do upload foi aplicada e não vale (confirmado ao vivo).** A migration 20261218180000 criou regra restrita para o bucket `personalization-images`, mas a antiga (20260427213631:23) continua (policies.md:695) e regras permissivas somam por OU com a nova (policies.md:727). Qualquer logado grava qualquer arquivo, inclusive na pasta `verified/`. A conferência da própria migration procurou outro nome de regra. Negócio: arte trocada ou arquivo malicioso com selo de verificado.
2. **MÉDIA — RPCs que entregam dado de outra unidade.** Rodam como dono, sem conferir o vínculo de quem chama:
   - `check_budget_availability` e `pa_verba_estado_para_orcamento` (20261219040000:105): saldo e alçada de qualquer PA pelo id;
   - `get_sicoob_order_items_distribution_balance` (20261211130000:162): itens de qualquer pedido pelo id;
   - `get_industry_benchmark_stats`, `_seasonality`, `_top_products`: com um só cliente na lista, viram o faturamento daquele cliente;
   - `cleanup_workspace_notification_alerts`: qualquer logado apaga alertas de segurança dos outros.
   Negócio: uma cooperativa vê a verba de outra.
3. **MÉDIA — 5 RPCs novas abertas a visitante, por descuido.** `check_cron_jobs_failing`, `check_rls_denials` (20261216230000:65-66,126-127), `can_manage_connections`, `can_view_connections`, `can_view_telemetry` (lints.md:76-80). As duas primeiras devolvem nomes internos e gravam notificações. Causa: o padrão do Supabase dá EXECUTE a `anon`, e o `REVOKE ... FROM PUBLIC` não tira. As outras 3 (por token) são legítimas.
4. **MÉDIA — supervisor pode assumir conta de dev** (ao vivo há 1 pessoa com vários papéis, e um deles é dev)**.** `manage-users/index.ts:154,161` lê só a primeira linha de papel (`data?.[0]?.role`), mas `user_roles` aceita vários papéis por pessoa. Se o dev alvo também tiver a linha `vendedor` (que o gatilho cria), a trava pode não reconhecê-lo e o supervisor troca e-mail e senha. O mesmo padrão pode negar acesso a um dev legítimo.
5. **MÉDIA — dossiê de BI de qualquer cliente.** `bi-share-dossier/index.ts:203` assina o link para o `clientId` que vier no corpo, sem conferir vínculo; o GET usa a chave mestra e devolve a sazonalidade de faturamento (`:152`). O link vale até 30 dias e não pode ser revogado.
6. **MÉDIA — escrita no CRM externo liberada a dev/admin**, contra a regra do próprio projeto (`AGENTS.md:110-111`): `crm-db-bridge/index.ts:1351-1353`, sem segundo fator. O catálogo externo, ao contrário, está bem travado (`_shared/external-read-only.ts`).
7. **MÉDIA — conta desativada continua usando funções.** 9 funções chamam `authorize()` sem conferir vínculo ativo (`external-db-bridge:517`, `process-scheduled-reports:178`, `send-transactional-email:62`, `external-db-inspect:25`, `connections-hub-audit:98`, `migration-health-check:11`, `auth-integrity-check:17`, `detect-new-device:41`, `webauthn:301`) e as de IA usam `authenticateRequest`, que também não confere.
8. **MÉDIA — contas de teste criadas em produção.** `sicoob-seed-qa/index.ts:16-19` cria usuários, inclusive admin, com senha única do ambiente, sem exigir segundo fator; os endereços estão no repositório público. Ao vivo, a maior parte dos vínculos de papel é de contas com nome de teste.
9. **BAIXA/MÉDIA — trilha de auditoria forjável.** `admin-audit-hook/index.ts:40-95` aceita tipo de evento e conteúdo livres de qualquer logado; a corrente de hash usa um horário que não é gravado; `audit_log` aceita `user_id` nulo (policies.md:81).
10. **BAIXA/MÉDIA — `mcp-server` guarda a identidade em variável global** (`index.ts:270,494,502`): duas chamadas simultâneas podem trocar de escopo entre si.

**Checklist**

| Item | Situação | Evidência |
|---|---|---|
| Modelo explícito | ✔ | papéis em `user_roles`, `_shared/edge-authz-manifest.ts` (113 de 113 funções classificadas) |
| RLS em 100% | ✔ | 274 tabelas (policies.md) |
| Policies testadas (positivo e negativo) | parcial | 15 arquivos em `tests/rls` e 66 cenários em `scripts/qa`; persona e visitante em skip |
| Checagem no servidor | parcial | porteiro `_shared/authorize.ts`; 188 RPCs dependem de checagem interna, com as falhas acima |
| Guarda de rota + validação no servidor | ✔ | guardas no front e RLS/porteiro atrás |
| Menor privilégio em chaves e contas de serviço | ✘ | mesma service role em 82 das 113 funções; chave MCP aceita escopo `*` |
| Segregação de papéis | parcial | quem pede não aprova no fluxo Sicoob; `is_admin` inclui supervisor e dev |
| Trilha de auditoria | parcial | existe, mas forjável |
| Contra escalada de privilégio | parcial | gatilho com aal2 em `user_roles`; achado 4 |
| Autorização por coluna | parcial | custo e segredo de integração protegidos; `profiles` e espelhos não |

**Gaps para 10/10**: padrão do banco fechado (EXECUTE só por concessão explícita); toda RPC com id recebido confere vínculo; testes negativos rodando a cada PR em banco de teste; portão cobrindo as 5 categorias; vínculo ativo conferido no porteiro único; trilha gravada só pelo servidor.

**Ações corretivas**

- **[P1] Apagar a regra antiga de upload** · Impacto: alto · Esforço: 1 h · Tipo: banco
  ```sql
  DROP POLICY "Acesso de inserção para usuários autenticados em personalization-images" ON storage.objects;
  DO $$ BEGIN
    IF (SELECT count(*) FROM pg_policies WHERE schemaname='storage' AND tablename='objects'
        AND cmd IN ('INSERT','ALL') AND coalesce(with_check, qual) LIKE '%personalization-images''%') <> 1
    THEN RAISE EXCEPTION 'sobrou policy de INSERT'; END IF;
  END $$;
  ```
  Repetir em `personalization-images-secondary` (policies.md:709). · Aceite: logado comum recebe 403 ao gravar em `verified/`.
- **[P1] Fechar as RPCs sem escopo** · Impacto: alto · Esforço: 1 dia · Tipo: banco · No começo de cada uma, conferir vínculo e lançar `42501`; em `cleanup_workspace_notification_alerts` e `check_budget_availability` (sem uso no código), revogar de `authenticated`. · Aceite: usuário da unidade A pedindo o id da unidade B recebe erro, em teste no CI.
- **[P1] Mudar o padrão do banco** · Impacto: alto · Esforço: 2 h · Tipo: banco
  ```sql
  ALTER DEFAULT PRIVILEGES FOR ROLE postgres REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC; -- com IN SCHEMA não tem efeito
  ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
    REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;
  REVOKE EXECUTE ON FUNCTION public.check_cron_jobs_failing(), public.check_rls_denials()
    FROM PUBLIC, anon, authenticated;
  ```
  Tirar `anon` das 3 `can_*`. · Aceite: função nova nasce fechada; `check:security-definer-acl` verde no `security-compliance.yml:55` e também em PR.
- **[P1] `manage-users` avaliar todos os papéis** · Impacto: alto · Esforço: 1 h · Tipo: função · `const ehDev = (data ?? []).some((r) => normalizeRole(r.role) === 'dev')`, para quem chama e para o alvo. · Aceite: teste com alvo `vendedor`+`dev`, supervisor recebe 403.
- **[P2] Vínculo ativo por padrão no porteiro** · Impacto: médio · Esforço: 4 h · Tipo: função · Arquivos: `_shared/authorize.ts`, `_shared/auth.ts` · Aceite: conta inativa recebe 403 em todas as funções com login.
- **[P2] Dossiê de BI com vínculo e revogação** · Impacto: médio · Esforço: 4 h · Conferir o cliente sob RLS antes de assinar; gravar o link em tabela com `revoked_at`. · Aceite: vendedor sem vínculo recebe 403; link revogado para de abrir.
- **[P2] Travar a escrita no CRM** · Impacto: médio · Esforço: 1 h · Remover insert/update/delete de `crm-db-bridge` ou registrar a exceção com segundo fator. · Aceite: decisão escrita no AGENTS.md e teste.
- **[P2] Ligar os testes negativos** · Impacto: alto · Esforço: 1 a 2 dias · Tipo: CI · Banco Supabase local no runner, sem tocar produção. · Aceite: `personas.test.ts` e `edge-authz-bypass.test.ts` sem skip e obrigatórios.
- **[P2] Tirar as contas de teste de produção** · Impacto: médio · Esforço: 2 h · Despublicar `sicoob-seed-qa`, desativar as contas. · Aceite: contagem zero no banco.
- **[P3] Trilha só pelo servidor; `currentCtx` passado por parâmetro** · Impacto: médio · Esforço: 1 dia · Aceite: evento inventado é recusado; teste concorrente com 2 chaves.

---

### 16. Segurança: nota 4,5 (28/11: 4)

**Por que essa nota**
- Subiu: cabeçalhos agora valem também na raiz `/`; baixar imagem de endereço externo em `analyze-logo-colors` ficou limitado; webhook de entrada ganhou limite durável; código morto de criptografia e login de teste removido; CI com auditoria de pacotes, gitleaks no histórico inteiro e CodeQL.
- Segura a nota: o incidente da chave mestra sem encerramento comprovado (achado 1), a política de conteúdo (CSP) que ainda permite script embutido, um HTML do CMS publicado sem limpeza na home, upload sem inspeção de verdade e nada de LGPD na interface.
- Piorou: `external-db-bridge` passou a contar a visitante detalhes da chave mestra do catálogo externo (nova em 08/12).
- Correção de código não é correção no ar: 26 funções mudaram depois do deploy de 15/12 e parte não cabe no teto de 100 funções do plano (EDG-55).

**Situação dos gaps de 28/11**

| Gap | Situação | Evidência no HEAD |
|---|---|---|
| Raiz `/` sem cabeçalhos | RESOLVIDO no código (produção NÃO VERIFICADA) | `vercel.json`, bloco `"source": "/"`; `scripts/verify-csp-producao.mjs` |
| CSP frouxa | ABERTO | `vercel.json`: `script-src 'unsafe-inline'`, domínios da Lovable e gpteng, `connect-src https://*.supabase.co` (aceita qualquer projeto Supabase), APIs de IA. Só 2 scripts embutidos em `index.html:61,90` |
| CORS amplo | PARCIAL | `_shared/cors.ts` restrito ao projeto fixo, mas aceita Lovable, promogifts e localhost em produção; 16 funções com `*` |
| Busca de URL do usuário (SSRF) | PARCIAL | `analyze-logo-colors/index.ts:62` sem redirecionamento, teto de 7,5 MB. Sobra em `_shared/external-fetch.ts`: aceita IPv4 dentro de IPv6, faixa 100.64/10, `localhost.` com ponto e nome DNS que aponta para IP interno; segue redirecionamento por padrão (`webhook-dispatcher/index.ts:111,265,384`, `image-proxy:88`) |
| Upload sem inspeção | ABERTO | `secure-upload/index.ts`: tipo informado pelo cliente, pasta livre, sem limite próprio; sem chave do VirusTotal o arquivo passa; 13 de 14 buckets sem lista de tipos |
| Webhook sem anti-repetição | PARCIAL | `webhook-inbound/index.ts`: limite durável e 1 MiB; sem horário assinado; grava corpo com assinatura inválida (`:119-128`) |
| CVEs | PARCIAL | npm auditado (`security.yml`); imports das funções não: 5 versões fixas de `supabase-js` e uma sem versão, `std` 0.168/0.177/0.190, `xlsx@0.18.5` em `process-batch-export/index.ts:2` (só escrita) |
| Código morto (`encryption.ts`, `QuickTestLogin`) | RESOLVIDO | removidos; `signUp` segue em `AuthContext.tsx:332` sem uso |
| LGPD | ABERTO | nenhuma página de privacidade ou consentimento em `src`; newsletter sem data de consentimento; `login_attempts` fora de `cleanup_security_logs` |
| Pentest | ABERTO | sem registro |

**Achados novos**

1. **CRÍTICA até prova em contrário — incidente `migrate-helper`, já registrado em DOC-42 e PLC-33 e ainda aberto.** A função antiga foi neutralizada em 11/09/2026 (`3f6663f04`) e hoje responde 410. O encerramento não está provado: nenhum documento comprova troca de credencial.
   - **Qual banco:** no período, o `supabase/config.toml` apontava para o projeto Supabase **antigo**, da Lovable. O repositório só passou a apontar para o oficial em 12/09 (`105784ddc`). A evidência indica o projeto antigo e não prova exposição do oficial.
   - **O que falta saber:** se o projeto antigo ainda está no ar (NÃO VERIFICADO: sem acesso). A edição de 28/11 não viu este caso.
   - O passo a passo foi entregue ao dono fora do repositório, porque este documento é público e o caso não está encerrado.
2. **MÉDIA — PIOROU: detalhes de chave para visitante.** `external-db-bridge/index.ts:470-487` responde a `?op=creds_health` sem login: existência, origem, tamanho e os 4 últimos caracteres da chave mestra do catálogo externo (`_shared/credentials.ts`). Commit e3725c71f (08/12). Na irmã `crm-db-bridge:1206-1235` o mesmo pedido exige dev. Não permite entrar, mas confirma chave vazada e ajuda ataque dirigido.
3. **MÉDIA — HTML do CMS sem limpeza na home.** `src/components/cms/CmsSections.tsx:14` publica o HTML do banco direto (`src/pages/Index.tsx:311`, commit 90a0d386a). Quem escreve é supervisor (policies.md:114-116). Como a CSP aceita script embutido e a sessão fica no `localStorage`, um supervisor (ou a conta dele roubada) captura a sessão de um dev.
4. **MÉDIA — `dropbox-list` lista qualquer pasta para visitante** (`index.ts:10,33-75`): caminho livre, raiz por padrão, com miniaturas. Só tem efeito se `DROPBOX_ACCESS_TOKEN` existir (NÃO VERIFICADO).
5. **MÉDIA — dados de colaboradores e fornecedores para todo logado, cooperativas inclusive.** `espelho_colaboradores` (nome, e-mail, matrícula, cargo, admissão), `espelho_fornecedores` (cerca de 1,9 mil linhas, condições de pagamento) e `espelho_transportadoras` (frete) têm leitura `true` (policies.md:179-181). Negócio: cliente vê condição comercial de fornecedor.
6. **MÉDIA — mapa do banco em repositório público.** Policies, corpo das funções, agenda de rotinas, nomes do cofre e lista de falhas abertas. Encurta o trabalho de um atacante. Decisão do dono.
7. **BAIXA/MÉDIA — IP informado pelo próprio cliente.** 11 funções usam, para limite, decisão ou registro, o primeiro valor de `x-forwarded-for`, que o cliente escolhe: `favorites-public-react:60`, `collections-public-react:52`, `comparisons-public-react:53`, `magic-up-public-share:77`, `validate-access:91` (lista de IP permitido), `kit-public-view:70`, `detect-new-device:49`, `step-up-verify:84`, `force-global-logout:172,202`, `webhook-inbound:93`, `get-visitor-info:28`; também na trilha de `manage-users:180,369`, `mcp-server:148,382`, `block-ip-temporarily:112` e `admin-audit-hook:81`. O leitor seguro já existe: `_shared/client-ip.ts` (b1ce8ba6b).
8. **BAIXA — erro interno devolvido ao cliente** em 82 das 113 funções (contagem por padrão de texto; pode ter falso positivo).
9. **BAIXA — IP do visitante vai a um serviço de geolocalização de terceiro** (`get-visitor-info/index.ts:38`) sem aviso ao titular; também é ponto de LGPD.
10. **BAIXA — `connection-test-runner.ts:163,185,223,279`** chama endereço configurado sem o filtro de rede interna (só dev).

**Segredos no histórico** (`git log --all -p -G`, 24.149 commits em todas as referências): chaves JWT só com papel `anon`, de 4 projetos; nenhuma service role em claro; `.env` antigos com valores de exemplo; nenhuma chave de Resend, OpenAI, GitHub, AWS real ou PEM. O único registro que abria algo é o do incidente do item 1. Também não há endereço de conector MCP, token de webhook do Bitrix24 nem senha de banco: o que aparece são exemplos de teste. Varredura por padrão não prova ausência de formatos desconhecidos.

**OWASP Top 10**

| Risco | Situação |
|---|---|
| A01 Controle de acesso | parcial: RPCs sem escopo, dossiê de BI, regra de upload anulada |
| A02 Criptografia | parcial: HTTPS e HSTS; segredos de integração em texto comum |
| A03 Injeção | parcial: SQL parametrizado; HTML do CMS sem limpeza |
| A04 Desenho inseguro | parcial: step-up emite o código a quem devia prová-lo |
| A05 Configuração | parcial: CSP, padrão de EXECUTE, Auth sem prova |
| A06 Componentes | parcial: npm auditado, Deno não |
| A07 Autenticação | parcial: ver dimensão 2 |
| A08 Integridade | parcial: Actions fixadas por hash; webhook sem anti-repetição |
| A09 Registro e alerta | parcial: trilha forjável; `error-monitor` não publicada |
| A10 SSRF | parcial: filtro com furos |

**Checklist**

| Item | Situação | Evidência |
|---|---|---|
| OWASP Top 10 | parcial | tabela acima |
| CSP, HSTS, XFO, XCTO | parcial | todos no código; XFO só em `public/_headers` (na Vercel é coberto por `frame-ancestors 'self'`); CSP frouxa |
| CORS restrito | parcial | 16 funções com `*`, 6 delas feitas para navegador ou terceiros |
| CVEs tratados | parcial | npm sim, Deno não |
| Rotação de segredos | ✘ | runbook existe, nenhuma troca comprovada |
| Criptografia em trânsito e em repouso | parcial | em trânsito sim; repouso é do Supabase (NÃO VERIFICADO); sem criptografia por campo |
| LGPD | ✘ | sem política, consentimento, canal do titular ou prazo de guarda completo |
| Limpeza de entrada e saída | parcial | Zod em muitas funções; CMS sem limpeza |
| Upload seguro | parcial | `sicoob-document-ingest` é o bom exemplo (bytes, hash, quarentena, antivírus obrigatório); `secure-upload` não |
| Chaves com escopo | ✘ | uma service role para tudo |
| Webhook assinado | parcial | HMAC sim, anti-repetição não |
| CSRF | ✔ | token no cabeçalho, sem cookie de sessão |
| Service worker | ✔ | só mesma origem; não guarda HTML, JS nem API |
| Pentest | ✘ | nenhum |

**Gaps para 10/10**: rotação feita e periódica; CSP com hash ou nonce; HTML sempre limpo; todo arquivo inspecionado pelos bytes; saída de rede com lista de destinos; Deno travado e auditado; LGPD completa; pentest externo anual; publicação das funções comprovada por versão.

**Ações corretivas**

- **[P0] Encerrar o incidente `migrate-helper`** · ver dimensão 2.
- **[P1] Fechar `creds_health`** · Impacto: médio · Esforço: 30 min · Tipo: função · `external-db-bridge/index.ts:470`: mover para depois do `authorize` com papel dev e tirar tamanho e final da chave. · Aceite: visitante recebe 401; teste cobre.
- **[P1] Sanitizar o HTML do CMS** · Impacto: alto · Esforço: 2 h · Tipo: front · Hoje `dompurify` só existe como dependência indireta (`package.json`, `overrides`); declarar como direta.
  ```tsx
  const limpo = useMemo(() => DOMPurify.sanitize(html ?? '', { USE_PROFILES: { html: true } }), [html]);
  ```
  · Aceite: `<img src=x onerror=...>` salvo no CMS não executa.
- **[P1] CSP sem script embutido** · Impacto: alto · Esforço: 1 dia · Tipo: configuração · `vercel.json`, `public/_headers`, `index.html:61,90` · Trocar `'unsafe-inline'` por hash dos 2 scripts, tirar Lovable, gpteng e APIs de IA, fixar o endereço do projeto Supabase. Publicar antes em modo relatório. · Aceite: `verify-csp-producao.mjs` reprova `unsafe-inline`; site sem erro de CSP.
- **[P1] Upload com inspeção real** · Impacto: alto · Esforço: 1 a 2 dias · Tipo: função + banco · Usar o fluxo de `sicoob-document-ingest` em `secure-upload`; `allowed_mime_types` e tamanho em todos os buckets; sem antivírus, quarentena. · Aceite: executável renomeado para `.png` é recusado.
- **[P2] Completar o filtro de rede** · Impacto: médio · Esforço: 4 h · `_shared/external-fetch.ts`: bloquear IPv4 em IPv6, 100.64/10, ponto final e `.internal`; resolver DNS antes; `redirect: "manual"` por padrão com nova checagem. · Aceite: os 6 casos que passaram no meu teste local são recusados.
- **[P2] IP confiável em todas** · Impacto: médio · Esforço: 2 h · Trocar por `_shared/client-ip.ts` nas funções listadas, com regra no CI proibindo ler `x-forwarded-for` direto. · Aceite: busca por texto dá zero fora do leitor.
- **[P2] Restringir os espelhos** · Impacto: médio · Esforço: 2 h · Tipo: banco · Leitura só para equipe interna; tela que precisa de nome usa view sem dado comercial. · Aceite: papel de cooperativa lê 0 linhas.
- **[P2] Webhook com horário e id únicos** · Impacto: médio · Esforço: 4 h · Assinar `timestamp.corpo`, recusar acima de 5 min, `UNIQUE (endpoint_id, event_id)`, não gravar corpo inválido. · Aceite: reenvio idêntico não reprocessa.
- **[P2] `dropbox-list` com pasta fixa** · Impacto: médio · Esforço: 1 h · Aceite: caminho fora da pasta curada recebe 403.
- **[P2] LGPD mínima** · Impacto: alto (legal) · Esforço: 2 a 3 dias, mais texto do jurídico · Página de privacidade, consentimento com data na newsletter, prazo de guarda para `login_attempts`, exportar e apagar dado do titular. · Aceite: política publicada e rotina de limpeza rodando.
- **[P2] Decidir repositório público ou privado** · Impacto: médio · Esforço: 15 min do dono · Tipo: decisão · Não substitui a rotação. · Aceite: decisão registrada.
- **[P3] Unificar versões das funções e auditar o Deno** · Impacto: médio · Esforço: 1 dia · `deno.json` com versões únicas e `deno.lock`. · Aceite: 1 versão de `supabase-js`; CI falha com CVE alto.
- **[P3] Mensagem de erro genérica** · Impacto: baixo · Esforço: 1 dia · Resposta padrão com `request_id`, detalhe só no log. · Aceite: regra no CI.
- **[P3] Pentest externo** · Impacto: alto · Esforço: contratação · Depois das ações P0 e P1. · Aceite: relatório e correções.

---

## Conferências ao vivo (25/12/2026, só leitura)

| Pergunta | Resposta |
|---|---|
| As RPCs do step-up e as 4 RPCs sem escopo são executáveis por qualquer logado? | Sim, todas |
| `check_cron_jobs_failing` e `check_rls_denials` abertas a visitante? | Sim |
| A regra antiga de upload ainda existe? | Sim, ao lado da nova; vale a mais larga |
| Segundo fator verificado | admin 1 de 2, dev 1 de 2, demais papéis 0 |
| Contas inativas com sessão aberta / chaves MCP ativas | 0 / 0 |
| Valor de segredo de integração legível por logado | Não |
| Uso do logout global e do step-up | logout 0 vezes; step-up 2 eventos |
| Proteção de segredos do GitHub | alertas 0; bloqueio no push ligado |
| Dependabot | 1 alerta aberto, médio: `postcss-selector-parser` 7.1.6 (CVE-2026-144684, corrigido em 7.1.8) |
| Artefatos de CI com cópia do banco | Nenhum nos 100 mais recentes, 0 releases |

**NÃO VERIFICADO:** configuração do Auth (cadastro público, senha mínima, senhas vazadas, expiração, hook ativo); data de criação das chaves; existência de `DROPBOX_ACCESS_TOKEN` e `VIRUSTOTAL_API_KEY`; cabeçalhos servidos em produção; código de fato publicado em cada função.
