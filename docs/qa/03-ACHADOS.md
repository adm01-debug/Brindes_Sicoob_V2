# 03 — Achados, agrupados por causa raiz

Auditoria de QA somente-leitura. Varredura em 22–23/11/2026 (commit `54e7819`) por 16 auditores de camada;
**revalidação integral em 01/12/2026 contra `origin/main` em `e70fe6c`**, 124 commits e 497 arquivos depois.
Cada achado passou por um refutador adversarial independente, encarregado de derrubá-lo lendo o código atual.

| | |
|---|---|
| Achados levantados | 144 |
| **Confirmados no código de hoje** | **113** |
| Caídos na verificação | 31 (21 já corrigidos entre 23/11 e 01/12, 4 com proteção existente, 4 sem aplicação, 1 trecho divergente, 1 genérico demais) |
| Severidade dos confirmados | 4 Críticas · 25 Altas · 60 Médias · 24 Baixas |
| Causas raiz | 16 grupos |

> O numerador `F-NNN` é estável e é o que o plano (`04-PLANO.md`) referencia no campo "Achados resolvidos".
> Severidade é a **corrigida pelo refutador**, não a alegada pelo auditor original.

---

## CR-01 — Escalada de privilégio pela função de administração de usuários

**Causa raiz comum:** `manage-users` confia no papel do chamador sem segundo fator e sem travar a criação de papel acima do próprio, e a exclusão de usuário encontra ~57 referências a `auth.users(id)` sem `ON DELETE`.

**Ocorrências confirmadas:** 3 · **pior severidade:** Critica · **IDs:** F-045, F-115, F-085

#### F-045 — manage-users: supervisor cria conta com papel dev/admin e troca a senha de um dev — escalada de privilégio completa

- **Severidade:** Critica · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** EDGE FUNCTIONS / AUTENTICAÇÃO E AUTORIZAÇÃO
- **Evidência (código de 01/12):**
  - `supabase/functions/manage-users/index.ts:10` — `const roleSchema = z.enum(['dev', 'supervisor', 'vendedor', 'admin', 'manager']);`
  - `supabase/functions/manage-users/index.ts:99` — `if (sopErr || !isSupOrAbove) { return jsonRes(..., 'Apenas supervisores podem gerenciar usuários', 403); }`
  - `supabase/functions/manage-users/index.ts:124` — `if (payload.role && payload.role !== 'vendedor' && newUser.user) { ... .update({ role: payload.role })`
- **Causa raiz:** A única barreira é `is_supervisor_or_above(caller.id)` (linha 92-101), que é verdadeira para supervisor e para o alias legado admin. Depois disso nenhuma ação compara o papel concedido nem o papel do ALVO com o papel do CALLER: `create` aceita role='dev' no schema e grava via service_role; `update_password`/`update_email`/`delete` agem sobre qualquer user_id. O próprio arquivo prova que os autores conheciam o risco: 
- **Impacto no negócio:** Quem tem perfil de supervisor pode, sozinho, criar uma conta de desenvolvedor com a senha que quiser (ou trocar a senha do desenvolvedor atual) e assumir o controle técnico total do sistema — segredos, conexões externas, catálogo e banco.
- **Verificação adversarial:** Arquivo intacto desde 54e7819 (`git log 54e7819..HEAD -- supabase/functions/manage-users/index.ts` nao retorna nada). Li o handler: a unica barreira e o RPC `is_supervisor_or_above(caller.id)` em manage-users/index.ts:92-101 — verdadeiro para supervisor e para o alias legado 'admin' (`_shared/authorize.ts:58-60` mapeia admin/manager -> supervisor; `_shared/auth.ts:80-84` idem). Depois disso: (a) linha 10 `roleSchema` inclui 'dev' e a linha 124 gr
- **Etapas previstas no plano:** 1

#### F-115 — manage-users deixa supervisor criar conta com papel 'dev' e trocar a senha de qualquer usuario, contornando o guard de promote_role

- **Severidade:** Critica · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** SEGURANCA TRANSVERSAL
- **Evidência (código de 01/12):**
  - `supabase/functions/manage-users/index.ts:10` — `const roleSchema = z.enum(['dev', 'supervisor', 'vendedor', 'admin', 'manager']);`
  - `supabase/functions/manage-users/index.ts:14` — `CreateSchema: action 'create' ... role: roleSchema.optional()`
  - `supabase/functions/manage-users/index.ts:124` — `if (payload.role && payload.role !== 'vendedor' && newUser.user) { ... .from('user_roles').update({ role: payload.role }) }`
- **Causa raiz:** O unico gate da funcao e `is_supervisor_or_above(caller.id)` (linha 95), que em supabase/migrations/20260922165000_scope_public_role_helpers_to_actor.sql:141-146 aceita os papeis dev, supervisor, admin e manager. A acao `promote_role` foi endurecida com step-up de senha, justificativa obrigatoria, auditoria em admin_audit_log e bloqueio explicito de 'dev' (linha 205). As acoes `create` e `update_password` nao receber
- **Impacto no negócio:** Um supervisor (papel operacional, nao de TI) consegue se tornar dev do portal em um unico request: cria uma conta com papel dev e senha propria, ou simplesmente redefine a senha da conta dev existente e entra com ela. Dev e o papel de maior poder do sistema — passa a mexer em conexoes, segredos e dados de todas as coop
- **Verificação adversarial:** Confirmado no HEAD; `git log 54e7819..HEAD -- supabase/functions/manage-users/index.ts` nao retorna nenhum commit, o arquivo esta intocado (265 linhas). Li o handler inteiro: o unico gate e a RPC is_supervisor_or_above(caller.id) nas linhas 92-100, e o corpo dessa funcao em supabase/migrations/20260922165000_scope_public_role_helpers_to_actor.sql:129-148 aceita role IN ('dev','supervisor','admin','manager'). A partir dai: (a) CreateSchema (linha 
- **Etapas previstas no plano:** 2

#### F-085 — Deletar um usuário no painel de admin quebra: ~57 colunas referenciam auth.users(id) sem ON DELETE

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** BANCO / INTEGRIDADE, INDICES E SCHEMA
- **Evidência (código de 01/12):**
  - `supabase/functions/manage-users/index.ts:166` — `const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(payload.user_id);`
  - `supabase/migrations/20260912180000_sicoob_finance_artwork.sql:14` — `created_by uuid NOT NULL REFERENCES auth.users(id),`
  - `supabase/migrations/20260912180000_sicoob_finance_artwork.sql:35` — `created_by uuid NOT NULL REFERENCES auth.users(id),   updated_by uuid NOT NULL REFERENCES auth.users(id),`
- **Causa raiz:** Sessenta declarações REFERENCES auth.users(id) foram escritas sem cláusula ON DELETE, então vale o padrão NO ACTION. Nas colunas NOT NULL (created_by/updated_by de sicoob_order_payments, created_by de sicoob_order_invoices, requester_id de sicoob_approval_requests, manager_id de sicoob_manager_audit, received_by, uploaded_by) nem SET NULL seria possível sem alterar a coluna. A edge manage-users chama auth.admin.delet
- **Impacto no negócio:** O administrador não consegue excluir um usuário que já criou qualquer pedido, pagamento, nota, solicitação de aprovação ou recebimento — e recebe uma mensagem de erro de banco em inglês, sem explicação do que fazer. Na prática, desligamentos não são concluídos no sistema.
- **Verificação adversarial:** Confere e nada foi corrigido. Contei no HEAD 80 declarações `REFERENCES auth.users(id)` sem `ON DELETE` nas migrations, contra 54 com cláusula; nenhuma migration posterior faz DROP/ADD CONSTRAINT nessas FKs (grep por DROP CONSTRAINT em *_fkey de created_by/requester_id/manager_id/uploaded_by/received_by não devolve nada). Os trechos citados estão intactos: `20260912180000_sicoob_finance_artwork.sql:14` (`created_by uuid NOT NULL REFERENCES auth.u
- **Etapas previstas no plano:** 2

---

## CR-02 — Segredo de integração guardado e trafegado em texto puro

**Causa raiz comum:** `integration_credentials.secret_value` é texto puro, a tabela está na publicação realtime com `REPLICA IDENTITY FULL` e o front assina essas mudanças; um teste de conexão ainda manda chave na query string.

**Ocorrências confirmadas:** 3 · **pior severidade:** Critica · **IDs:** F-103, F-116, F-108

#### F-103 — Valor de todo segredo de integração fica em texto puro e chega ao navegador por Realtime

- **Severidade:** Critica · **Confiança:** confirmado · **Status:** RASTREADO · **precisa de aprovação humana**
- **Camada:** INTEGRACOES EXTERNAS E WEBHOOKS
- **Evidência (código de 01/12):**
  - `supabase/migrations/20260423145604_f3748654-19e3-4d8c-bc72-bcfeee5df79c.sql:5` — `secret_value text NOT NULL,`
  - `supabase/migrations/20260429163441_align_integration_credentials_rls_with_dev.sql:25` — `CREATE POLICY "Admins and devs can view integration credentials" ... USING (has_role(auth.uid(),'admin') OR has_role(auth.uid(),'dev'))`
  - `supabase/migrations/20261118130100_enable_scoped_business_realtime.sql:95` — `ALTER TABLE public.integration_credentials REPLICA IDENTITY FULL;`
- **Causa raiz:** A coluna `secret_value` é `text` sem cifragem. A policy de SELECT libera a linha inteira para qualquer `admin` ou `dev` via PostgREST, e a tabela está na publicação `supabase_realtime` com `REPLICA IDENTITY FULL`, então cada INSERT/UPDATE/DELETE empurra a linha completa (com `secret_value`) para o canal assinado pelo navegador em /admin/conexoes. A edge `secrets-manager` foi escrita justamente para nunca devolver o v
- **Impacto no negócio:** Quem tem perfil admin ou dev no portal consegue ler, do próprio navegador, as chaves de CRM, catálogo externo, Bitrix, GitHub e afins em texto puro — inclusive chaves de escrita de outros sistemas. Um único acesso admin comprometido entrega todas as integrações da empresa.
- **Verificação adversarial:** Confere integralmente no ledger atual. `secret_value text NOT NULL` sem cifragem em supabase/migrations/20260423145604_...sql:5; a policy de SELECT vigente é a de 20260429163441_align_integration_credentials_rls_with_dev.sql:25, que libera a linha inteira para admin OU dev via PostgREST (as 4 policies admin-only originais foram dropadas no mesmo arquivo); e 20261118130100_enable_scoped_business_realtime.sql:95 faz `ALTER TABLE public.integration_
- **Etapas previstas no plano:** 3

#### F-116 — Tabela integration_credentials (secret_value em texto puro) esta na publicacao realtime com REPLICA IDENTITY FULL e o front assina event '*' — segredos viajam para o navegador

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO · **precisa de aprovação humana**
- **Camada:** SEGURANCA TRANSVERSAL
- **Evidência (código de 01/12):**
  - `src/components/admin/connections/CredentialsChangedBanner.tsx:41` — `{ event: '*', schema: 'public', table: 'integration_credentials' }`
  - `supabase/migrations/20261118130100_enable_scoped_business_realtime.sql:95` — `ALTER TABLE public.integration_credentials REPLICA IDENTITY FULL;`
  - `supabase/migrations/20260425175855_1bd28a0b-604c-4fe0-a3dc-7dc9a268a65f.sql:1` — `ALTER PUBLICATION supabase_realtime ADD TABLE public.integration_credentials;`
- **Causa raiz:** O banner da tela /admin/conexoes precisa de um unico campo (`secret_name`) para avisar "credencial mudou", mas postgres_changes nao filtra colunas: o payload entregue ao navegador e a linha inteira, incluindo `secret_value` em texto puro (que guarda, entre outros, EXTERNAL_PROMOBRIND_SERVICE_ROLE_KEY e EXTERNAL_CRM_SERVICE_ROLE_KEY, conforme src/components/admin/connections/secretWhitelist.ts:11,14). `REPLICA IDENTIT
- **Impacto no negócio:** As chaves privilegiadas das integracoes externas (catalogo e CRM) saem do banco e chegam em texto puro ao navegador de qualquer admin/dev que esteja com a tela de conexoes aberta — ficam em memoria da aba, no inspetor de rede e em qualquer captura de erro do front. Um notebook comprometido ou uma extensao de navegador 
- **Verificação adversarial:** Os tres trechos continuam no HEAD e nenhum commit do intervalo os toca (`git log 54e7819..HEAD` vazio para CredentialsChangedBanner.tsx e para 20261118130100). A tabela segue na publicacao (20260425175855_...:1-2) e com REPLICA IDENTITY FULL reafirmado em 20261118130100_enable_scoped_business_realtime.sql:95; o banner assina event:'*' em src/components/admin/connections/CredentialsChangedBanner.tsx:38-58 usando apenas row.secret_name (linha 48-50
- **Etapas previstas no plano:** 2

#### F-108 — Service-role key de projeto externo é enviada na query string do teste de conexão

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO · **precisa de aprovação humana**
- **Camada:** INTEGRACOES EXTERNAS E WEBHOOKS
- **Evidência (código de 01/12):**
  - `supabase/functions/_shared/connection-test-runner.ts:164` — `const res = await fetch(`${url}/rest/v1/?apikey=${key}`, {`
  - `supabase/functions/_shared/connection-test-runner.ts:348` — `(await getCredential(`${prefix}_SERVICE_ROLE_KEY`, service)) || "";`
- **Causa raiz:** `pingSupabase` repete a credencial na URL (`?apikey=${key}`) além de já mandá-la nos headers `apikey` e `Authorization`. A chave usada é a resolvida para `EXTERNAL_CRM_SERVICE_ROLE_KEY` / `EXTERNAL_PROMOBRIND_SERVICE_ROLE_KEY`, isto é, chave de acesso total aos projetos externos.
- **Impacto no negócio:** A chave de acesso total do CRM e do catálogo externo é gravada em texto puro nos logs de acesso desses projetos e em qualquer proxy no caminho, a cada teste de conexão — e o teste roda também pelo cron de conexões, não só quando alguém clica. Vazamento de chave por log é invisível e exige rotação.
- **Verificação adversarial:** Li `supabase/functions/_shared/connection-test-runner.ts` no HEAD: `git log --oneline 54e7819..HEAD` nesse arquivo nao retorna nada (zero commits desde 22/11), e a linha 164 continua `await fetch(`${url}/rest/v1/?apikey=${key}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } })` — a mesma credencial vai na query string e nos dois headers. A chave e a resolvida em 347-348 (`getCredential(`${prefix}_SERVICE_ROLE_KEY`)`, prefix `EXTERNAL
- **Etapas previstas no plano:** 1

---

## CR-03 — A alçada e a competência da verba são decididas em lugares diferentes, com fontes diferentes

**Causa raiz comum:** O limite por categoria nunca entra em vigor (tipo incompatível), a competência vem de três relógios distintos, a escalação à Diretoria é um booleano do cliente e o status/total do pedido não têm domínio garantido.

**Ocorrências confirmadas:** 9 · **pior severidade:** Alta · **IDs:** F-000, F-082, F-001, F-076, F-040, F-083, F-041, F-084, F-088

#### F-000 — Alçada por categoria nunca dispara: pa_category_thresholds.category_id é INTEGER e product_categories.id é UUID

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** INTERFACE / FORMULARIOS, ACOES E ESTADOS
- **Evidência (código de 01/12):**
  - `supabase/migrations/20260504211811_2c878015-23d1-40c7-8b0b-2a442cf2411e.sql:5` — `category_id INTEGER,`
  - `src/pages/admin/AdminVerbasPage.tsx:199` — `category_id: parseInt(newCategoryThreshold.category_id),`
  - `src/pages/admin/AdminVerbasPage.tsx:418` — `{categories.find(c => c.id === String(ct.category_id))?.name || ct.category_id}`
- **Causa raiz:** A tabela pa_category_thresholds foi criada com category_id INTEGER, mas product_categories.id é UUID (src/integrations/supabase/types.ts: product_categories.Row.id: string; pa_category_thresholds.Row.category_id: number | null). Na escrita, AdminVerbasPage faz parseInt() do UUID escolhido no Select, gravando NaN (vira NULL) ou um número aleatório formado pelos primeiros dígitos do UUID. Na leitura, exceedsCategoryThr
- **Impacto no negócio:** O limite de aprovação por categoria (ex.: brindes especiais com teto menor) está configurável na tela mas não vale nada: pedidos acima desse teto passam sem aprovação, e a tabela do admin mostra um número no lugar do nome da categoria.
- **Verificação adversarial:** Conferido no HEAD. supabase/migrations/20260504211811_2c878015-23d1-40c7-8b0b-2a442cf2411e.sql:5 ainda cria category_id INTEGER com UNIQUE(pa_id, category_id); grep por pa_category_thresholds em todas as migrations devolve apenas esse CREATE, duas migrations de RLS (20260514211229, 20261007233000) e um indice — nenhum ALTER COLUMN de tipo. product_categories.id e string (src/integrations/supabase/types.ts:6889) e pa_category_thresholds.Row.catego
- **Etapas previstas no plano:** 3

#### F-082 — Limite de alçada por categoria nunca dispara: pa_category_thresholds.category_id é INTEGER contra product_categories.id UUID

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** BANCO / INTEGRIDADE, INDICES E SCHEMA
- **Evidência (código de 01/12):**
  - `supabase/migrations/20260504211811_2c878015-23d1-40c7-8b0b-2a442cf2411e.sql:5` — `category_id INTEGER,`
  - `src/pages/admin/AdminVerbasPage.tsx:199` — `category_id: parseInt(newCategoryThreshold.category_id),`
  - `src/pages/admin/AdminVerbasPage.tsx:418` — `{categories.find(c => c.id === String(ct.category_id))?.name || ct.category_id}`
- **Causa raiz:** A coluna foi declarada INTEGER e sem FOREIGN KEY, mas a chave da categoria no sistema é UUID (product_categories.id, UUID — e o id de categoria que chega no item do carrinho é string). Como não há FK, o banco aceita qualquer inteiro. O formulário de admin faz parseInt() de um UUID: se o UUID começa por letra o resultado é NaN, que o supabase-js serializa como null; se começa por dígito, parseInt trunca no primeiro ca
- **Impacto no negócio:** O limite de aprovação por categoria que o administrador cadastra na tela de Verbas nunca entra em vigor: pedidos acima do limite de uma categoria passam sem exigir aprovação, e a tela ainda mostra o limite como se estivesse configurado.
- **Verificação adversarial:** Ainda existe no HEAD, sem nenhuma correção no intervalo. `supabase/migrations/20260504211811_...sql:5` continua `category_id INTEGER,` sem FOREIGN KEY, e nenhuma migration posterior altera o tipo (grep por `pa_category_thresholds` nas 590 migrations só devolve as policies de 20260514211229 e a lista de 20261007233000). Do outro lado, `src/integrations/supabase/types.ts:6889` declara `product_categories.id: string` (UUID). O form continua gravando
- **Etapas previstas no plano:** 2

#### F-001 — Aba "Por Categoria" do /admin/verbas nunca carrega: fetchCategoryData não roda na montagem, deixando a tabela e o select de Categoria vazios

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** INTERFACE / FORMULARIOS, ACOES E ESTADOS
- **Evidência (código de 01/12):**
  - `src/pages/admin/AdminVerbasPage.tsx:161` — `useEffect(() => { fetchData(); }, []);`
  - `src/pages/admin/AdminVerbasPage.tsx:88` — `const fetchCategoryData = async () => {`
  - `src/pages/admin/AdminVerbasPage.tsx:410` — `{categoryThresholds.length === 0 ? (`
- **Causa raiz:** fetchCategoryData() popula tanto categoryThresholds quanto categories, mas só é chamada em handleSaveCategoryThreshold (linha 201) e handleDeleteCategoryThreshold (linha 214). O único useEffect de montagem (linha 159) chama apenas fetchData(). Resultado: ao abrir a página, categoryThresholds=[] e categories=[]. A aba exibe o estado vazio mesmo havendo registros, e o Select de Categoria do diálogo "Novo Limite" não te
- **Impacto no negócio:** A funcionalidade "Limites por Categoria" é inoperante na prática: o admin não consegue cadastrar nenhum limite e os limites que já existam no banco aparecem como "Nenhum limite específico cadastrado".
- **Verificação adversarial:** Conferido no HEAD. O unico useEffect de montagem continua chamando so fetchData(): src/pages/admin/AdminVerbasPage.tsx:161 (`useEffect(() => { fetchData(); }, []);`). fetchCategoryData esta declarada em :88 e e invocada apenas em :205 (handleSaveCategoryThreshold) e :218 (handleDeleteCategoryThreshold). Como ela e a unica fonte de categoryThresholds (:93) e de categories (:99), ao abrir a pagina os dois ficam [] (estados iniciais em :85 e :86), a
- **Etapas previstas no plano:** 1

#### F-076 — A escalação para a Diretoria é um booleano enviado pelo cliente; o limiar por cooperativa configurado no admin não é lido por nenhuma função

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** RASTREADO · **precisa de aprovação humana**
- **Camada:** BANCO / FUNÇÕES, TRIGGERS E SECURITY DEFINER
- **Evidência (código de 01/12):**
  - `supabase/migrations/20261008010000_fix_plpgsql_lint_failures.sql:1236` — `v_target_status text := CASE WHEN p_is_escalated THEN 'escalated_to_board' ELSE 'waiting_approval' END;`
  - `src/services/sicoob/orderService.ts:109` — `p_threshold: 0,     p_is_escalated: true,`
  - `src/pages/admin/sicoob/tabs/CooperativasTab.tsx:143` — `alcada_superior_threshold: parseFloat(formData.get("alcada") as string || "50000"),`
- **Causa raiz:** Até 20260912120000 o nível de alçada era decidido no banco: o trigger `trigger_sicoob_order_flow_intelligence` lia `cooperativas.alcada_superior_threshold` e reescrevia `pending` para `waiting_approval` ou `escalated_to_board`. Esse trigger foi removido (por um motivo legítimo: ele rodava depois das guardas formais) e a decisão migrou para a RPC `request_sicoob_order_approval`, que recebe `p_is_escalated` do cliente.
- **Impacto no negócio:** Um pedido de qualquer valor pode ser aprovado pelo gerente do próprio PA sem passar pela Diretoria, e o limite por cooperativa que o administrador digita na tela não muda nada no sistema.
- **Verificação adversarial:** Conferido no HEAD. (1) `alcada_superior_threshold` e escrita pela UI (src/pages/admin/sicoob/tabs/CooperativasTab.tsx:143, src/pages/admin/AdminSingularesPage.tsx:303-304) e lida por NENHUMA funcao do banco: grep repo-wide so acha a criacao da coluna (20260504153856:2, 20260519121302:11) e o trigger ja derrubado em 20260912120000:340. (2) A definicao vigente de `request_sicoob_order_approval` e 20261008010000:1229 (nenhuma redefinicao depois) e d
- **Etapas previstas no plano:** 3

#### F-040 — Telas de verba leem a competencia em fuso local (ou sem periodo nenhum), enquanto o debito usa EXTRACT do created_at no servidor

- **Severidade:** Media · **Confiança:** confirmado · **Status:** EXECUTADO
- **Camada:** REGRAS DE NEGOCIO — src/lib/sicoob/**, src/lib/access/**, sr
- **Evidência (código de 01/12):**
  - `src/services/sicoob/budgetService.ts:14` — `export function currentBudgetPeriod(): BudgetPeriod { const now = new Date(); return { year: now.getFullYear(), month: now.getMonth() + 1 }; }`
  - `src/services/sicoob/managerStatsService.ts:48` — `.eq('ano', now.getFullYear())     .eq('mes', now.getMonth() + 1);`
  - `src/hooks/sicoob/useSicoobBudget.ts:12` — `return sicoobBudgetService.getBudgetByPa(profile.pa_id); // usa o default local`
- **Causa raiz:** O gatilho financeiro resolve a competencia com EXTRACT sobre created_at (timestamptz), o que no servidor Supabase cai em UTC — e e por isso que usePaBudget.ts:29-30 usa deliberadamente getUTCFullYear/getUTCMonth ("resolve a competência em UTC como o banco canônico", fixado em teste). Tres leitores nao seguiram esse contrato: budgetService.currentBudgetPeriod e managerStatsService.loadBudgetTotals usam getFullYear/get
- **Impacto no negócio:** O gerente do PA decide compra olhando um saldo que nao e o saldo que sera debitado. No dashboard do PA, se a verba do mes seguinte ja foi cadastrada, o "disponivel" mostrado e o do mes que vem — numero maior do que o real, convidando a gastar o que nao existe neste mes. Na virada de mes (3 horas por mes), a carteira do
- **Verificação adversarial:** Confere parcialmente: dois dos quatro locais foram corrigidos, dois seguem lendo a competencia em fuso local. Seguem errados: src/services/sicoob/budgetService.ts:14-17 (`currentBudgetPeriod` com getFullYear/getMonth), que e o default de getBudgetByPa e listBudgetAudit e portanto decide o que src/hooks/sicoob/useSicoobBudget.ts:12 e src/pages/sicoob/PAWalletPage.tsx:320 pedem; e src/services/sicoob/managerStatsService.ts:43-49 (`.eq('ano', now.ge
- **Etapas previstas no plano:** 3

#### F-083 — Competência da verba (ano/mes) é derivada de três relógios diferentes: o banco usa o fuso da sessão sobre created_at, dois hooks usam o mês local do navegador e um usa UTC

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** BANCO / INTEGRIDADE, INDICES E SCHEMA
- **Evidência (código de 01/12):**
  - `src/hooks/useQuoteBuilderState.ts:231` — `.eq('ano', new Date().getFullYear())     .eq('mes', new Date().getMonth() + 1)`
  - `src/services/sicoob/managerStatsService.ts:48` — `.eq('ano', now.getFullYear())     .eq('mes', now.getMonth() + 1);`
  - `src/services/sicoob/budgetService.ts:16` — `return { year: now.getFullYear(), month: now.getMonth() + 1 };`
- **Causa raiz:** O período da verba é modelado como dois inteiros soltos (ano, mes) sem nenhum fuso ancorado no schema, e a regra de conversão de timestamptz para competência ficou espalhada por quem lê. O banco calcula EXTRACT(YEAR|MONTH FROM created_at) — avaliado no TimeZone da sessão, UTC por padrão no Supabase. O front tem duas regras conflitantes: usePaBudget.ts:28 usa getUTC* (alguém já corrigiu esse caminho), enquanto useAppr
- **Impacto no negócio:** Na virada do mês, o pedido é validado contra o saldo e a alçada de um mês e debitado no outro: ou o vendedor recebe 'Orçamento não configurado para o PA no período do pedido' numa tela que acabou de mostrar verba disponível, ou passa um pedido acima do limite porque leu a alçada do mês errado.
- **Verificação adversarial:** Continua valendo, embora um dos caminhos tenha sido centralizado. Hoje existe um helper único `resolveBudgetCompetence` em `src/lib/sicoob/paBudgetState.ts:78-81` que usa `date.getUTCFullYear()/getUTCMonth()+1` (o `usePaBudget.ts:28` citado pelo auditor agora só reexporta esse helper — `src/hooks/usePaBudget.ts:34-36`). Mas o relógio local segue em quatro pontos que consultam as colunas `ano`/`mes` de verba: `src/hooks/useQuoteBuilderState.ts:231
- **Etapas previstas no plano:** 2

#### F-041 — Botao de aprovar aparece para quem o banco recusa: comprador_pac, gestor fora da cooperativa do pedido e autoaprovacao

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** REGRAS DE NEGOCIO — src/lib/sicoob/**, src/lib/access/**, sr
- **Evidência (código de 01/12):**
  - `src/pages/sicoob/orders/OrderDetailPage.tsx:173` — `function canApproveOrder(resources: DetailResources, order: SicoobOrder | undefined): boolean { if (resources.auth.isSupervisorOrAbove) return true; r`
  - `src/contexts/AuthContext.tsx:447` — `const isGerentePa = useMemo(() => userRoles.includes("gerente_pa") || userRoles.includes("comprador_pac"), [userRoles]);`
  - `src/contexts/AuthContext.tsx:452` — `const isSupervisorOrAbove = useMemo(() => isDev || isSupervisor || isGestorCompras || isCompradorSingular, [...]);`
- **Causa raiz:** canApproveOrder nao espelha sicoob_actor_can_approve. Tres furos: (1) isGerentePa inclui comprador_pac (AuthContext.tsx:434), mas o ramo de PA do banco exige literalmente role = 'gerente_pa' (20260912120000:189) — comprador_pac nunca aprova; (2) isSupervisorOrAbove inclui gestor_compras e comprador_singular e libera o botao SEM nenhuma checagem de cooperativa, enquanto o banco exige p.cooperativa_id = o.cooperative_i
- **Impacto no negócio:** Acao prometida e negada. Um comprador PAC ve "Aprovar Pedido" e sempre recebe "Aprovador fora da alcada ou do escopo do pedido"; um gestor de outra cooperativa idem; e quem criou o proprio pedido tambem. O usuario conclui que o sistema esta com defeito, e a aprovacao real fica esperando a pessoa certa que ninguem sabe 
- **Verificação adversarial:** Confere, trecho intacto (so deslocou de linha). src/pages/sicoob/orders/OrderDetailPage.tsx:173-176 continua `if (resources.auth.isSupervisorOrAbove) return true; return Boolean(resources.auth.isGerentePa && order?.pa_id === resources.auth.profile?.pa_id);`. Em src/contexts/AuthContext.tsx:447 isGerentePa segue incluindo comprador_pac e em :452-454 isSupervisorOrAbove segue sendo dev|supervisor|gestor_compras|comprador_singular, sem nenhuma checa
- **Etapas previstas no plano:** 2

#### F-084 — sicoob_orders.status é texto livre sem CHECK nem enum, e a RPC de transição grava qualquer string

- **Severidade:** Media · **Confiança:** confirmado · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** BANCO / INTEGRIDADE, INDICES E SCHEMA
- **Evidência (código de 01/12):**
  - `supabase/migrations/20260502144243_1a4cfdfa-bdfb-4c0d-9a34-8a4d8730d915.sql:7` — `status TEXT NOT NULL DEFAULT 'draft', -- draft, sent_to_manager, manager_approved, ...`
  - `supabase/migrations/20260912120000_sicoob_approval_policy_guards.sql:533` — `IF v_new_status IN ('waiting_approval', 'escalated_to_board', 'confirmed', 'rejected') THEN`
  - `supabase/migrations/20260912120000_sicoob_approval_policy_guards.sql:552` — `SET status = v_new_status,`
- **Causa raiz:** A coluna nasceu TEXT com o domínio escrito só no comentário da migration e nunca ganhou CHECK nem tipo enum. A única barreira é client-side (canSicoobTransitionTo em src/types/sicoob/orders.ts) e uma lista negativa de quatro status na RPC transition_sicoob_order_status, que é SECURITY INVOKER e chamável direto pelo PostgREST: qualquer outro valor — inclusive um status inexistente — é aceito. O trigger record_sicoob_o
- **Impacto no negócio:** Um pedido pode ficar parado num status que nenhuma tela conhece: some das listas do Gestor de Compras (que filtram por status nominal), não entra na fila de aprovação e não pode ser cancelado pelo fluxo normal — só com intervenção manual no banco.
- **Verificação adversarial:** O buraco de schema continua: varri as 590 migrations por CHECK/enum em `sicoob_orders.status` e não existe — as únicas constraints da tabela são `sicoob_orders_commercial_components_nonnegative` e `_brl_v1_reconciled` (20260922224500:21,26) e `sicoob_orders_sla_closed_outcome_check` (20261126120000:28, sobre `sla_closed_outcome`, não sobre `status`). A RPC segue como citada: `supabase/migrations/20260912120000_sicoob_approval_policy_guards.sql:53
- **Etapas previstas no plano:** 1

#### F-088 — Pedido pode ficar com total_amount NULL, o que anula o CHECK de reconciliação de valores e faz a alçada ler zero

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** BANCO / INTEGRIDADE, INDICES E SCHEMA
- **Evidência (código de 01/12):**
  - `supabase/migrations/20260502144243_1a4cfdfa-bdfb-4c0d-9a34-8a4d8730d915.sql:8` — `total_amount DECIMAL(12,2) DEFAULT 0,`
  - `supabase/migrations/20260922224500_convert_quote_to_sicoob_order.sql:26` — `ADD CONSTRAINT sicoob_orders_brl_v1_reconciled CHECK ( ... abs(total_amount - (commercial_subtotal_amount - discount_amount + shipping_amount)) <= 0.0`
  - `supabase/migrations/20260912140000_sicoob_approval_confirmation_followup.sql:90` — `IF v_limit IS NULL OR v_order.total_amount > v_limit THEN`
- **Causa raiz:** total_amount continuou anulável (DEFAULT 0, sem NOT NULL) enquanto todos os componentes ganharam NOT NULL em 20260922224500:7-12. Em SQL, um CHECK que avalia para NULL é considerado satisfeito: com total_amount NULL, abs(NULL - ...) <= 0.01 é NULL e a constraint sicoob_orders_brl_v1_reconciled passa sem testar nada. Os consumidores compensam com COALESCE(total_amount, 0), o que trata o pedido como de valor zero — pre
- **Impacto no negócio:** A única garantia de que o valor do pedido fecha com a soma de mercadoria, personalização, desconto e frete é desligada por um campo vazio, e um pedido sem valor entra na fila de aprovação como se não precisasse de aprovação nenhuma.
- **Verificação adversarial:** Conferido hoje: sicoob_orders.total_amount continua sem NOT NULL na criacao (supabase/migrations/20260502144243_...:8 'total_amount DECIMAL(12,2) DEFAULT 0') e segue anulavel no schema real do projeto oficial (src/integrations/supabase/types.ts:10494 'total_amount: number | null', dentro do bloco sicoob_orders que comeca em 10460). Nenhuma migration adiciona NOT NULL: o unico grep de NOT NULL em total_amount em supabase/migrations retorna commerc
- **Etapas previstas no plano:** 1

---

## CR-04 — Transição de status recusada pelo próprio sistema no caminho felizmente mais comum

**Causa raiz comum:** A tela pede uma transição que o front e o banco recusam, então o pedido dentro da alçada não tem como ser aprovado.

**Ocorrências confirmadas:** 1 · **pior severidade:** Critica · **IDs:** F-036

#### F-036 — Pedido dentro da alcada nao tem como ser aprovado: o botao "Aprovar (Auto-Alcada)" pede pending -> confirmed, transicao recusada no front e no banco

- **Severidade:** Critica · **Confiança:** confirmado · **Status:** EXECUTADO
- **Camada:** REGRAS DE NEGOCIO — src/lib/sicoob/**, src/lib/access/**, sr
- **Evidência (código de 01/12):**
  - `src/pages/sicoob/orders/OrderDetailPage.tsx:224` — `if (order.status === "pending" && !isOverThreshold) return <Button className={ACTION_BUTTON_CLASS} onClick={controller.actions.approve}>...Aprovar (Au`
  - `src/pages/sicoob/orders/OrderDetailPage.tsx:105` — `context.resources.statusMutation.mutate({ orderId: context.orderId, status: "confirmed", currentStatus: context.order.status });`
  - `src/types/sicoob/orders.ts:30` — `pending: ["waiting_approval", "cancelled"],`
- **Causa raiz:** O fluxo oficial de auto-alcada no banco tem DOIS passos: pending -> waiting_approval (prepare_sicoob_order_confirmation) e waiting_approval -> confirmed (confirm_sicoob_order). A tela de detalhe pula o primeiro: chama approveAction, que nao tem activeRequest e por isso dispara statusMutation com status 'confirmed' a partir de 'pending'. O guard de transicao em orderService.updateOrderStatus:238 rejeita antes de qualq
- **Impacto no negócio:** Pedido de valor pequeno, que deveria ser aprovado num clique, nunca sai de "Pendente": o usuario clica em "Aprovar (Auto-Alcada)" e recebe erro tecnico. O mesmo vale para "Aprovar Selecionados" na lista, que conta esses pedidos como falha. Pedidos travam na fila e o PA acha que o sistema aprovou.
- **Verificação adversarial:** Confere, com a causa_raiz parcialmente errada. No HEAD o botao continua em src/pages/sicoob/orders/OrderDetailPage.tsx:224 (`order.status === "pending" && !isOverThreshold` -> controller.actions.approve) e approveAction, sem activeRequest, dispara statusMutation com status "confirmed" a partir de "pending" (OrderDetailPage.tsx:105). O guard do front recusa: src/types/sicoob/orders.ts:30 lista `pending: ["waiting_approval", "cancelled"]` e src/ser
- **Etapas previstas no plano:** 2

---

## CR-05 — O total do orçamento é calculado em vários lugares, com resultados diferentes

**Causa raiz comum:** Quatro implementações do total e a formatação de moeda espalhada em dezenas de cópias: a mesma proposta mostra valores distintos por tela.

**Ocorrências confirmadas:** 3 · **pior severidade:** Alta · **IDs:** F-020, F-024, F-007

#### F-020 — Quatro implementacoes divergentes do total do orcamento: a tela de visualizacao e o PDF ignoram o markup de negociacao e mostram margem inflada

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** RASTREADO · **precisa de aprovação humana**
- **Camada:** INTERFACE / CODIGO MORTO E DUPLICACAO (src/components, src/h
- **Evidência (código de 01/12):**
  - `src/pages/quote-view/useQuoteViewData.ts:50` — `return { subtotal, discount, total: subtotal - discount + shipping };  // sem markup; alimenta o PDF em :102/:116-120`
  - `src/components/quotes/QuoteTotalsSummary.tsx:86` — `const computedTotal = fullSubtotal - appliedDiscount + appliedShipping;`
  - `src/hooks/quotes/quoteHelpers.ts:89` — `const total = subtotal - discountAmount + shippingCostValue;  // subtotal COM markup (:81), é o que vai para quotes.total`
- **Causa raiz:** O mesmo calculo de dinheiro existe em 4 lugares, cada um com regras proprias. (1) src/utils/quote-calculations.ts:37 e usado pelo construtor (src/hooks/useQuoteBuilderState.ts:23,565); (2) src/hooks/quotes/quoteHelpers.ts:55 e usado pela persistencia (src/services/QuoteService.ts:107) e e o que grava quotes.subtotal/quotes.total; ambos aplicam markup: 'subtotal = realSubtotal * (1 + markup/100)'. (3) src/pages/quote-
- **Impacto no negócio:** O mesmo orcamento mostra valores diferentes em telas diferentes. Em QuoteViewPage o botao de WhatsApp envia ao cliente o total gravado (com markup) enquanto o card de totais logo abaixo, na mesma tela, exibe um total menor (sem markup) — e o PDF da proposta sai com esse valor menor. A margem exibida ao vendedor na visu
- **Verificação adversarial:** Conferi os 4 cálculos no HEAD e nenhum dos arquivos mudou desde 54e7819 (git log 54e7819..HEAD nos 4 caminhos: só useQuoteViewData.ts foi tocado, em e70fe6c, sem alterar o cálculo). A divergência de markup é real e eu rastreei o caminho do dinheiro: src/hooks/quotes/quoteHelpers.ts:81 grava subtotal = realSubtotal*(1+markup/100) e :89 total = subtotal - desconto + frete, e esse total vai para o banco em buildInsertPayload (quoteHelpers.ts:126 'to
- **Etapas previstas no plano:** 3

#### F-024 — Formatacao de moeda espalhada em 16 definicoes exportadas, 41 copias locais e 95 arquivos inline — 17 deles mostram reais sem centavos

- **Severidade:** Media · **Confiança:** confirmado · **Status:** EXECUTADO
- **Camada:** INTERFACE / CODIGO MORTO E DUPLICACAO (src/components, src/h
- **Evidência (código de 01/12):**
  - `src/lib/utils.ts:10` — `export function formatCurrency(value: number) {  // @deprecated na linha 9, ainda importado por 3 componentes de carrinho`
  - `src/lib/format.ts:18` — `export function formatCurrency(value: number | null | undefined): string {  // canônico, com formatCurrencyCompact em :23`
  - `src/components/bi/BIProductCard.tsx:29` — `const fmtBRL = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 2 });`
- **Causa raiz:** Existe um formatador canonico (src/lib/format.ts:18, com instancia unica de Intl reutilizada e tratamento de null) usado por 43 arquivos, mas 41 arquivos definem o seu proprio formatCurrency e 95 formatam direto no JSX. As implementacoes nao sao equivalentes: as de src/lib/format.ts e src/utils/formatters.ts devolvem 'R$ 0,00' para null/undefined, enquanto as versoes tipadas como (value: number) recebem undefined em 
- **Impacto no negócio:** O mesmo valor aparece escrito de formas diferentes em telas diferentes: nos paineis de BI e inteligencia comercial os valores saem arredondados sem centavos, e o cliente/vendedor que compara o painel com o orcamento ve numeros que nao fecham por centavos. Quando o valor vem nulo do banco, a tela mostra 'R$ NaN' em vez 
- **Verificação adversarial:** A duplicação continua, com um local a menos: src/utils/formatters.ts foi removido em a9baa2a (#532) e não existe no HEAD. Contei hoje 41 definições próprias de formatCurrency em src/ (grep de 'function formatCurrency|const formatCurrency'), com o canônico em src/lib/format.ts:18 (instância única de Intl, minimumFractionDigits 2, trata null) e o depreciado ainda vivo em src/lib/utils.ts:10 — e esse depreciado continua sendo importado por 3 compone
- **Etapas previstas no plano:** 4

#### F-007 — Valores de verba exibidos com toLocaleString() sem locale nem moeda: centavos truncados e separador errado em navegador en-US

- **Severidade:** Media · **Confiança:** confirmado · **Status:** EXECUTADO
- **Camada:** INTERFACE / FORMULARIOS, ACOES E ESTADOS
- **Evidência (código de 01/12):**
  - `src/pages/admin/AdminVerbasPage.tsx:274` — `R$ {budgets.reduce(...).toLocaleString()} // KPI verba total do mes`
  - `src/pages/admin/AdminVerbasPage.tsx:285` — `R$ {budgets.reduce(... (b.verba_consumida || 0) ...).toLocaleString()}`
  - `src/pages/admin/AdminVerbasPage.tsx:348` — `<TableCell className="font-medium">R$ {b.verba_total.toLocaleString()}</TableCell>`
- **Causa raiz:** Number.prototype.toLocaleString() sem argumentos usa o locale do navegador e maximumFractionDigits 3 por padrão. Em navegador configurado em en-US o separador de milhar vira ponto-vírgula invertido em relação ao padrão brasileiro, e em qualquer locale os centavos saem sem as duas casas fixas. O repositório já tem o helper correto (formatCurrency em src/lib/format, usado em PAWalletPage.tsx:155 e GestorApprovalsPage.t
- **Impacto no negócio:** Na tela de Gestão de Verbas o admin pode ler R$ 12,345.5 (ou R$ 12.345,5) onde o valor real é R$ 12.345,50 — risco de errar a ordem de grandeza ao conferir orçamento de PA.
- **Verificação adversarial:** Confere no HEAD, em mais pontos que o auditor citou. Li src/pages/admin/AdminVerbasPage.tsx e toLocaleString() sem argumentos aparece nas linhas 274, 285, 348, 353, 372 e 421. toLocaleString() sem locale usa o do navegador e maximumFractionDigits 3, entao em en-US 1234.5 sai "1,234.5" (prefixado por "R$" fixo no JSX) e nunca fixa duas casas. PROCUREI protecao: nao existe — nao ha wrapper de Intl nem lint rule; ao contrario, o helper correto esta 
- **Etapas previstas no plano:** 1

---

## CR-06 — Cache de dados por usuário sem a identidade na chave

**Causa raiz comum:** Chaves de React Query sem `userId`, stores em memória que sobrevivem ao logout e chaves colididas entre abas e entre dado real e mock.

**Ocorrências confirmadas:** 5 · **pior severidade:** Alta · **IDs:** F-028, F-029, F-032, F-035, F-034

#### F-028 — Cache do React Query sobrevive à troca de conta na mesma aba: 10 queries de dado por usuário usam queryKey sem o userId e o logout nunca limpa o QueryClient

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** HOOKS E ESTADO (src/hooks, src/stores, src/contexts e uso de
- **Evidência (código de 01/12):**
  - `src/App.tsx:44` — `const queryClient = createQueryClient();`
  - `src/contexts/AuthContext.tsx:385` — `const signOut = useCallback(async () => { ... await supabase.auth.signOut(); setUser(null); ... } // sem queryClient.clear()`
  - `src/lib/query-config.ts:107` — `refetchOnWindowFocus: false,     refetchOnReconnect: false,     refetchOnMount: false,`
- **Causa raiz:** Três fatos se combinam. (1) O QueryClient é criado uma vez no escopo de módulo (App.tsx:35) e vive enquanto a aba existir. (2) `signOut` (AuthContext.tsx:375-395) limpa user/session/profile/roles/AAL e o store de recém-vistos, mas nunca chama `queryClient.clear()` nem `removeQueries` — não há nenhuma chamada dessas em src/ (grep por `queryClient.clear()`/`removeQueries` em src/contexts, src/hooks/auth, src/lib/auth e
- **Impacto no negócio:** Em uma máquina compartilhada do PA, quem entra depois vê as listas de favoritos, os kits salvos, os rascunhos do simulador, as notificações e os relatórios exportados do colega anterior, sem recarregar a página.
- **Verificação adversarial:** Confirmado no HEAD. `grep -rn "queryClient.clear\|removeQueries\|resetQueries" src/` nao retorna NADA — nao existe limpeza de cache em todo o src. O QueryClient e criado em escopo de modulo (src/App.tsx:44 `const queryClient = createQueryClient()`), logo vive enquanto a aba existir. O `signOut` (src/contexts/AuthContext.tsx:385-408) limpa user/session/profile/roles/AAL, `useRecentlyViewedStore.reset()`, `limparRegistroDeRotas()` e `resetUxMetrics
- **Etapas previstas no plano:** 3

#### F-029 — Logout apaga favoritos e comparação do localStorage mas não zera os stores em memória — o próximo usuário continua vendo os do anterior

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** HOOKS E ESTADO (src/hooks, src/stores, src/contexts e uso de
- **Evidência (código de 01/12):**
  - `src/lib/auth/sensitive-browser-data.ts:22` — `export function clearSensitiveBrowserData(): void { ... useNavigationStore.getState().clear(); SENSITIVE_LOCAL_STORAGE_KEYS.forEach(...) }`
  - `src/stores/useFavoritesStore.ts:82` — `const initial = loadFromStorage();`
  - `src/stores/useComparisonStore.ts:83` — `const initial = loadFromStorage();`
- **Causa raiz:** `useFavoritesStore` e `useComparisonStore` leem o localStorage uma única vez, na criação do store (módulo carregado), e não expõem nenhuma ação chamada no logout. `clearSensitiveBrowserData` remove as chaves `product-favorites` e `product-comparison` do localStorage, mas o array já hidratado em memória permanece — o próprio arquivo documenta esse exato cuidado para o store de navegação (sensitive-browser-data.ts:26-2
- **Impacto no negócio:** Depois de sair, o contador de favoritos no topo da tela e a lista de comparação continuam mostrando os produtos do usuário anterior até alguém recarregar a página.
- **Verificação adversarial:** Confirmado no HEAD. `clearSensitiveBrowserData` (src/lib/auth/sensitive-browser-data.ts:22-35) chama `sessionStorage.clear()`, `useNavigationStore.getState().clear()` e remove as 5 chaves de SENSITIVE_LOCAL_STORAGE_KEYS (:11-20, incluindo 'product-favorites' e 'product-comparison'). Mas os dois stores hidratam uma unica vez na criacao do modulo — src/stores/useFavoritesStore.ts:81-82 (`create(... const initial = loadFromStorage()`) e src/stores/u
- **Etapas previstas no plano:** 1

#### F-032 — Três abas da mesma página admin compartilham as queryKeys ["cooperativas"] e ["postos_atendimento"] com queryFn de formatos diferentes; os selects de Central e Tema ficam vazios no cache hit

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** HOOKS E ESTADO (src/hooks, src/stores, src/contexts e uso de
- **Evidência (código de 01/12):**
  - `src/pages/admin/sicoob/tabs/CooperativasTab.tsx:56` — `queryKey: ["cooperativas"], queryFn: async () => { const [coopRes, centraisRes, temasRes] = await Promise.all([...])`
  - `src/pages/admin/sicoob/tabs/CooperativasTab.tsx:68` — `if (centraisRes.data) setCentrais(centraisRes.data);       if (temasRes.data) setTemas(temasRes.data);`
  - `src/pages/admin/sicoob/tabs/CooperativasTab.tsx:204` — `{centrais.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}`
- **Causa raiz:** As três abas são irmãs na mesma página (SicoobManagementPage.tsx:50, 58 e 62) e usam a mesma chave para payloads diferentes. Em `["postos_atendimento"]`, BudgetsTab pede `select("*, cooperativa:cooperativas(nome, codigo)")` (linha 70) enquanto UserAssignmentTab pede `select("*")` (linha 76) — e OrdersPage.tsx:144 usa a mesma chave chamando `sicoobCommonService.listPostosAtendimento()`. Em `["cooperativas"]`, Cooperat
- **Impacto no negócio:** Ao cadastrar ou editar uma cooperativa depois de visitar outra aba da mesma tela, as listas de Central e Tema aparecem vazias e o administrador não consegue preencher esses campos; na aba de verbas, o código da cooperativa some da lista de PAs.
- **Verificação adversarial:** Confirmado no HEAD, com as linhas deslocadas. A chave ["cooperativas"] e usada por tres queryFn de formatos diferentes: CooperativasTab.tsx:56 (`select("*, central:sicoob_centrais(name)")`), UserAssignmentTab.tsx:122 (`select("*")`) e OrdersPage.tsx:149 (`sicoobCommonService.listCooperativas()`). A chave ["postos_atendimento"] por tres: BudgetsTab.tsx:110 (`select("*, cooperativa:cooperativas(nome, codigo)")`), UserAssignmentTab.tsx:131 (`select(
- **Etapas previstas no plano:** 2

#### F-035 — useSmartAlerts é um mock com alertas fixos exportado no barrel de hooks e dividindo a queryKey ["smart-alerts"] com o painel real do Gestor de Compras

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** HOOKS E ESTADO (src/hooks, src/stores, src/contexts e uso de
- **Evidência (código de 01/12):**
  - `src/hooks/bi/useSmartAlerts.ts:137` — `queryKey: ["smart-alerts"],`
  - `src/components/orders/SmartAlertsPanel.tsx:29` — `queryKey: ["smart-alerts"],`
  - `src/components/dashboard/SmartAlertsWidget.tsx:26` — `const style = ALERT_STYLE[alert.type]; const Icon = style.icon;`
- **Causa raiz:** O hook devolve três alertas hardcoded ("3 pedidos em produção há mais de 5 dias", "Camiseta Dry Fit", "Meta de faturamento mensal atingida em 85%") sob a chave `["smart-alerts"]`, exatamente a mesma chave do painel real, cujo `fetchSmartAlerts` (SmartAlertsPanel.tsx:14-24) consulta `OrderService.getSmartAlerts()` e monta os alertas a partir dos pedidos pendentes de verdade. Como o React Query deduplica por chave, se 
- **Impacto no negócio:** Se alguém usar esse hook, o painel de alertas do Gestor de Compras passa a mostrar três avisos inventados no lugar dos pedidos realmente atrasados.
- **Verificação adversarial:** Metade do achado caiu, metade piorou. CAIU o mock: o commit 1b3f07f (ADM-41, PR #520) reescreveu src/hooks/bi/useSmartAlerts.ts — hoje (linhas 126-157) ele consulta sicoob_orders e admin_settings de verdade e monta os alertas por regras puras (buildSmartAlerts), com teste em tests/hooks/bi/smart-alerts.test.ts; nao ha mais "Camiseta Dry Fit" nem "85%" hardcoded. CONTINUA, e e pior do que Media, a colisao de chave: useSmartAlerts.ts:137 e SmartAle
- **Etapas previstas no plano:** 1

#### F-034 — useSicoobOrdersOptimistic escreve o estado otimista em ["sicoob_orders_list"], chave exata que a lista de pedidos não usa — metade do otimismo é escrita morta

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** HOOKS E ESTADO (src/hooks, src/stores, src/contexts e uso de
- **Evidência (código de 01/12):**
  - `src/hooks/sicoob/useSicoobOrdersOptimistic.tsx:30` — `const previousOrders = queryClient.getQueryData(["sicoob_orders_list"]);`
  - `src/hooks/sicoob/useSicoobOrdersOptimistic.tsx:46` — `queryClient.setQueryData(["sicoob_orders_list"], updateData);`
  - `src/hooks/sicoob/useSicoobOrdersOptimistic.tsx:53` — `queryClient.setQueryData(["sicoob_orders_list"], context?.previousOrders);`
- **Causa raiz:** `getQueryData` e `setQueryData` casam a chave de forma EXATA (diferente de `invalidateQueries` e `cancelQueries`, que casam por prefixo). A única query com a chave literal `["sicoob_orders_list"]` não existe: a lista de pedidos usa `[ORDERS_QUERY_KEY, searchTerm, statusFilter, paFilter, singularFilter, from, to, page]` (OrdersPage.tsx:135, com `const ORDERS_QUERY_KEY = "sicoob_orders_list"` na linha 78). Resultado: `
- **Impacto no negócio:** Nenhum efeito visível hoje. É armadilha: se alguém usar esse hook na lista de pedidos, a mudança de status não aparece na hora e uma falha não é desfeita na tela.
- **Verificação adversarial:** Li o arquivo inteiro hoje: src/hooks/sicoob/useSicoobOrdersOptimistic.tsx continua com getQueryData/setQueryData na chave literal ["sicoob_orders_list"] (linhas 30, 46 e 53). Procurei quem usa essa chave exata como queryKey: ninguem. O unico produtor e OrdersPage.tsx, que registra queryKey: [ORDERS_QUERY_KEY, searchTerm, statusFilter, slaFilter, paFilter, singularFilter, from, to, page] (OrdersPage.tsx:139, com ORDERS_QUERY_KEY = "sicoob_orders_l
- **Etapas previstas no plano:** 1

---

## CR-07 — Edge function que confia em dado enviado pelo cliente ou dispensa autenticação

**Causa raiz comum:** Funções decidem bloqueio por IP e papel a partir do corpo da requisição, agregam dados de toda a plataforma com `service_role` e expõem o Dropbox sem login.

**Ocorrências confirmadas:** 6 · **pior severidade:** Alta · **IDs:** F-104, F-107, F-047, F-050, F-046, F-049

#### F-104 — dropbox-list é público e aceita qualquer caminho: o Dropbox da empresa fica navegável sem login

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** INTEGRACOES EXTERNAS E WEBHOOKS
- **Evidência (código de 01/12):**
  - `supabase/functions/dropbox-list/index.ts:52` — `const dropboxResponse = await fetchWithBreaker("dropbox", "https://api.dropboxapi.com/2/files/list_folder", { ... body: JSON.stringify({ path: path ||`
  - `supabase/functions/dropbox-list/index.ts:6` — `path: z.string().max(1000).default(''),`
  - `supabase/functions/_shared/edge-authz-manifest.ts:87` — `"dropbox-list": { category: "public", rationale: "Listagem pública de arquivos curados" },`
- **Causa raiz:** A função não autentica nada (nenhuma chamada a `authenticateRequest`, `authorize` ou leitura de `Authorization` do chamador no arquivo inteiro, 143 linhas) e repassa o `path` recebido do corpo direto para a API do Dropbox usando o `DROPBOX_ACCESS_TOKEN` do servidor. O manifesto justifica como "arquivos curados", mas não existe nenhuma restrição de prefixo no código: `path: ""` lista a raiz da conta e qualquer subpast
- **Impacto no negócio:** Qualquer pessoa na internet, sem conta no portal, pode listar nomes de pastas e arquivos do Dropbox corporativo e baixar miniaturas das imagens — material de clientes e artes antes do lançamento inclusive.
- **Verificação adversarial:** Confere. Li as 143 linhas de supabase/functions/dropbox-list/index.ts inteiras: não há import nem chamada de `authorize`/`authenticateRequest`, nem leitura do header Authorization — o handler vai direto de `BodySchema.safeParse` (linha 6: `path: z.string().max(1000).default('')`, sem restrição de prefixo) para `fetchWithBreaker(... /2/files/list_folder ...)` com `path: path || ""` e `Authorization: Bearer ${DROPBOX_ACCESS_TOKEN}` do servidor (lin
- **Etapas previstas no plano:** 1

#### F-107 — Whitelist de IP e de cidade decide com base no IP que o próprio navegador informa, e falha abrindo acesso

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** RASTREADO · **precisa de aprovação humana**
- **Camada:** INTEGRACOES EXTERNAS E WEBHOOKS
- **Evidência (código de 01/12):**
  - `supabase/functions/validate-access/index.ts:84` — `const clientIp = body.ip || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";`
  - `supabase/functions/validate-access/index.ts:23` — `const response = await fetch(`http://ip-api.com/json/${ip}?fields=status,city,regionName,countryCode,org,query`);`
  - `supabase/functions/validate-access/index.ts:150` — `const geo = await getGeoInfo(clientIp); if (geo) { ... }  // geo null => cidade não é checada e allowed segue true`
- **Causa raiz:** O IP avaliado vem de `body.ip`, que o navegador obtém de um terceiro (`api.ipify.org`) e envia no corpo — `x-forwarded-for` é só fallback. Então o cliente escolhe o IP que será conferido contra `ip_whitelist`. A checagem de cidade depende de `ip-api.com` por HTTP em texto puro, sem timeout e sem validar o contrato: se o serviço cair, demorar ou devolver algo diferente, `getGeoInfo` retorna `null` e o bloco `if (geo)`
- **Impacto no negócio:** A restrição de acesso por IP/cidade que a administração acha que está ligada não bloqueia ninguém: basta o atacante informar um IP permitido, ou esperar o serviço de geolocalização oscilar. Além disso, um atacante na rede consegue forjar a resposta do ip-api porque o tráfego é HTTP.
- **Verificação adversarial:** Confere, e o quadro é pior do que o descrito. supabase/functions/validate-access/index.ts:84 mantém `const clientIp = body.ip || req.headers.get("x-forwarded-for")...`, com o schema aceitando `ip` do corpo (linha 5-7, `.passthrough()`), e src/hooks/useIPValidation.ts:63 pega esse IP de `https://api.ipify.org` no navegador e o envia — então o cliente escolhe o IP conferido contra `ip_whitelist` (linhas 107-131, incluindo o match CIDR /24 e /16 fei
- **Etapas previstas no plano:** 2

#### F-047 — market-intelligence-insights agrega quotes, orders e order_items de toda a plataforma com service_role para qualquer usuário logado

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** RASTREADO · **precisa de aprovação humana**
- **Camada:** EDGE FUNCTIONS / AUTENTICAÇÃO E AUTORIZAÇÃO
- **Evidência (código de 01/12):**
  - `supabase/functions/market-intelligence-insights/index.ts:218` — `const auth = await authenticateRequest(req);`
  - `supabase/functions/market-intelligence-insights/index.ts:262` — `const summary = await aggregateData(auth.localServiceClient, body);`
  - `supabase/functions/market-intelligence-insights/index.ts:133` — `const buildQuoteQuery = (from, to) => supabase.from("quotes").select(...).gte("created_at", ...)`
- **Causa raiz:** `authenticateRequest` valida só a identidade e devolve um cliente service_role (`_shared/auth.ts:55`). A função passa esse cliente para `aggregateData`, cujas três consultas (`quotes`, `orders`, `order_items`) filtram apenas por janela de data — sem `seller_id`, sem PA, sem papel. Como o service_role ignora RLS, a resposta contém faturamento total, nº de pedidos, ticket médio, taxa de conversão e o top-5 de produtos 
- **Impacto no negócio:** Um único vendedor, ou um comprador de qualquer PA, enxerga o faturamento e a conversão da operação inteira e quais produtos mais vendem — número financeiro consolidado que deveria ficar na supervisão.
- **Verificação adversarial:** Arquivo intacto desde 54e7819. Li `authenticateRequest` em supabase/functions/_shared/auth.ts:41-69: valida so a identidade JWT e devolve `localServiceClient` criado com SUPABASE_SERVICE_ROLE_KEY (linha 55) — nao impoe papel nenhum. Em market-intelligence-insights/index.ts:218 a funcao chama `authenticateRequest(req)` e na linha 262 passa `auth.localServiceClient` para `aggregateData`. Dentro de `aggregateData` as tres consultas filtram somente p
- **Etapas previstas no plano:** 2

#### F-050 — Checagens de papel inline presas ao alias legado 'admin' invertem a fronteira dev/supervisor em quatro funções

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** EDGE FUNCTIONS / AUTENTICAÇÃO E AUTORIZAÇÃO
- **Evidência (código de 01/12):**
  - `supabase/functions/github-credentials-test/index.ts:72` — `if (!(roles ?? []).some((r: { role: string }) => r.role === "admin")) { ... "Admin only", 403 }`
  - `supabase/functions/connection-tester/index.ts:74` — `const elevated = (roles ?? []).some((r: { role: string }) => r.role === "admin" || r.role === "dev");`
  - `supabase/functions/rls-integration-tests/index.ts:131` — `const allowed = (roles ?? []).some((r) => r.role === "dev" || r.role === "admin");`
- **Causa raiz:** O repositório tem dois mapas de papéis: o canônico (`_shared/auth.ts:75-100` e `_shared/authorize.ts:50-63`), em que dev > supervisor e 'admin' é só alias de supervisor; e quatro checagens inline que comparam a string crua com 'admin'. O resultado erra nos dois sentidos. Para cima: `github-credentials-test`, `connection-tester` e `rls-integration-tests` estão declaradas `dev` no manifesto, mas aceitam quem tem o alia
- **Impacto no negócio:** Um usuário de nível supervisão alcança funções de desenvolvedor que o manifesto reserva ao time técnico; e o botão de bloquear IP no Centro de Segurança não funciona para ninguém com papel dev ou supervisor — clica e volta 'acesso negado'.
- **Verificação adversarial:** Os quatro arquivos estao intactos desde 54e7819 (git log 54e7819..HEAD sem commits para cada um). Confirmei o mapa canonico: _shared/authorize.ts:50-63 (`ROLE_RANK` agente=1, supervisor=2, dev=3; `technicalRole` manda 'admin'/'manager' -> supervisor) e _shared/auth.ts:75-100. E confirmei as quatro checagens cruas: github-credentials-test/index.ts:72 exige literalmente `r.role === "admin"`; connection-tester/index.ts:74 aceita `"admin" || "dev"`; 
- **Etapas previstas no plano:** 3

#### F-046 — validate-access decide allowlist de IP, bloqueio por cidade e lockout usando o IP que o próprio cliente manda no corpo

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO · **precisa de aprovação humana**
- **Camada:** EDGE FUNCTIONS / AUTENTICAÇÃO E AUTORIZAÇÃO
- **Evidência (código de 01/12):**
  - `supabase/functions/validate-access/index.ts:84` — `const clientIp = body.ip || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";`
  - `supabase/functions/validate-access/index.ts:5` — `const AccessBodySchema = z.object({ ip: z.string().max(45).optional(), ... }).passthrough();`
  - `supabase/functions/validate-access/index.ts:116` — `if (ipList.length > 0 && !ipList.includes(clientIp)) {`
- **Causa raiz:** O endpoint autentica a identidade (getUser, linhas 55-75) mas a decisão de acesso é calculada sobre `body.ip`, um valor enviado pelo cliente. `body.ip ||` tem precedência sobre o header `x-forwarded-for`, então o valor do cliente sempre ganha quando presente — e o front sempre o envia. Consequências: (a) a allowlist de IP (`ip_whitelist`, linhas 109-130) é satisfeita mandando um IP da lista; (b) o whitelist de cidade
- **Impacto no negócio:** A restrição de acesso por IP e por cidade — o controle que deveria impedir login de fora da rede autorizada — não restringe nada: basta a requisição declarar um endereço permitido. Quem já tem login entra de qualquer lugar.
- **Verificação adversarial:** Arquivo intacto desde 54e7819 (git log 54e7819..HEAD sem commits). validate-access/index.ts:84 segue `const clientIp = body.ip || req.headers.get("x-forwarded-for")...` — o valor do cliente tem precedencia, e o schema da linha 5-8 aceita `ip` opcional. Confirmei que o front sempre manda: src/hooks/useIPValidation.ts:108-113 invoca com `body: { ip: currentIP, userAgent }`, onde `currentIP` vem de `fetch('https://api.ipify.org')` (linha 63) — ou se
- **Etapas previstas no plano:** 2

#### F-049 — log-login-attempt é público e aceita ip_address/success arbitrários, e validate-access usa essas linhas para bloquear acesso por IP

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** EDGE FUNCTIONS / AUTENTICAÇÃO E AUTORIZAÇÃO
- **Evidência (código de 01/12):**
  - `supabase/functions/log-login-attempt/index.ts:11` — `ip_address: z.string().max(45).default("unknown"),`
  - `supabase/functions/log-login-attempt/index.ts:63` — `const { error } = await supabaseAdmin.from("login_attempts").insert({ email, user_id, ip_address, success, ... })`
  - `supabase/functions/validate-access/index.ts:198` — `const { count } = await supabaseAdmin.from("login_attempts").select(...).eq("ip_address", clientIp).eq("success", false)`
- **Causa raiz:** A função é `public` por design (precisa registrar tentativa antes do login existir), mas grava com service_role campos que o cliente escolhe por completo — inclusive `ip_address` e `success`. O consumidor dessa telemetria, `validate-access`, conta as linhas `success=false` por `ip_address` dentro da janela de lockout e, ao atingir `settings.max_failed_attempts`, responde `allowed:false, reason:"too_many_attempts"`. O
- **Impacto no negócio:** Alguém sem conta nenhuma pode travar o acesso de uma agência inteira — basta registrar meia dúzia de falhas falsas com o IP de saída daquele PA — e sujar o painel de segurança que a administração usa para investigar.
- **Verificação adversarial:** Os dois arquivos estao intactos desde 54e7819. log-login-attempt/index.ts: o schema das linhas 8-15 aceita `ip_address` (linha 11) e `success` (linha 12) direto do corpo, e a linha 63-70 insere em `login_attempts` com service_role (cliente criado na linha 58-61) sem comparar nada com o request real. O manifesto confirma que e publica por design (_shared/edge-authz-manifest.ts:76, `category: "public"`). O consumidor existe: validate-access/index.t
- **Etapas previstas no plano:** 2

---

## CR-08 — Policy de RLS que não filtra o que promete

**Causa raiz comum:** Policy `PERMISSIVE` anulando o bloqueio, 24 policies com predicado sempre falso, helpers que perderam o escopo de ator, compartilhamento público cego ao token e buckets públicos recriados depois do fechamento.

**Ocorrências confirmadas:** 8 · **pior severidade:** Alta · **IDs:** F-070, F-114, F-038, F-117, F-071, F-077, F-073, F-090

#### F-070 — order_audit_events aceita INSERT de qualquer usuário autenticado: a policy de bloqueio é PERMISSIVE e foi anulada por uma policy posterior aberta

- **Severidade:** Alta · **Confiança:** hipotese · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** BANCO / RLS E PERMISSOES
- **Evidência (código de 01/12):**
  - `supabase/migrations/20260503195511_9bfebfbb-30c5-44b0-b1b4-7fa3a00d6bdb.sql:37` — `CREATE POLICY "Authenticated users can insert audit events" ... WITH CHECK (auth.role() = 'authenticated');`
  - `supabase/migrations/20260502174252_a88e3c13-46b8-4ce4-b1b8-c8500d390f3d.sql:328` — `CREATE POLICY "audit_no_direct_write" ON public.order_audit_events FOR INSERT TO authenticated WITH CHECK (false);`
  - `src/hooks/orders/useOrderHistory.ts:9` — `.from("order_audit_events").select("*, created_at:occurred_at") — a timeline exibida ao usuario`
- **Causa raiz:** No Postgres, várias policies PERMISSIVE do mesmo comando se somam por OR. A policy `audit_no_direct_write` (WITH CHECK false) não foi declarada `AS RESTRICTIVE`, então a policy criada um dia depois (`auth.role() = 'authenticated'`) passou a conceder o INSERT para qualquer sessão logada. Em 07/10/2026 a migration de consolidação (20261007233000) varreu as policies permissivas de order_audit_events e gravou o OR das du
- **Impacto no negócio:** Qualquer pessoa com login no portal pode inventar linhas na trilha de auditoria de qualquer pedido, inclusive assinando a ação com o nome de outro funcionário — a auditoria de pedidos deixa de servir como prova.
- **Verificação adversarial:** Li as duas policies no HEAD: `audit_no_direct_write` (INSERT WITH CHECK false, PERMISSIVE, sem AS RESTRICTIVE) em supabase/migrations/20260502174252_a88e3c13-46b8-4ce4-b1b8-c8500d390f3d.sql:328 e `Authenticated users can insert audit events` WITH CHECK (auth.role() = 'authenticated') em supabase/migrations/20260503195511_9bfebfbb-30c5-44b0-b1b4-7fa3a00d6bdb.sql:37-40. Grep em todas as migrations: o nome da segunda policy aparece uma unica vez (nu
- **Etapas previstas no plano:** 1

#### F-114 — Policies de compartilhamento publico sao cegas ao token: anon lista TODAS as colecoes e comparacoes compartilhadas, incluindo o share_token

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** RASTREADO · **precisa de aprovação humana**
- **Camada:** SEGURANCA TRANSVERSAL
- **Evidência (código de 01/12):**
  - `supabase/migrations/20260420142542_7ad9d3cc-c5e1-44e6-b3f8-6b315c4da7f8.sql:17` — `CREATE POLICY "Public can view collection by valid share token" ON public.collections FOR SELECT USING (is_public = true AND share_token IS NOT NULL A`
  - `supabase/migrations/20260420142542_7ad9d3cc-c5e1-44e6-b3f8-6b315c4da7f8.sql:25` — `CREATE POLICY "Public can view items of public collections" ON public.collection_items FOR SELECT USING (EXISTS (SELECT 1 FROM public.collections c WH`
  - `supabase/migrations/20260420164558_8d6e1541-e786-4b7a-9f6c-2f5ec1d3c7df.sql:44` — `CREATE POLICY "anyone_read_public_comparisons" ON public.user_comparisons FOR SELECT USING (is_public = true AND share_token IS NOT NULL AND ...)`
- **Causa raiz:** O segredo do link e o share_token, mas ele e aplicado APENAS como filtro `.eq('share_token', token)` no cliente. A policy RLS nao pode ver o token da requisicao, e como foi escrita so testa `is_public = true AND share_token IS NOT NULL AND nao expirou`, ela libera a linha para qualquer requisitante. As policies foram criadas sem clausula `TO`, portanto valem para o papel `public` (inclui `anon`), e nao existe nenhum 
- **Impacto no negócio:** Qualquer pessoa na internet consegue baixar a lista completa de colecoes e comparacoes de produtos compartilhadas com clientes — nome do cliente, itens, observacoes e o proprio link secreto de cada uma — sem precisar receber nenhum link.
- **Verificação adversarial:** Continua valendo no HEAD. As tres policies seguem exatamente como citadas e nenhuma migration posterior as toca: grep por "POLICY ... ON public.collections|public.user_comparisons" em supabase/migrations/ só retorna 20260412231916 (drop de outra policy) e 20260420164558; para collection_items nada depois de 20260420142542. Os predicados sao `is_public = true AND share_token IS NOT NULL AND (share_expires_at IS NULL OR share_expires_at > now())` —
- **Etapas previstas no plano:** 2

#### F-038 — Verba de PA e da cooperativa: a unica policy SELECT permissiva reconhece so o papel legado 'admin' — dev e supervisor leem zero verba

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** RASTREADO · **precisa de aprovação humana**
- **Camada:** REGRAS DE NEGOCIO — src/lib/sicoob/**, src/lib/access/**, sr
- **Evidência (código de 01/12):**
  - `supabase/migrations/20260502143127_cebe731a-273c-4205-8836-c8819504e437.sql:192` — `CREATE POLICY "pa_budgets_select" ON public.pa_budgets FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin') OR public.is_gestor_com`
  - `supabase/migrations/20260502143127_cebe731a-273c-4205-8836-c8819504e437.sql:180` — `CREATE POLICY "coop_budgets_select" ON public.cooperativa_budgets FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin') OR public.is`
  - `supabase/migrations/20261031041308_restore_pa_budget_buyer_select_scope.sql:16` — `CREATE POLICY pa_budgets_buyer_select ... comprador_pac / comprador_singular (nao cobre dev nem supervisor)`
- **Causa raiz:** RLS no Postgres exige ao menos UMA policy PERMISSIVA satisfeita; as RESTRICTIVE so estreitam. Em pa_budgets as permissivas sao duas: pa_budgets_select (20260502143127:192) e pa_budgets_buyer_select (restaurada em 20261031041308:16-35, que cobre comprador_pac e comprador_singular). Nenhuma das duas contempla dev nem supervisor: has_role(auth.uid(),'admin') exige a linha literal 'admin' em user_roles, is_gestor_compras
- **Impacto no negócio:** Para quem entra como supervisor (ou dev), toda tela de verba aparece zerada ou vazia: saldo do PA, verba agregada da Singular, aba de verbas do admin. Quem precisa decidir compra ve R$ 0 disponivel e conclui que a verba nao foi cadastrada — ou, pior, trata como "sem verba" um PA que tem orcamento.
- **Verificação adversarial:** Confere e nada mudou no intervalo. Levantei todas as policies que existem hoje sobre as duas tabelas: `grep -rn "ON public.pa_budgets" supabase/migrations/` devolve apenas as de 20260502143127 (nunca substituidas), mais os guardas RESTRICTIVE de 20261013115605 e o par DROP/CREATE de pa_budgets_buyer_select (20261016173000:5 dropou, 20261031041308:16-35 restaurou). As quatro migrations novas (20261122120000, 20261126121000, 20261126130000, 2026112
- **Etapas previstas no plano:** 2

#### F-117 — Dois buckets publicos recriados depois do lockdown global (qa-evidences e personalization-images-secondary), com leitura anonima e upload sem validacao

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** RASTREADO · **precisa de aprovação humana**
- **Camada:** SEGURANCA TRANSVERSAL
- **Evidência (código de 01/12):**
  - `supabase/migrations/20260503204735_d54feab6-81d5-44bd-8ec3-ae33e3a71de1.sql:54` — `INSERT INTO storage.buckets (id, name, public) VALUES ('qa-evidences','qa-evidences', true)`
  - `supabase/migrations/20260503204735_d54feab6-81d5-44bd-8ec3-ae33e3a71de1.sql:56` — `CREATE POLICY "Anyone can view QA evidences" ON storage.objects FOR SELECT USING (bucket_id = 'qa-evidences');`
  - `supabase/migrations/20260513184639_1da3c3ea-3518-4de5-8a86-05bfc0124b3e.sql:3` — `VALUES ('personalization-images-secondary','personalization-images-secondary', true)`
- **Causa raiz:** A migration 20260427213920 fechou todos os buckets de uma vez (`SET public = false` sem WHERE). Os buckets criados depois dela nasceram com `public = true` e nenhuma migration posterior os reverteu — conferido percorrendo todas as instrucoes sobre storage.buckets nas migrations: para 'qa-evidences' (03/05) e 'personalization-images-secondary' (13/05) nao existe nenhum UPDATE ... SET public = false posterior, ao contr
- **Impacto no negócio:** As evidencias de QA sao prints das telas reais do portal (pedidos, verba de PA, dados de cooperativa) e ficam acessiveis por URL publica a quem descobrir o endereco, sem login. No fluxo de personalizacao, quando o upload da imagem do cliente falha no bucket privado ele cai silenciosamente num bucket publico — e ainda p
- **Verificação adversarial:** Confere no HEAD. Varri todas as instrucoes de privatizacao em supabase/migrations: `UPDATE storage.buckets SET public = false` aparece em 20260419024908:11, 20260427212820:7 (personalization-images), 20260427213832:2 (quarantine), 20260427213920:2 (global, sem WHERE), 20260522200433:138 (exports, proposals), 20260923110000:83 (order-documents) e 20261118130000:...(proposals, quarantine) — nenhuma delas alcanca 'qa-evidences' (criado depois, em 20
- **Etapas previstas no plano:** 3

#### F-071 — 24 policies comparam profiles.id com auth.uid() — predicado sempre falso; a solicitação de aumento de verba do PA, o CMS admin e as evidências de QA ficam sem nenhuma permissão de escrita

- **Severidade:** Media · **Confiança:** confirmado · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** BANCO / RLS E PERMISSOES
- **Evidência (código de 01/12):**
  - `supabase/migrations/20260504190144_53846bbd-2785-4e01-b6c9-1f80b7aa047d.sql:41` — `WHERE profiles.id = auth.uid() AND profiles.role IN ('admin','superuser') — USING da policy "Admins can manage CMS config"`
  - `supabase/migrations/20260504190144_53846bbd-2785-4e01-b6c9-1f80b7aa047d.sql:48` — `mesmo predicado no WITH CHECK`
  - `src/pages/admin/AdminCMSPage.tsx:258` — `supabase.from('cms_config').upsert({ key: 'seo_global', value: seoConfig }, { onConflict: 'key' })`
- **Causa raiz:** `public.profiles` tem duas colunas de identidade: `id` (PK, DEFAULT gen_random_uuid()) e `user_id` (FK UNIQUE para auth.users). A identidade autenticada é `user_id`; `id` é um UUID independente. Todas as versões do gatilho `handle_new_user()` inserem `INSERT INTO public.profiles (user_id, ...)` e nunca atribuem `id`, e nenhuma migration faz `UPDATE profiles SET id = user_id` (grep sem resultado). Logo qualquer policy
- **Impacto no negócio:** O gerente do PA clica em 'solicitar aumento de limite' na tela de Verba do PA (/pa/verba) e recebe erro sempre; o histórico de solicitações aparece sempre vazio. O admin salva SEO/identidade visual no CMS e a gravação sempre falha. O supervisor não consegue ver os pagamentos de pedidos que não são dele. O upload de evi
- **Verificação adversarial:** O defeito de fundo confere: profiles tem `id UUID PRIMARY KEY DEFAULT gen_random_uuid()` e `user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id)` (20251214183243:6-7), a identidade e `user_id` (todo o app consulta por user_id: src/services/authService.ts:22,30; src/pages/MeuPerfilPage.tsx:63,77,147) e nao existe nenhum `UPDATE profiles SET id = user_id`, trigger nem CHECK igualando as colunas (grep sem resultado). Mas DOIS dos tres impactos ale
- **Etapas previstas no plano:** 3

#### F-077 — has_role, is_admin e is_dev perderam o escopo de ator reintroduzido 5 dias antes: qualquer autenticado consulta o papel de terceiros

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO · **precisa de aprovação humana**
- **Camada:** BANCO / FUNÇÕES, TRIGGERS E SECURITY DEFINER
- **Evidência (código de 01/12):**
  - `supabase/migrations/20260927221000_sicoob_role_helper_target_validation.sql:12` — `SELECT _user_id IS NOT NULL     AND EXISTS (       SELECT 1         FROM public.profiles p        WHERE (p.user_id = _user_id OR p.id = _user_id)`
  - `supabase/migrations/20260927220000_sicoob_institutional_invitations.sql:101` — `CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role) ... SELECT public.sicoob_actor_is_active(_user_id) AND EXISTS (`
  - `supabase/migrations/20260927220000_sicoob_institutional_invitations.sql:117` — `CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid DEFAULT auth.uid())`
- **Causa raiz:** A migration 20260922165000 tem como propósito declarado (cabeçalho literal: 'Helpers mantidos para policies com role public não podem aceitar UUID de terceiro vindo de uma chamada RPC') e adicionou `(auth.role() = 'service_role' OR _user_id = auth.uid())` a can_manage, can_view_all_sales, get_user_org_ids, has_role, is_admin, is_dev, is_kit_collaborator, is_kit_owner e is_supervisor_or_above. Cinco dias depois, 20260
- **Impacto no negócio:** Qualquer pessoa logada no portal pode descobrir, um a um, quem é dev, admin ou gestor de compras na instituição — um mapa pronto de quem atacar por engenharia social.
- **Verificação adversarial:** Confere, mas a causa proxima nao e a que o auditor citou. Em 20260927220000:82-98 `sicoob_actor_is_active` AINDA tinha `(auth.role() = 'service_role' OR _user_id = auth.uid())`, e has_role/is_admin/is_dev (linhas 101, 117, 137) herdavam o escopo por composicao — ali o escopo nao estava perdido. Quem o removeu foi a migration seguinte, 20260927221000_sicoob_role_helper_target_validation.sql:5-20, que reescreve `sicoob_actor_is_active` como `SELECT
- **Etapas previstas no plano:** 1

#### F-073 — Bucket qa-evidences é público e tem SELECT liberado para PUBLIC (inclui anon), enquanto o upload está travado pelo predicado morto de profiles.id

- **Severidade:** Media · **Confiança:** confirmado · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** BANCO / RLS E PERMISSOES
- **Evidência (código de 01/12):**
  - `supabase/migrations/20260503204735_d54feab6-81d5-44bd-8ec3-ae33e3a71de1.sql:54` — `INSERT INTO storage.buckets (id, name, public) VALUES ('qa-evidences','qa-evidences', true)`
  - `supabase/migrations/20260503204735_d54feab6-81d5-44bd-8ec3-ae33e3a71de1.sql:56` — `CREATE POLICY "Anyone can view QA evidences" ON storage.objects FOR SELECT USING (bucket_id = 'qa-evidences'); -- sem TO, vale para PUBLIC/anon`
  - `supabase/migrations/20260503204735_d54feab6-81d5-44bd-8ec3-ae33e3a71de1.sql:57` — `CREATE POLICY "Admins can upload QA evidences" ... EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin','diretoria'))`
- **Causa raiz:** A policy de leitura não tem cláusula `TO`, então vale para o papel PUBLIC — que inclui `anon`. O bucket foi criado com `public = true` e nenhuma migration posterior o fechou (ao contrário de `order-documents`, `proposals`, `quarantine`, `personalization-images` e `exports`, todos fechados em 20260923110000:83, 20261118130000:73-75 e 20260522200433:138). O resultado é que qualquer pessoa com a URL — ou que consiga lis
- **Impacto no negócio:** Prints e arquivos de evidência de QA, que normalmente mostram telas reais com pedidos, verbas e nomes de cooperados, ficam legíveis sem login; e a tela de evidências de release não consegue subir arquivo nenhum.
- **Verificação adversarial:** Confere no HEAD e o bucket existe de verdade. supabase/migrations/20260503204735_d54feab6-81d5-44bd-8ec3-ae33e3a71de1.sql:54 cria o bucket com public=true; a linha 56 cria `Anyone can view QA evidences` FOR SELECT USING (bucket_id='qa-evidences') sem clausula TO, ou seja papel PUBLIC (inclui anon, que pode listar objetos pela Storage API, nao so abrir URL adivinhada); a linha 57-60 cria o INSERT com `profiles.id = auth.uid()` (o predicado morto d
- **Etapas previstas no plano:** 1

#### F-090 — Divergência entre migrations e banco: 20260503000000 declara uma policy sobre coluna inexistente e uma tabela que não existe no projeto oficial

- **Severidade:** Media · **Confiança:** confirmado · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** BANCO / INTEGRIDADE, INDICES E SCHEMA
- **Evidência (código de 01/12):**
  - `supabase/migrations/20260503000000_sicoob_rbac_infrastructure.sql:16` — `CREATE TABLE IF NOT EXISTS public.pa_budgets ( ... singular_id UUID NOT NULL, monthly_limit DECIMAL(12,2) NOT NULL DEFAULT 0,`
  - `supabase/migrations/20260503000000_sicoob_rbac_infrastructure.sql:35` — `CREATE POLICY "Gestor Compras can manage their Singular budgets" ... AND singular_id = public.get_user_singular_id()`
  - `supabase/migrations/20260503000000_sicoob_rbac_infrastructure.sql:50` — `CREATE TABLE IF NOT EXISTS public.logistics_tracking (`
- **Causa raiz:** pa_budgets já havia sido criada em 20260502143127:68 com (ano, mes, verba_total, verba_consumida), então o CREATE TABLE IF NOT EXISTS de 20260503000000:16 virou no-op — mas a policy logo abaixo referencia singular_id, coluna que a tabela real não tem (confirmado em types.ts:6268-6280). Em PostgreSQL CREATE POLICY valida a expressão na criação, então essa migration não aplica sobre o schema que o próprio repositório d
- **Impacto no negócio:** O arquivo de migration não descreve o banco real. Quem reconstruir o ambiente a partir do repositório (ou replayar o conjunto num Postgres de teste) falha, e qualquer decisão tomada lendo esse arquivo sobre como a verba por PA é escopada está errada.
- **Verificação adversarial:** Conferido hoje: 20260503000000_sicoob_rbac_infrastructure.sql:16 faz CREATE TABLE IF NOT EXISTS public.pa_budgets com (pa_id, singular_id, monthly_limit, current_spent, month_year), mas pa_budgets ja havia sido criada em 20260502143127:68 com (pa_id, ano, mes, verba_total, verba_consumida, limite_alcada) — timestamp anterior, logo o CREATE e no-op. A policy logo abaixo (linha 35) referencia singular_id, e o schema real nao tem essa coluna: o bloc
- **Etapas previstas no plano:** 2

---

## CR-09 — Webhook sem assinatura, sem idempotência e sem consumidor

**Causa raiz comum:** Entrega sai sem HMAC quando o segredo não resolve e conta como sucesso, o backoff dorme dentro do handler, a entrada grava antes de validar e nada no portal consome o evento.

**Ocorrências confirmadas:** 7 · **pior severidade:** Alta · **IDs:** F-062, F-111, F-112, F-102, F-069, F-063, F-113

#### F-062 — webhook-dispatcher entrega o payload sem assinatura HMAC, e conta como sucesso, quando o secret_ref do webhook não resolve em env

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** EDGE FUNCTIONS / ROBUSTEZ E CONTRATO
- **Evidência (código de 01/12):**
  - `supabase/functions/webhook-dispatcher/index.ts:220` — `const secret = hook.secret_ref ? Deno.env.get(hook.secret_ref) : null;`
  - `supabase/functions/webhook-dispatcher/index.ts:221` — `if (secret) headers["X-Signature-256"] = "sha256=" + await hmacSign(bodyJson, secret);`
  - `supabase/functions/webhook-dispatcher/index.ts:237` — `success: res.ok,`
- **Causa raiz:** `secret_ref` é um nome de variável de ambiente vindo da tabela `outbound_webhooks`, resolvido em runtime com `Deno.env.get(hook.secret_ref)`. Se o admin cadastrou um `secret_ref` que não existe no secret store da Edge (nome errado, segredo nunca provisionado, rotação que renomeou), `secret` fica `null` e o `if (secret)` simplesmente não adiciona o header `X-Signature-256`. A entrega segue, e se o destino responder 2x
- **Impacto no negócio:** O integrador do outro lado não tem como distinguir um evento legítimo do portal de um evento falsificado por terceiros, e o painel de webhooks mostra entrega bem-sucedida. A quebra de assinatura passa invisível até alguém abusar.
- **Verificação adversarial:** O arquivo nao teve nenhum commit entre 54e7819 e HEAD (`git log 54e7819..HEAD -- supabase/functions/webhook-dispatcher/index.ts` volta vazio) e eu reli o trecho: linha 220 `const secret = hook.secret_ref ? Deno.env.get(hook.secret_ref) : null;`, linha 221 `if (secret) headers["X-Signature-256"] = ...` e linha 237 `success: res.ok`. Confirmado: secret_ref que nao resolve em env degrada a entrega para NAO ASSINADA em silencio e o registro em webhoo
- **Etapas previstas no plano:** 1

#### F-111 — Entrega de webhook de saída não tem chave de idempotência e espera o backoff dentro da própria função

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO · **precisa de aprovação humana**
- **Camada:** INTEGRACOES EXTERNAS E WEBHOOKS
- **Evidência (código de 01/12):**
  - `supabase/functions/webhook-dispatcher/index.ts:218` — `"X-Delivery-Attempt": String(attempt),`
  - `supabase/functions/webhook-dispatcher/index.ts:251` — `await new Promise((r) => setTimeout(r, delay));`
  - `supabase/functions/webhook-dispatcher/index.ts:262` — `await new Promise((r) => setTimeout(r, delay));`
- **Causa raiz:** O payload enviado carrega `event` + `timestamp` e os headers identificam o webhook e o número da tentativa, mas nenhum identificador estável da entrega (existe `payload_hash`, calculado e gravado em `webhook_deliveries`, e ele não vai no header). Como o retry é duplo — laço interno com `setTimeout` de até 5+30+120s por hook, serial entre hooks, e `retry_failed_webhook_deliveries()` reenfileirando por fora — e quem di
- **Impacto no negócio:** O sistema do parceiro pode criar o mesmo negócio/pedido duas vezes a partir de um único evento, porque não recebe nada que permita descartar a repetição. E, como a função dorme até ~2,5 min por webhook esperando o backoff, a entrega acontece fora da janela observada por quem disparou — ninguém no portal sabe se saiu.
- **Verificação adversarial:** Li `supabase/functions/webhook-dispatcher/index.ts` no HEAD — `git log --oneline 54e7819..HEAD` nesse arquivo nao retorna nada. Os headers montados em 213-218 sao `Content-Type`, `User-Agent`, `X-Event`, `X-Webhook-Id`, `X-Delivery-Attempt` (+ `X-Signature-256` quando ha segredo em 219-221): nenhum identificador estavel de entrega. O `payload_hash` e calculado em 200 (`const phash = await payloadHash(bodyJson)`) e gravado em `webhook_deliveries` 
- **Etapas previstas no plano:** 2

#### F-112 — Webhook de entrada responde "recebido" mas nada no portal consome o evento

- **Severidade:** Media · **Confiança:** confirmado · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** INTEGRACOES EXTERNAS E WEBHOOKS
- **Evidência (código de 01/12):**
  - `supabase/functions/webhook-inbound/index.ts:108` — `processed: accepted,`
  - `supabase/functions/webhook-inbound/index.ts:138` — `return new Response(JSON.stringify({ ok: true, received: true }), {`
  - `src/components/admin/connections/InboundEventsPanel.tsx:125` — `{row.processed ? "OK" : "—"}`
- **Causa raiz:** A tabela `inbound_webhook_events` só é escrita por esta função, lida pelo painel `InboundEventsPanel.tsx` e limpada por `cleanup_webhook_logs()`. Não existe trigger, cron ou outra função que reaja ao evento, e a coluna `processed` é preenchida com `accepted` (assinatura válida + evento permitido), não com "foi processado". O endpoint ainda responde `{ok:true, received:true}`, que o emissor interpreta como aceite para
- **Impacto no negócio:** Quem integra com o portal cadastra o endpoint, vê 200 e o contador "Recebidos" subir, e conclui que o portal está reagindo ao evento — mas nada acontece no pedido, no orçamento ou na verba. O erro só aparece depois, como divergência entre os dois sistemas, sem pista de onde parou.
- **Verificação adversarial:** Confirmei no HEAD (sem commits no intervalo nos dois arquivos). `webhook-inbound/index.ts:108` grava `processed: accepted`, e `accepted` e definido na linha 98 como `signatureValid && eventAllowed` — ou seja, "aceito", nao "processado"; a linha 138 responde `{ ok: true, received: true }`. Procurei consumidor: `grep -rn inbound_webhook_events src supabase scripts` da apenas (a) esta funcao escrevendo, (b) `src/components/admin/connections/InboundE
- **Etapas previstas no plano:** 3

#### F-102 — Webhook criado em /admin/conexoes nunca funciona: o segredo HMAC é env var que o dono não consegue provisionar

- **Severidade:** Media · **Confiança:** confirmado · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** INTEGRACOES EXTERNAS E WEBHOOKS
- **Evidência (código de 01/12):**
  - `src/components/admin/connections/WebhooksTab.tsx:107` — `const secretRef = `OUTBOUND_WEBHOOK_SECRET_${Date.now().toString(36).toUpperCase()}`;`
  - `src/components/admin/connections/WebhooksTab.tsx:114` — `description: `Configure o secret ${secretRef} no painel de Secrets do Lovable para assinar payloads.`,`
  - `src/components/admin/connections/WebhooksTab.tsx:125` — `const secretRef = `INBOUND_WEBHOOK_HMAC_${slug.toUpperCase().replace(/-/g, "_")}`;`
- **Causa raiz:** A UI gera um nome de variável de ambiente por endpoint e manda o dono "configurar o secret no painel do Lovable" — mas (a) o Lovable não é mais o publicador (docs/agentes/servicos.md: Vercel é o oficial desde 08/11/2026), (b) /admin/conexoes grava em `integration_credentials`, e (c) `webhook-inbound` e `webhook-dispatcher` leem só `Deno.env.get(...)`, nunca `resolveCredential()` — confirmado por grep: as duas funções
- **Impacto no negócio:** Toda integração por webhook cadastrada pelo painel nasce quebrada: o que chega de fora é recusado como "assinatura inválida" e o que sai vai sem assinatura, então o parceiro não tem como confirmar que o aviso veio do portal.
- **Verificação adversarial:** Confere no HEAD, com severidade rebaixada. Li src/components/admin/connections/WebhooksTab.tsx:107 e :125 — os nomes de env var (`OUTBOUND_WEBHOOK_SECRET_<ts>`, `INBOUND_WEBHOOK_HMAC_<SLUG>`) continuam gerados no navegador, e o toast em :114 ainda manda "Configure o secret ... no painel de Secrets do Lovable" (Lovable não é mais o publicador). Do outro lado, supabase/functions/webhook-inbound/index.ts:90 lê `Deno.env.get(endpoint.hmac_secret_ref)
- **Etapas previstas no plano:** 2

#### F-069 — webhook-inbound grava o payload de até 1 MiB de chamador não autenticado antes de validar o HMAC

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** EDGE FUNCTIONS / ROBUSTEZ E CONTRATO
- **Evidência (código de 01/12):**
  - `supabase/functions/webhook-inbound/index.ts:103` — `const { error: eventError } = await supabase.from("inbound_webhook_events").insert({       endpoint_id: endpoint.id,       event_type: eventType,     `
  - `supabase/functions/webhook-inbound/index.ts:120` — `const { error: metricsError } = await supabase.rpc("increment_webhook_endpoint_metrics", {`
  - `supabase/functions/webhook-inbound/index.ts:127` — `if (!signatureValid) {       return new Response(JSON.stringify({ error: "Assinatura inválida" }), {         status: 401,`
- **Causa raiz:** A função é pública por design e falha fechado na aceitação — isso está correto (linhas 90-98: sem segredo, `signatureValid` fica `false` e a resposta é 401). O problema é a ordem: o `insert` em `inbound_webhook_events` com o payload completo acontece na linha 103, antes do 401 da linha 127, e o incremento de métricas na linha 120 também. Não há rate limit nem dedupe. Quem conhecer um `slug` ativo — eles são curtos, p
- **Impacto no negócio:** Crescimento e custo de armazenamento do banco de produção controlados por quem está fora, e a trilha de eventos de webhook fica poluída de lixo, dificultando a investigação de uma entrega real.
- **Verificação adversarial:** Arquivo intacto desde 54e7819. Li supabase/functions/webhook-inbound/index.ts por completo e a ordem alegada se mantem: readLimitedBody com MAX_PAYLOAD_BYTES = 1_048_576 (linhas 15, 77), calculo do HMAC nas linhas 90-96, insert em inbound_webhook_events com o payload completo nas linhas 103-113 (payload: parsedPayload) e throw se eventError na 116, RPC increment_webhook_endpoint_metrics nas linhas 120-124, e so na linha 127-131 o 401 por assinatu
- **Etapas previstas no plano:** 2

#### F-063 — webhook-dispatcher dorme até 155s dentro do handler para fazer backoff, estourando o tempo de execução e duplicando entregas

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** EDGE FUNCTIONS / ROBUSTEZ E CONTRATO
- **Evidência (código de 01/12):**
  - `supabase/functions/webhook-dispatcher/index.ts:250` — `const delay = (backoff[attempt - 1] ?? backoff[backoff.length - 1] ?? 30) * 1000;`
  - `supabase/functions/webhook-dispatcher/index.ts:251` — `await new Promise((r) => setTimeout(r, delay));`
  - `supabase/functions/webhook-dispatcher/index.ts:261` — `const delay = (backoff[attempt - 1] ?? 30) * 1000; // ramo catch`
- **Causa raiz:** O retry é síncrono: o laço `while (attempt < max && !success)` bloqueia no `setTimeout` entre tentativas. Com a política padrão `[5, 30, 120]` e `max_attempts` até 5, uma única `hook` pode dormir 155s, e o laço externo repete isso para cada webhook assinado no evento. Quando o runtime encerra a invocação no meio, o bloco final que atualiza `consecutive_failures` e aciona o circuit breaker (linhas 267-279) nunca roda,
- **Impacto no negócio:** Webhook lento faz o disparo morrer pela metade, o webhook defeituoso nunca é desativado pelo circuit breaker e o integrador recebe o mesmo evento várias vezes. No painel de teste, um destino inalcançável aparece com resposta 200.
- **Verificação adversarial:** O sleep bloqueante continua identico no HEAD: webhook-dispatcher/index.ts:250-251 (`const delay = (backoff[attempt - 1] ?? backoff[backoff.length - 1] ?? 30) * 1000; await new Promise((r) => setTimeout(r, delay));`) e 261-262 no ramo de excecao, dentro do `while (attempt < max && !success)` da linha 210, que por sua vez esta no `for (const hook of hooks)` da linha 203. Com `max` limitado a 5 (linha 205) e backoff padrao [5,30,120] cujo fallback r
- **Etapas previstas no plano:** 2

#### F-113 — O único caminho de e-mail sem Idempotency-Key é o transacional, que pode duplicar no timeout

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** INTEGRACOES EXTERNAS E WEBHOOKS
- **Evidência (código de 01/12):**
  - `supabase/functions/send-transactional-email/deliver.ts:35` — `const response = await fetch("https://api.resend.com/emails", {`
  - `supabase/functions/send-transactional-email/deliver.ts:60` — `return { accepted: false, errorCode: "provider_result_unknown" };`
- **Causa raiz:** Os outros três caminhos Resend do repo mandam `Idempotency-Key` (`_shared/approval-delivery.ts:60`, `_shared/scheduled-report-email.ts:46`, `_shared/step-up-otp-delivery.ts:47`); este não. Quando o POST estoura os 10s, a função devolve `provider_result_unknown` — ou seja, não sabe se o e-mail saiu — e o portal responde 502, convidando a nova tentativa, que vira um segundo e-mail.
- **Impacto no negócio:** O cliente recebe o mesmo aviso de orçamento/pedido duas ou três vezes quando o provedor está lento, o que passa impressão de desorganização e, em aviso de aprovação, pode gerar ação duplicada do outro lado.
- **Verificação adversarial:** Li `supabase/functions/send-transactional-email/deliver.ts` no HEAD (unico commit no intervalo, a8dad98/#411, mexeu na resolucao de destinatario). O POST em 35-49 tem `redirect: "error"` e `signal: AbortSignal.timeout(10_000)`, mas nenhum `Idempotency-Key`; o `catch` da linha 59-61 devolve `{ accepted: false, errorCode: "provider_result_unknown" }`, isto e, resultado desconhecido depois do timeout. Conferi os outros tres caminhos Resend citados e
- **Etapas previstas no plano:** 1

---

## CR-10 — Chamada a serviço externo sem timeout e sem disjuntor

**Causa raiz comum:** Oito funções sem `AbortController`, dois disjuntores concorrentes para o mesmo backend e antivírus que falha aberto ou bloqueia tudo.

**Ocorrências confirmadas:** 5 · **pior severidade:** Alta · **IDs:** F-058, F-066, F-110, F-025, F-109

#### F-058 — secure-upload desliga o antivírus em silêncio quando VIRUSTOTAL_API_KEY não está configurada, e grava auditoria afirmando que o VirusTotal verificou

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** EDGE FUNCTIONS / ROBUSTEZ E CONTRATO
- **Evidência (código de 01/12):**
  - `supabase/functions/secure-upload/index.ts:81` — `let scanDetails: Record<string, unknown> = { source: "VirusTotal", checked_at: new Date().toISOString() };`
  - `supabase/functions/secure-upload/index.ts:89` — `if (vtApiKey) {`
  - `supabase/functions/secure-upload/index.ts:157` — `auditData.status_code = isSuspicious ? 403 : 200;`
- **Causa raiz:** Todo o bloco de verificação está dentro de `if (vtApiKey)` (linha 79). Sem o segredo, `isSuspicious` permanece `false`, o arquivo vai para `personalization-images/verified/...` e `file_scan_logs` recebe `scan_result = { source: "VirusTotal", checked_at: <agora> }` com `status_code: 200` — sem nenhum campo que distinga "não verificado" de "verificado e limpo". Note o contraste deliberado: quando a chave existe e a cha
- **Impacto no negócio:** Uploads de arte entram no bucket tratado como verificado sem nenhuma checagem de malware, e o registro de auditoria diz que o VirusTotal analisou o arquivo. Numa apuração posterior, o log aponta uma verificação que nunca aconteceu.
- **Verificação adversarial:** Confere no codigo de hoje, com as linhas deslocadas pelo commit `25177c5 fix: arte do mockup passa pelo scanner de seguranca (SIC-072) (#516)` (que adicionou autenticacao e a escolha de bucket, mas nao mexeu nisto). `supabase/functions/secure-upload/index.ts:81-84` ja inicializa `scanDetails = { source: "VirusTotal", checked_at: <agora> }` antes de qualquer chamada; a linha 87 le `VIRUSTOTAL_API_KEY` e TODO o bloco de verificacao esta dentro do `
- **Etapas previstas no plano:** 1

#### F-066 — Chamadas a terceiros sem timeout nem AbortController em 8 funções, inclusive duas publicadas pela allowlist

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** EDGE FUNCTIONS / ROBUSTEZ E CONTRATO
- **Evidência (código de 01/12):**
  - `supabase/functions/_shared/ai-usage.ts:309` — `response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", { // sem signal — unico caminho de bi-copilot, comparison-ai-advisor e ki`
  - `supabase/functions/market-intelligence-insights/index.ts:285` — `const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {`
  - `supabase/functions/validate-access/index.ts:23` — `const response = await fetch(`http://ip-api.com/json/${ip}?fields=status,city,regionName,countryCode,org,query`);`
- **Causa raiz:** O repositório tem o wrapper correto em `_shared/external-fetch.ts`: `fetchExternal` aplica `AbortController` com `DEFAULT_TIMEOUT_MS = 15_000` (linhas 37, 87-104) e valida a URL contra SSRF (`assertExternalUrl`, linhas 59-75); `fetchWithBreaker` soma o circuit breaker. Essas 8 funções chamam `fetch` global direto, sem `signal` e sem o wrapper. Em `validate-access/index.ts:23` a chamada é ainda `http://` (texto claro)
- **Impacto no negócio:** Quando o provedor de IA ou o integrador trava sem responder, a requisição do usuário fica pendurada até o runtime matar a função: a tela parece congelada e o custo de execução é cobrado pelo tempo todo. No caso de `analyze-logo-colors`, a função pode ser induzida a buscar endereços internos.
- **Verificação adversarial:** A classe de bug persiste, mas 3 dos 4 locais citados mudaram e o plano de correcao precisa dos enderecos novos. Conferido um por um no HEAD: (a) bi-copilot/index.ts:87, comparison-ai-advisor/index.ts:101 e kit-ai-builder/index.ts:53 NAO fazem mais `fetch` direto — `grep "fetch(" ` nos tres nao retorna nada; todos passam por `callAiWithTracking` (commit fbd10fc). O problema MIGROU para o helper: supabase/functions/_shared/ai-usage.ts:309 `response
- **Etapas previstas no plano:** 3

#### F-110 — Seis chamadas a serviço externo sem timeout nem circuit breaker, contra o padrão do próprio repo

- **Severidade:** Media · **Confiança:** confirmado · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** INTEGRACOES EXTERNAS E WEBHOOKS
- **Evidência (código de 01/12):**
  - `supabase/functions/_shared/ai-usage.ts:309` — `response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {`
  - `supabase/functions/quote-sync/index.ts:332` — `const response = await fetch(n8nWebhookUrl, {`
  - `supabase/functions/quote-sync/index.ts:350` — `const response = await fetch(webhookUrl, {`
- **Causa raiz:** Essas chamadas usam `fetch` nu, sem `AbortSignal`/`AbortController` e sem passar pelo `CircuitBreaker`, enquanto `_shared/external-fetch.ts` existe exatamente para isso (timeout padrão de 15s em `DEFAULT_TIMEOUT_MS`, breaker em `fetchWithBreaker`) e é exigido por `CONTRIBUTING.md:101-102` e pelo ADR `docs/adr/0005-resilience-circuit-breaker.md`. As funções de IA tratam 429, mas não tratam "o provedor aceitou a conexã
- **Impacto no negócio:** Quando o gateway de IA ou o n8n ficam lentos, a tela fica girando até a plataforma matar a requisição, e cada usuário que tenta de novo abre outra chamada pendurada — o recurso degrada para todos em vez de falhar rápido com "serviço indisponível, tente em 1 minuto".
- **Verificação adversarial:** Metade dos locais citados mudou, o problema nao. `bi-copilot/index.ts:83` e `kit-ai-builder/index.ts:47` NAO tem mais fetch direto: o commit fbd10fc (#536) trocou os dois por `callAiWithTracking` de `_shared/ai-usage.ts` (bi-copilot:4 e :87; kit-ai-builder:3 e :53). Mas li `_shared/ai-usage.ts:309` e o fetch nu so foi centralizado, nao corrigido: `response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", { method, headers, body
- **Etapas previstas no plano:** 3

#### F-025 — Dois CircuitBreaker concorrentes protegem o mesmo backend externo, com estado separado e janelas de recuperacao diferentes

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** INTERFACE / CODIGO MORTO E DUPLICACAO (src/components, src/h
- **Evidência (código de 01/12):**
  - `src/lib/circuit-breaker.ts:14` — `export class CircuitBreaker {  // opções: failureThreshold, resetTimeout; pool via getCircuitBreaker`
  - `src/lib/security/circuit-breaker.ts:20` — `export class CircuitBreaker {  // opções: failureThreshold, cooldownPeriodMs, successThreshold`
  - `src/lib/external-db/invoke.ts:15` — `const bridgeBreaker = getCircuitBreaker(BRIDGE_NAME, { failureThreshold: 10, resetTimeout: 45000 });`
- **Causa raiz:** Sao duas classes CircuitBreaker completas e independentes, com opcoes de nomes diferentes (resetTimeout x cooldownPeriodMs, e successThreshold que so existe na segunda) e sem registro compartilhado: src/lib/circuit-breaker.ts tem um pool nomeado via getCircuitBreaker (linha 89) e src/lib/security/circuit-breaker.ts e instanciada direto com new. As duas estao vivas e protegem caminhos que vao para o MESMO catalogo ext
- **Impacto no negócio:** Quando o catalogo externo cai, metade das chamadas do portal para de tentar e a outra metade continua insistindo, porque cada caminho conta falhas por conta propria. O resultado para o usuario e tela de produto que as vezes responde rapido com erro e as vezes fica pendurada, e recuperacao em tempos diferentes (45s de u
- **Verificação adversarial:** Confere inteiro e nos mesmos números de linha. As duas classes CircuitBreaker existem no HEAD, independentes: src/lib/circuit-breaker.ts:14 (opções failureThreshold/resetTimeout, pool nomeado por getCircuitBreaker) e src/lib/security/circuit-breaker.ts:20 (opções failureThreshold/cooldownPeriodMs/successThreshold, instanciada com new, sem pool). Confirmei que protegem o MESMO backend: src/lib/external-db/invoke.ts:13-18 abre o breaker com BRIDGE_
- **Etapas previstas no plano:** 2

#### F-109 — Cota do VirusTotal esgotada bloqueia todo upload de arte com erro de segurança

- **Severidade:** Media · **Confiança:** confirmado · **Status:** EXECUTADO
- **Camada:** INTEGRACOES EXTERNAS E WEBHOOKS
- **Evidência (código de 01/12):**
  - `supabase/functions/secure-upload/index.ts:117` — `throw new Error(`Falha na API de segurança (Status: ${vtRes.status})`);`
  - `supabase/functions/secure-upload/index.ts:134` — `status: 403,`
- **Causa raiz:** Qualquer status que não seja 200 ou 404 — inclusive o 429 de rate limit do VirusTotal — cai no `throw` e vira bloqueio preventivo com HTTP 403. A função não tem rate limit próprio (nenhum `RateLimiter`/`applyRateLimit` no arquivo) nem tratamento específico de 429, e não usa o circuit breaker; o plano gratuito do VirusTotal é de poucas consultas por minuto, e cada upload consome uma.
- **Impacto no negócio:** Numa rajada de uploads (um usuário enviando várias artes, ou vários usuários ao mesmo tempo) a cota do VirusTotal estoura e todos os uploads seguintes são recusados com "Segurança: Falha na API de segurança" — o usuário não consegue anexar a arte do pedido e a mensagem sugere que o arquivo dele é o problema.
- **Verificação adversarial:** Li `supabase/functions/secure-upload/index.ts` no HEAD. O unico commit no intervalo (25177c5, #516) nao mexeu nesse ramo: as linhas 112-117 seguem `if (vtRes.ok) {...} else if (vtRes.status === 404) {...} else { throw new Error(`Falha na API de seguranca (Status: ${vtRes.status})`) }`, e o `catch` logo abaixo grava `file_scan_logs` com `status_code: 403` e responde 403 com `Seguranca: ${reason}` (linhas 118-137). Logo um 429 do VirusTotal cai no 
- **Etapas previstas no plano:** 1

---

## CR-11 — Gate de CI que termina com sucesso sem verificar o que promete

**Causa raiz comum:** Checks pulados por autor, check obrigatório sem passo, gate de autorização cego para duas categorias, allowlist de deploy cobrindo 14 de 107 funções, ambiente de E2E sem segredo e documentos de CI desatualizados.

**Ocorrências confirmadas:** 9 · **pior severidade:** Alta · **IDs:** F-092, F-096, F-060, F-053, F-095, F-100, F-101, F-099, F-097

#### F-092 — Todos os 10 checks obrigatórios são pulados quando o autor da PR é `Copilot`, e check pulado conta como aprovado na branch protection

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** INFRAESTRUTURA, DEPLOY E CI
- **Evidência (código de 01/12):**
  - `.github/workflows/ci.yml:23` — `if: github.actor != 'Copilot'     name: Segurança, contratos e build`
  - `.github/workflows/security.yml:28` — `if: github.actor != 'Copilot'`
  - `.github/workflows/security.yml:50` — `if: github.actor != 'Copilot'`
- **Causa raiz:** Os 10 contextos exigidos pela branch protection de `main` são exatamente os 10 jobs que carregam `if: github.actor != 'Copilot'`. Quando a condição é falsa o job não roda e o GitHub publica o check run com conclusão `skipped`; a branch protection trata `skipped` (como `neutral`) igual a sucesso. Resultado: uma PR cujo `github.actor` é `Copilot` nasce com os 10 required checks satisfeitos sem que nenhum teste, build, 
- **Impacto no negócio:** Uma alteração pode chegar ao portal em produção sem passar por nenhuma verificação de segurança, teste ou build, bastando que a PR tenha sido aberta pelo agente Copilot.
- **Verificação adversarial:** Confirmado no HEAD: os 11 jobs que produzem os 10 contextos obrigatorios continuam com `if: github.actor != 'Copilot'` — ci.yml:23 (`Segurança, contratos e build`), security.yml:28 (`npm audit — CVE Scan`) e :50 (`Gitleaks — Secret Scan`), codeql.yml:27 (`Analyze (...)`), bundle-check.yml:16, lighthouse.yml:16, e2e.yml:20 (`Validar origem confiável`) e :36 (`e2e`), sicoob-ci.yml:40 (`Verba e aprovação transacionais`), :69 (`Entrada e demonstração
- **Etapas previstas no plano:** 1

#### F-096 — `Validar origem confiável` é check obrigatório que não executa nenhum passo em PR — nunca pode falhar

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO · **precisa de aprovação humana**
- **Camada:** INFRAESTRUTURA, DEPLOY E CI
- **Evidência (código de 01/12):**
  - `.github/workflows/e2e.yml:19` — `validate-source:     if: github.actor != 'Copilot'     name: Validar origem confiável`
  - `.github/workflows/e2e.yml:25` — `if: github.event_name == 'workflow_dispatch'`
- **Causa raiz:** O job `validate-source` tem um único passo, e esse passo é condicionado a `github.event_name == 'workflow_dispatch'`. Em PR — o único evento em que a branch protection avalia o check — o passo é pulado, o job termina com zero comandos executados e reporta sucesso. Como "Validar origem confiável" está entre os 10 contextos exigidos, ele ocupa uma vaga de gate obrigatório sem verificar nada: a validação real (recusar d
- **Impacto no negócio:** A lista de verificações obrigatórias do projeto aparenta ser mais rigorosa do que é: uma das dez não checa nada em nenhuma proposta de mudança.
- **Verificação adversarial:** Confirmado em e2e.yml:19-33: o job `validate-source` (name `Validar origem confiável`, um dos 10 required checks de docs/agentes/github-ci.md:34) tem um unico step, `Restringir disparo manual à main`, com `if: github.event_name == 'workflow_dispatch'` (e2e.yml:25). Em `pull_request` — unico evento em que a branch protection avalia o contexto — o step e pulado e o job termina success sem executar comando nenhum. Procurei outro step ou script no jo
- **Etapas previstas no plano:** 1

#### F-060 — O gate de CI de autorização não verifica enforcement das categorias authenticated e service — 48 das 107 funções passam sem nenhuma prova de auth

- **Severidade:** Media · **Confiança:** confirmado · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** EDGE FUNCTIONS / ROBUSTEZ E CONTRATO
- **Evidência (código de 01/12):**
  - `scripts/check-edge-authorization.mjs:110` — `const ROLE_REQUIRED = { supervisor: ['supervisor','dev'], dev: ['dev'] };`
  - `scripts/check-edge-authorization.mjs:117` — `if (!ROLE_REQUIRED[entry.category]) continue; // so validamos supervisor/dev`
  - `scripts/check-edge-authorization.mjs:164` — `if (entry?.category !== 'authenticated') continue; // bloco 4c nao cobre service`
- **Causa raiz:** O laço de enforcement sai cedo para toda categoria que não seja `supervisor` ou `dev` (linha 116). Pelo sumário do próprio gate, isso deixa 32 funções `authenticated` e 16 `service` sem qualquer verificação estática de que o handler autentica. É por isso que `quote-sync` e `kit-ai-builder`, sem uma linha de auth, atravessam o CI verde. O gate também compara `gatewayVerifyJwt` com `supabase/config.toml` (linhas 100-10
- **Impacto no negócio:** A trava que o repositório confia para impedir edge sem autorização não cobre quase metade das funções. Um PR novo pode publicar um endpoint aberto e o CI aprova.
- **Verificação adversarial:** Metade do achado foi corrigida e metade continua. Corrigido: o commit `9ecd06e` adicionou o bloco 4c em `scripts/check-edge-authorization.mjs:151-182`, que agora exige prova estatica por AST (`authorize()`, `authenticateUser()`, `authenticateRequest()` ou `auth.getUser()`) em toda funcao `category: "authenticated"` — as 32 funcoes dessa categoria passaram a ser fiscalizadas, e o proprio comentario das linhas 153-155 registra que era por isso que 
- **Etapas previstas no plano:** 2

#### F-053 — A allowlist de publicação cobre 14 das 107 funções, mas 89 estão declaradas como 'deployed' sem nenhum workflow que as publique

- **Severidade:** Media · **Confiança:** confirmado · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** EDGE FUNCTIONS / AUTENTICAÇÃO E AUTORIZAÇÃO
- **Evidência (código de 01/12):**
  - `scripts/ci/verify-supabase-functions-published.mjs:4` — `export const requiredFunctions = [ ... ]  // 28 nomes para 107 funcoes no FS`
  - `scripts/check-edge-authorization.mjs:230` — `if (entry.runtime === 'source-only' && publicadas.has(fn)) {  // so a direcao oposta e fiscalizada`
  - `supabase/functions/_shared/edge-authz-manifest.ts:48` — `runtime?: "deployed" | "source-only";  // default deployed, sem fiscal contra o runtime real`
- **Causa raiz:** Existe um único workflow que publica edge functions e ele itera uma lista fixa de 14 nomes. O manifesto marca apenas 4 funções como `source-only`; as outras 103 herdam o default `deployed` — ou seja, 89 funções afirmam estar no runtime canônico sem nenhum caminho versionado que as coloque lá. O gate só valida a direção oposta (`source-only` que aparece na allowlist, linhas 196-204) e que todo item da allowlist esteja
- **Impacto no negócio:** Corrigir qualquer um dos problemas de segurança acima, mergear e ver o CI verde não coloca a correção no ar: para 89 das 110 funções não existe botão de publicar no repositório. Pior, o estado atual delas em produção foi posto à mão e ninguém sabe se bate com o código da main.
- **Verificação adversarial:** Confere, com numeros atualizados e agora com prova no estado medido. A allowlist cresceu de 14 para 28 nomes (rodei `node -e` importando scripts/ci/verify-supabase-functions-published.mjs: 28 entradas) e a lista fixa do .github/workflows/deploy-sicoob-functions.yml:42-69 repete os mesmos 28; continua sendo o unico workflow que publica edge. No manifesto so 4 funcoes sao source-only (grep em supabase/functions/_shared/edge-authz-manifest.ts: error
- **Etapas previstas no plano:** 2

#### F-095 — E2E autenticado e teste de RLS de orçamento nunca chegam a rodar: o environment `e2e-qa` não tem nenhum secret nem a variável exigida

- **Severidade:** Media · **Confiança:** confirmado · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** INFRAESTRUTURA, DEPLOY E CI
- **Evidência (código de 01/12):**
  - `.github/workflows/e2e.yml:81` — `e2e-authenticated:     if: github.event_name == 'workflow_dispatch'     needs: validate-source     environment: e2e-qa`
  - `.github/workflows/e2e.yml:276` — `environment: e2e-qa  # e2e-regression`
  - `.github/workflows/security-compliance.yml:86` — `environment: e2e-qa  # seller-quote-rls-test`
- **Causa raiz:** Os jobs `e2e-authenticated` (e2e.yml:84), o job de smoke que depende dele (e2e.yml:276) e `seller-quote-rls-test` (security-compliance.yml:86) todos declaram `environment: e2e-qa` e consomem `secrets.E2E_SUPABASE_URL`, `secrets.E2E_SUPABASE_PROJECT_ID`, `secrets.E2E_SUPABASE_PUBLISHABLE_KEY`, `secrets.E2E_SUPABASE_SERVICE_ROLE_KEY` e `vars.E2E_ALLOWED_PROJECT_ID`. Nenhum desses cinco existe: o environment `e2e-qa` te
- **Impacto no negócio:** Nada verifica automaticamente as telas que exigem login — pedido, aprovação, verba, escopo de vendedor. Quebras nesses fluxos só aparecem para o usuário final.
- **Verificação adversarial:** Estrutura intacta no HEAD: e2e.yml:81-84 (`e2e-authenticated`, `if: workflow_dispatch`, `environment: e2e-qa`), e2e.yml:276 (`e2e-regression`, mesmo environment, `needs: e2e-authenticated`) e security-compliance.yml:81-86 (`seller-quote-rls-test`, `environment: e2e-qa`). Os dois consomem `secrets.E2E_SUPABASE_URL/PROJECT_ID/PUBLISHABLE_KEY/SERVICE_ROLE_KEY` e `vars.E2E_ALLOWED_PROJECT_ID` (e2e.yml:96-119; security-compliance.yml:93-99) e o primei
- **Etapas previstas no plano:** 1

#### F-100 — AGENTS.md declara números e uma frequência que o repositório contradiz, e `check:agents-md` (check obrigatório) não verifica nenhum deles

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** EXECUTADO
- **Camada:** INFRAESTRUTURA, DEPLOY E CI
- **Evidência (código de 01/12):**
  - `AGENTS.md:141` — `Supabase (`supabase/functions/` com 106 funções — real: 110 diretórios`
  - `AGENTS.md:142` — `590 arquivos) de migration — real: 646 .sql`
  - `AGENTS.md:152` — ``regras/`) regeradas a cada 10 min por `contexto.yml` — real: cron horário`
- **Causa raiz:** AGENTS.md é o contrato que todo agente de IA lê antes de agir, e três afirmações dele estão erradas hoje: (a) "106 funções" e "590 arquivos" de migration — o repositório tem 110 diretórios em `supabase/functions/` e 624 `.sql` em `supabase/migrations/`; (b) "allowlist de 13 funções" em `deploy-sicoob-functions.yml` — o loop tem 14 nomes (`crm-db-bridge` é o 14º, linha 56); (c) "regeradas a cada 10 min por `contexto.y
- **Impacto no negócio:** As instruções que orientam os agentes de IA descrevem o projeto com números errados e prometem um dado mais recente do que ele é, o que leva a decisões tomadas sobre informação desatualizada.
- **Verificação adversarial:** Ainda vale, e a defasagem dos numeros piorou. Contei agora: ls -d supabase/functions/*/ = 110 diretorios e ls supabase/migrations/*.sql = 646 arquivos, contra '106 funcoes' em AGENTS.md:141 e '590 arquivos' em AGENTS.md:142. A frequencia tambem continua errada: AGENTS.md:152 diz 'regeradas a cada 10 min', e .github/workflows/contexto.yml:37 tem cron '7 * * * *' — de hora em hora, no minuto 7. O item (b) do auditor foi corrigido no intervalo: AGEN
- **Etapas previstas no plano:** 2

#### F-101 — PENDENCIAS.md e RELATORIO_CI.md descrevem um CI que não é mais o atual: as causas de falha que apontam como bloqueantes já não existem

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** EXECUTADO
- **Camada:** INFRAESTRUTURA, DEPLOY E CI
- **Evidência (código de 01/12):**
  - `PENDENCIAS.md:22` — `| Qualidade contínua | ... auditoria de dependências aponta `undici` e `zod` com vulnerabilidades high.`
  - `PENDENCIAS.md:24` — `| CodeQL | ... configuração `4.39.1` diverge da versão efetiva `4.38.2`, sem SARIF. A correção está no PR #164, ainda aberto.`
  - `PENDENCIAS.md:4` — `Atualizado em: 2026-10-30`
- **Causa raiz:** Os dois arquivos que AGENTS.md manda ler antes de qualquer tarefa ("`PENDENCIAS.md` (o que está quebrado), `RELATORIO_CI.md` (estado do CI)") estão datados de 30-31/10/2026, e o HEAD é de 22/11/2026. Verificando no código atual: (a) o bloqueio por `npm audit` alto em `undici`/`zod` não existe mais — a árvore instalada tem zero vulnerabilidades, e `scripts/lib/npm-audit-policy.mjs:11` mostra que a única exceção viva h
- **Impacto no negócio:** Quem abre o projeto lê um diagnóstico errado do que está quebrado e trabalha no problema errado, enquanto as pendências reais continuam de pé.
- **Verificação adversarial:** Confere. git log 54e7819..HEAD -- PENDENCIAS.md RELATORIO_CI.md nao retorna nenhum commit: os dois arquivos que AGENTS.md:148 manda ler antes de qualquer tarefa seguem datados de PENDENCIAS.md:4 ('Atualizado em: 2026-10-30') e RELATORIO_CI.md:4 ('Snapshot atualizado — 2026-10-31'). As causas que eles apontam como bloqueantes nao existem mais: (a) rodei `npm audit --audit-level=high` agora e `undici`/`zod` nao aparecem — o unico achado alto/critic
- **Etapas previstas no plano:** 1

#### F-099 — Cinco VITE_* lidas pelo código não constam do único exemplo de env de produção, entre elas o interruptor único do Sentry (falha silenciosa = zero telemetria de erro)

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** INFRAESTRUTURA, DEPLOY E CI
- **Evidência (código de 01/12):**
  - `.env.production.example:3` — `VITE_SUPABASE_URL=https://seu-projeto.supabase.co (lista so as 3 do Supabase + VAPID na linha 11)`
  - `src/lib/sentry.ts:26` — `function shouldLoadSentry(): boolean { const dsn = import.meta.env.VITE_SENTRY_DSN ...; return !!dsn; }`
  - `src/services/encryption.ts:87` — `const secret = import.meta.env.VITE_APP_ENCRYPTION_KEY || 'sicoob-fallback-secret-2026';`
- **Causa raiz:** O código lê 7 `VITE_*` além das três do exemplo: `VITE_SENTRY_DSN`, `VITE_APP_ENCRYPTION_KEY`, `VITE_ENABLE_DEMO_PAGES`, `VITE_LOVABLE_PREVIEW`, `VITE_SHOW_DEV_INFRA_MESSAGES` e as `VITE_SICOOB_TEST_*`. `.env.production.example` lista apenas as três do Supabase, nenhum workflow define as demais no build, e não existe nenhuma validação (de build, de CI ou de runtime) que verifique a presença das envs de produção. O ca
- **Impacto no negócio:** Se a chave do monitoramento não estiver cadastrada na hospedagem, nenhum erro que o usuário encontra no portal é reportado a ninguém: a equipe só descobre a falha quando alguém reclama.
- **Verificação adversarial:** Continua valendo, com uma correcao parcial: .env.production.example ganhou VITE_VAPID_PUBLIC_KEY (linha 11), mas segue sem VITE_SENTRY_DSN, VITE_APP_ENCRYPTION_KEY, VITE_ENABLE_DEMO_PAGES, VITE_LOVABLE_PREVIEW, VITE_SHOW_DEV_INFRA_MESSAGES, VITE_DEV_CONTACT_EMAIL e as cinco VITE_SICOOB_TEST_*. Li src/lib/sentry.ts:26-29: shouldLoadSentry() retorna !!VITE_SENTRY_DSN e loadSentry() (linha 31-34) devolve null sem DSN — sem log, sem aviso; se a varia
- **Etapas previstas no plano:** 2

#### F-097 — vercel.json (publicador real) não tem X-Frame-Options nem as regras de cache do public/_headers, e o teste de paridade só compara a CSP

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** EXECUTADO
- **Camada:** INFRAESTRUTURA, DEPLOY E CI
- **Evidência (código de 01/12):**
  - `vercel.json:12` — `"headers": [ ... bloco /:path* sem X-Frame-Options e sem Cache-Control`
  - `vercel.json:49` — `"headers": [ ... bloco / sem X-Frame-Options e sem Cache-Control`
  - `public/_headers:3` — `X-Frame-Options: SAMEORIGIN`
- **Causa raiz:** `public/_headers` é formato Netlify/Cloudflare Pages; na Vercel ele é apenas um arquivo estático servido em `/_headers` e não produz header nenhum. Como a Vercel é o publicador oficial (AGENTS.md, decidido 08/11/2026), só valem os headers de `vercel.json`. Comparando os dois arquivos, a CSP é byte a byte idêntica, mas `X-Frame-Options: SAMEORIGIN` e `X-XSS-Protection: 1; mode=block` existem só em `public/_headers`, e
- **Impacto no negócio:** O portal vai ao ar sem a proteção contra ser embutido em site de terceiro (risco de clickjacking em telas de aprovação) e sem a regra que impede o navegador de guardar uma versão velha do aplicativo, que foi a causa de uma quebra anterior em produção.
- **Verificação adversarial:** Comparei os dois arquivos no HEAD. public/_headers:3 e :7 declaram `X-Frame-Options: SAMEORIGIN` e `X-XSS-Protection: 1; mode=block`; vercel.json nao tem nenhum dos dois em nenhum dos dois blocos (`/:path*`, linhas 12-45, e `/`, linhas 49-82). As regras de cache de public/_headers:13-37 (`/assets/*` immutable, `/sw.js`, `/manifest.json`, `/` e `/index.html` com `no-cache, no-store, must-revalidate`) tambem nao existem em vercel.json. O teste de p
- **Etapas previstas no plano:** 2

---

## CR-12 — Funcionalidade construída e nunca ligada

**Causa raiz comum:** 17 páginas sem rota, componentes de regra de negócio prontos e nunca montados, hooks e serviços inalcançáveis, subsistema de notificação morto e ações que só mostram toast.

**Ocorrências confirmadas:** 9 · **pior severidade:** Alta · **IDs:** F-057, F-043, F-019, F-021, F-022, F-023, F-026, F-027, F-012

#### F-057 — Subsistema de notificações/digest está morto: os dois workers não enviam nada, o produtor não tem chamador e o cron não está aplicado

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** RASTREADO · **precisa de aprovação humana**
- **Camada:** EDGE FUNCTIONS / ROBUSTEZ E CONTRATO
- **Evidência (código de 01/12):**
  - `supabase/functions/process-queue/index.ts:56` — `const byUser = new Map<string, typeof unreadNotifs>(); // agrupado e descartado`
  - `supabase/functions/process-queue/index.ts:66` — `processed: byUser.size,`
  - `supabase/functions/send-digest/index.ts:49` — `const byUser = new Map<string, typeof unreadNotifs>();`
- **Causa raiz:** Três defeitos encadeados no mesmo fluxo. (a) `process-queue` e `send-digest` montam o agrupamento por usuário e devolvem apenas a contagem — o `Map` é descartado, nenhum e-mail, push ou linha de entrega é escrito; `send-digest` nem lê `notification_digests`, e `process-queue` nem lê `scheduled_notifications`. (b) Os dois exigem `requireInternalService(req)`, que valida o header `x-sicoob-internal-secret` (internal-se
- **Impacto no negócio:** As preferências de notificação que o usuário configura na tela (não perturbe, resumo diário/semanal) não têm efeito nenhum: nada é agendado, nada é entregue e nada é limpo. A tela de omnichannel lê tabelas que nunca são preenchidas nem esvaziadas.
- **Verificação adversarial:** Confirmei os tres elos no codigo de hoje; nenhum dos dois arquivos foi tocado desde 54e7819 (`git log 54e7819..HEAD -- supabase/functions/process-queue/index.ts supabase/functions/send-digest/index.ts` volta vazio). (a) `supabase/functions/process-queue/index.ts:56-72`: monta `byUser` e devolve so `processed: byUser.size`; o Map e descartado, nao ha insert de entrega, e o arquivo nao menciona `scheduled_notifications` em nenhuma linha. `supabase/
- **Etapas previstas no plano:** 4

#### F-043 — Acao em lote "Notificar SLA" so exibe toast de sucesso; nao chama nada

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** REGRAS DE NEGOCIO — src/lib/sicoob/**, src/lib/access/**, sr
- **Evidência (código de 01/12):**
  - `src/pages/sicoob/orders/OrdersPage.tsx:263` — `onClick={() => toast.success(`Alertas enviados para ${selection.selectedOrderIds.length} pedidos`)}><Clock className="h-4 w-4" /> Notificar SLA`
  - `src/pages/sicoob/orders/OrdersPage.tsx:261` — `function BulkActions({ selection }: { selection: OrdersController["selection"] }) {`
- **Causa raiz:** O onClick do botao e literalmente a chamada do toast de sucesso. Nao ha mutation, nao ha invoke de edge function, nao ha insert em fila de notificacao — ao contrario do botao vizinho ("Aprovar Selecionados", linha 259, onClick={selection.approve}), que chama o servico de verdade. A mensagem afirma um fato ("Alertas enviados para N pedidos") que nunca aconteceu.
- **Impacto no negócio:** Quem acompanha SLA seleciona os pedidos atrasados, clica em "Notificar SLA", le "Alertas enviados" e considera a cobranca feita. Nenhum alerta sai. O pedido atrasado segue parado e ninguem e avisado — e o registro mental da equipe e de que avisou.
- **Verificação adversarial:** Confere no código de hoje. `src/pages/sicoob/orders/OrdersPage.tsx:263` (dentro de `function BulkActions`, declarada em :261) tem literalmente `onClick={() => toast.success(`Alertas enviados para ${selection.selectedOrderIds.length} pedidos`)}` no botão `Notificar SLA`, enquanto o botão irmão na mesma linha usa `onClick={selection.approve}` com `disabled={selection.isBulkApproving}`. Não há mutation, invoke de edge nem insert: grep por `notificar
- **Etapas previstas no plano:** 1

#### F-019 — 17 páginas em src/pages nunca são montadas nem importadas (~4.200 linhas), incluindo duplicatas em sombra das telas que a rota realmente usa

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** INTERFACE / ROTEAMENTO E PROTECAO DE ROTA
- **Evidência (código de 01/12):**
  - `src/pages/GestorApprovalsPage.tsx:1` — `394L, nenhum import em src/; a rota /gestor/aprovacoes usa src/pages/sicoob/GestorApprovalsPage.tsx (sicoob-rbac.ts:21)`
  - `src/pages/admin/DevChallengeExamplesPage.tsx:1` — `439L, zero referências em src/, tests/ e e2e/`
  - `src/pages/QAPage.tsx:1` — `240L, zero referências`
- **Causa raiz:** Nenhuma catraca de CI liga `src/pages/**` ao inventário de rotas: scripts/check-route-error-element.mjs cobre API de data router e scripts/check-route-ref-usage.mjs cobre referência de rota, mas nada aponta a página que não é alcançada por rota nem por import. O repositório tem ferramenta para medir isso (inventario/estado/rotas.json lista `rota_sem_menu`), só não o inverso. O risco concreto não é o peso: é a duplica
- **Impacto no negócio:** Risco de uma correção de aprovação de pedido ser feita no arquivo que ninguém abre e parecer entregue. Além disso, telas prontas de cadastro de produto, promoção de usuário e histórico de aprovação estão escritas e sem porta de entrada.
- **Verificação adversarial:** O problema continua, bem menor do que o alegado. Varri src/pages/**/*.tsx procurando import por caminho (alias @/pages/... ou `from ".../<Nome>"`) em todo src/: sobram 5 paginas sem nenhum importador, nao 17, e ~1.312 linhas, nao ~4.200 — src/pages/GestorApprovalsPage.tsx (394L, sombra de src/pages/sicoob/GestorApprovalsPage.tsx, que e a usada por sicoob-rbac.ts:21), src/pages/admin/DevChallengeExamplesPage.tsx (439L), src/pages/QAPage.tsx (240L)
- **Etapas previstas no plano:** 3

#### F-021 — 17 paginas completas existem sem rota registrada; a orfa QuoteDetailPage e a unica consumidora de 4 telas de aprovacao, versoes, comentarios e historico de orcamento

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** EXECUTADO
- **Camada:** INTERFACE / CODIGO MORTO E DUPLICACAO (src/components, src/h
- **Evidência (código de 01/12):**
  - `src/pages/GestorApprovalsPage.tsx:39` — `export default function GestorApprovalsPage() {  // duplicata órfã; rota usa @/pages/sicoob/GestorApprovalsPage`
  - `src/pages/PersonalizationSimulator.tsx:1` — `página sem rota; única menção fora do arquivo é scripts/revisao/gerar-matriz.py:95`
  - `src/pages/QAPage.tsx:1` — `página sem rota e sem nenhuma referência em src/, tests/ ou e2e/`
- **Causa raiz:** Nenhum dos 119 defineRoute de src/routes/config/*.ts, nem as rotas declaradas direto em src/App.tsx, nem src/routes/clientRoutes.ts importam esses 17 arquivos de src/pages. Como o roteador usa import() com string literal (ex.: src/routes/config/quotes.ts:37), nao existe carga por glob ou por nome montado em runtime que pudesse alcanca-los — confirmado: 'grep -rn import.meta.glob src/' nao retorna nada. O caso de Quot
- **Impacto no negócio:** Funcionalidades pagas de desenvolvimento que o usuario nunca ve: no detalhe do orcamento nao ha aba de comentarios, nem historico de alteracoes, nem lista de versoes, nem o banner de aprovacao do gestor. No admin, telas de auditoria, dashboard de negocio, promocao de usuario e formulario de produto existem no codigo e 
- **Verificação adversarial:** O núcleo do achado já caiu. src/pages/QuoteDetailPage.tsx não existe mais no HEAD, removida em bbef329 'chore: remove QuoteDetailPage e os 4 componentes que so ele usava (#499)'; conferi por grep que QuoteHistoryTimeline, QuoteCommentsThread, QuoteVersionsList e QuoteManagerApprovalBanner não têm mais nenhuma ocorrência em src/, e o único sobrevivente dos cinco, QuoteApprovalNotes, hoje está montado em src/pages/QuoteViewPage.tsx:28,119. Logo a t
- **Etapas previstas no plano:** 5

#### F-022 — Componentes de regra de negocio Sicoob prontos e nunca montados: fila de aprovacao de desconto, limites de desconto do vendedor, banner de verba estourada e painel de aprovacao piloto

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** EXECUTADO
- **Camada:** INTERFACE / CODIGO MORTO E DUPLICACAO (src/components, src/h
- **Evidência (código de 01/12):**
  - `src/components/sicoob/BudgetExceededBanner.tsx:16` — `const totalSpent = Number(budget.verba_consumida) + currentTotal;  // componente nunca montado; substituto vivo é CartPaBudgetBalance`
  - `src/components/orders/PilotApprovalPanel.tsx:51` — `export function PilotApprovalPanel({ order }: PilotApprovalPanelProps) {  // nunca montado; substituto vivo é OrderPilotApprovalsTab`
- **Causa raiz:** 230 arquivos de src/components nao sao alcancaveis a partir de src/main.tsx. Nao e falso positivo de import dinamico: para 13 deles rodei grep do nome em src/, tests/ e e2e/ e o resultado foi vazio (unica ocorrencia e a propria definicao). Alguns tem substituto vivo e sao so sobra — ex.: a gestao de desconto em producao e src/components/admin/DiscountManagementPanel.tsx, montada em src/pages/admin/AdminUsuariosPage.t
- **Impacto no negócio:** O portal nao avisa o usuario quando o pedido estoura a verba do PA, mesmo com a tela pronta e escrita — o usuario descobre depois, na alcada. Supervisor nao tem a fila dedicada de aprovacao de desconto (aprova pelo painel generico, sem ver real_discount_percent por solicitacao), nao existe tela de limites de desconto p
- **Verificação adversarial:** Metade dos locais já não existe e a severidade alegada não se sustenta. src/components/admin/DiscountApprovalQueue.tsx e src/components/admin/SellerDiscountLimitsPanel.tsx foram removidos em 001247e 'chore: remove componentes e formulario de produto orfaos (ADM-33) (#519)' — não estão no HEAD. Os dois que restam continuam órfãos (grep do nome em src/, tests/ e e2e/ só acha a própria definição), mas procurei o substituto vivo de cada um antes de d
- **Etapas previstas no plano:** 6

#### F-023 — Hooks, services e libs inalcancaveis, incluindo o servico de cifra de PII, o audit-logger de acoes de admin e as feature flags

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** INTERFACE / CODIGO MORTO E DUPLICACAO (src/components, src/h
- **Evidência (código de 01/12):**
  - `src/services/encryption.ts:86` — `export async function protectPII(value: string): Promise<string> {  // zero consumidores em src/, tests/, e2e/, supabase/`
  - `src/lib/feature-flags.ts:78` — `export function isFeatureEnabled(flag: FeatureFlag, userRole?: string): boolean {  // zero imports`
- **Causa raiz:** 33 hooks, 10 modulos de src/lib, 4 de src/utils e 2 services nao sao alcancaveis a partir de src/main.tsx. Dois casos tem peso de conformidade: src/services/encryption.ts expoe protectPII/revealPII e tem zero referencias em todo o repo (grep de 'services/encryption' em src/, tests/, e2e/ e supabase/ vem vazio), isto e, a cifra de dado pessoal foi escrita e nunca ligada; e src/lib/audit-logger.ts expoe logAdminAction 
- **Impacto no negócio:** Ha funcoes de protecao de dado pessoal e de trilha de auditoria de acao de admin que parecem existir no codigo e nao rodam em nenhum fluxo — quem auditar o sistema pelo codigo conclui que existe protecao que nao existe. Alem disso, quase 50 modulos de logica que ninguem executa aumentam o custo e o risco de cada mudanc
- **Verificação adversarial:** Dois dos quatro locais caíram. src/lib/audit-logger.ts não existe mais no HEAD: removido em a9baa2a 'chore: remove utilitarios de frontend sem nenhum consumidor (FE-193) (#532)'. E src/hooks/sicoob/useSicoobBudget.ts tem consumidor vivo hoje — src/components/cart/CartPaBudgetBalance.tsx:3,19, que está montado em CartHeaderButton.tsx:267 e MiniCart.tsx:126, além de ser mockado em tests/components/cart/cart-header-scroll.test.tsx:75 — logo a alegaç
- **Etapas previstas no plano:** 4

#### F-026 — Favoritos e comparacao tem duas implementacoes gravando na mesma chave de localStorage, com formatos incompativeis

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** INTERFACE / CODIGO MORTO E DUPLICACAO (src/components, src/h
- **Evidência (código de 01/12):**
  - `src/hooks/useFavorites.ts:5` — `const STORAGE_KEY = "product-favorites";  // hook morto: so importado por testes`
  - `src/hooks/useComparison.ts:5` — `const STORAGE_KEY = "product-comparison";  // hook morto: so importado por tests/hooks/useComparison.test.tsx`
  - `src/stores/useFavoritesStore.ts:5` — `const STORAGE_KEY = "product-favorites";  // implementacao viva`
- **Causa raiz:** A migracao de hook com useState para store Zustand nao removeu a versao antiga. src/hooks/useFavorites.ts e src/hooks/useComparison.ts continuam no repo, usam exatamente as mesmas chaves de localStorage das stores vivas ('product-favorites' e 'product-comparison') e divergem no formato: o FavoriteItem da store (src/stores/useFavoritesStore.ts) tem o campo variant com cor/tamanho/variant_id, e o do hook antigo nao, al
- **Impacto no negócio:** Hoje nao quebra nada, porque a versao antiga nao roda. O risco e de regressao: qualquer tela nova que importe useFavorites por engano (o nome e o obvio para quem procura favoritos) passa a ler a mesma chave ignorando a variante escolhida — o usuario favorita 'caneca azul' e ve 'caneca' sem cor, ou perde a lista inteira
- **Verificação adversarial:** A duplicacao continua intacta no HEAD: `git log --oneline 54e7819..HEAD` nao retorna nenhum commit para src/hooks/useFavorites.ts, src/hooks/useComparison.ts, src/stores/useFavoritesStore.ts nem src/stores/useComparisonStore.ts. Conferi as chaves: src/hooks/useFavorites.ts:5 e src/stores/useFavoritesStore.ts:5 usam ambos "product-favorites"; src/hooks/useComparison.ts:5 e src/stores/useComparisonStore.ts:3 usam ambos "product-comparison". Os form
- **Etapas previstas no plano:** 1

#### F-027 — 18 barris index.ts que ninguem consome e pares de componentes homonimos duplicados, com o lado morto mantendo copia divergente

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** EXECUTADO
- **Camada:** INTERFACE / CODIGO MORTO E DUPLICACAO (src/components, src/h
- **Evidência (código de 01/12):**
  - `src/components/products/index.ts:1` — `barril sem nenhum consumidor (`@/components/products` nao e importado em src/, tests/ ou e2e/)`
  - `src/components/layout/index.ts:1` — `export { ProtectedRoute } ... — barril sem consumidor; rotas importam os arquivos diretamente`
  - `src/components/loading/index.ts:22` — `LoadingOverlay, ... } from "./LoadingOverlay"; — barril sem consumidor`
- **Causa raiz:** Dois sintomas da mesma falta de limpeza pos-refatoracao. (a) 18 arquivos index.ts de barril foram criados e nenhum import os alcanca — src/components/products/index.ts, layout, dashboard, filters, effects, loading, mobile, onboarding, personalization, pricing, product-registration, products/customization, ramo-atividade, categories, audit, admin/products/kit-components, hooks/gravacao, hooks/simulator; os consumidore
- **Impacto no negócio:** Nenhum efeito direto para o usuario hoje, fora a diferenca de acessibilidade entre os dois overlays de carregamento (um anuncia o estado para leitor de tela, o outro nao). O custo e de manutencao e de risco: o proximo agente corrige a copia errada e a correcao nao chega ao ar — ja aconteceu, e a raiz dos achados de pag
- **Verificação adversarial:** Contei os consumidores de cada index.ts do repo com grep por import do diretorio (alias `@/...` e relativo `./nome`/`../nome`): 18 barris tem ZERO consumidores — src/components/products/index.ts, layout, loading, ui, ai, audit, categories, effects, filters, mobile, onboarding, pricing, ramo-atividade, products/customization, admin/products/kit-components, admin/suppliers-manager, src/hooks/gravacao/index.ts e src/integrations/lovable/index.ts. (O
- **Etapas previstas no plano:** 2

#### F-012 — Ativar/desativar template de kit não dá retorno nenhum e falha em silêncio

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** INTERFACE / FORMULARIOS, ACOES E ESTADOS
- **Evidência (código de 01/12):**
  - `src/hooks/useAdminKitTemplates.ts:69` — `const toggleActiveMutation = useMutation({ ... onSuccess: () => { invalidate x2 }, });  // sem onError, sem toast.success`
  - `src/hooks/useAdminKitTemplates.ts:90` — `toggleActive: toggleActiveMutation.mutateAsync,  // sem isToggling exposto`
  - `src/pages/admin/KitTemplatesAdminPage.tsx:159` — `onClick={() => toggleActive({ id: t.id, is_active: !t.is_active })}`
- **Causa raiz:** toggleActiveMutation não declara onError, ao contrário das outras duas mutations do mesmo hook (upsert na linha 53 e delete na linha 66, ambas com toast.error). Também não há toast de sucesso nem estado de pendência no botão. Se a atualização for recusada (RLS, linha removida), a promessa rejeita, nada é exibido e o card não muda — mas a página também não indica falha. toggleActive é exposto como mutateAsync (linha 9
- **Impacto no negócio:** O admin clica no ícone de olho para tirar um kit do ar, não vê confirmação nem erro, e pode acreditar que desativou um template que continua visível para todos os vendedores.
- **Verificação adversarial:** Confirmado no HEAD. src/hooks/useAdminKitTemplates.ts:69-81: toggleActiveMutation tem onSuccess com os dois invalidateQueries e NAO tem onError nem toast.success, ao contrario de upsertMutation (linha 53: onError com toast.error, linha 51: toast.success) e deleteMutation (linha 66: onError, linha 64: toast.success). Linha 90 expoe toggleActive: toggleActiveMutation.mutateAsync (sem isPending equivalente aos outros dois, que expoem isUpserting/isR
- **Etapas previstas no plano:** 1

---

## CR-13 — Consulta sem limite, sem índice e em laço

**Causa raiz comum:** Tabelas inteiras baixadas para o navegador, `.in()` sem fatiar, uma ida ao servidor por item e índices duplicados ou ausentes na coluna de filtro.

**Ocorrências confirmadas:** 14 · **pior severidade:** Media · **IDs:** F-086, F-087, F-089, F-120, F-121, F-122, F-124, F-125, F-126, F-127, F-128, F-130, F-129, F-131

#### F-086 — Painel do Gestor de Compras varre sicoob_orders sem índice: não há índice em created_at nem composto com cooperative_id/pa_id, e sicoob_approval_requests não tem índice em order_id nem status

- **Severidade:** Media · **Confiança:** confirmado · **Status:** EXECUTADO
- **Camada:** BANCO / INTEGRIDADE, INDICES E SCHEMA
- **Evidência (código de 01/12):**
  - `src/services/sicoob/managerStatsService.ts:122` — `let request = supabase.from('sicoob_orders').select('id, status, total_amount, created_at', { count: 'exact' }).eq('cooperative_id', cooperativeId);`
  - `src/services/sicoob/managerStatsService.ts:132` — `: request.gte('created_at', monthStart);`
  - `src/services/sicoob/managerStatsService.ts:134` — `.order('created_at', { ascending: false })     .range(0, 999);`
- **Causa raiz:** Os índices de sicoob_orders foram criados em maio/2026 cobrindo só as colunas de escopo isoladas. As telas que vieram depois filtram por escopo e ordenam/recortam por created_at, combinação que nenhum índice atende — o planner lê o escopo inteiro e ordena em memória. Em sicoob_approval_requests, a migration 20260916130000 adicionou índice para as FKs approver_id e requester_id mas esqueceu order_id, justamente a FK u
- **Impacto no negócio:** O painel do Gestor de Compras e a tela de relatórios ficam mais lentos à medida que a cooperativa acumula pedidos, e a contagem de 'aprovações pendentes' é a consulta mais cara da home — é o tipo de lentidão que só aparece em produção, depois de alguns meses de uso.
- **Verificação adversarial:** Confere no HEAD. Levantei todos os CREATE INDEX de sicoob_orders nas migrations: cooperative_id, pa_id, created_by, status (20260502151453:2-5), id (:15) e approved_by (20260916130000:54). Não existe índice em `created_at` nem composto com cooperative_id/pa_id — nenhum. Em sicoob_approval_requests existem apenas approver_id e requester_id (20260916130000:49-50) e delegation/delegator (20261007230000:21,23): continua sem índice em `order_id` e em 
- **Etapas previstas no plano:** 1

#### F-087 — Dez índices têm o mesmo nome com definições diferentes e IF NOT EXISTS: o índice composto que a migration mais nova pretende criar nunca existe

- **Severidade:** Media · **Confiança:** confirmado · **Status:** EXECUTADO
- **Camada:** BANCO / INTEGRIDADE, INDICES E SCHEMA
- **Evidência (código de 01/12):**
  - `supabase/migrations/20260402110456_74d0c902-ccc6-40f6-bb75-9f67f787e913.sql:9` — `CREATE INDEX IF NOT EXISTS idx_quotes_version ON public.quotes(parent_quote_id, version);`
  - `supabase/migrations/20251228100001_quote_versioning.sql:9` — `CREATE INDEX IF NOT EXISTS idx_quotes_version ON quotes(version);`
  - `supabase/migrations/20260412232015_a2d0b391-3c88-4cb8-8c47-0f49cb59524f.sql:29` — `CREATE INDEX IF NOT EXISTS idx_collection_items_collection ON public.collection_items (collection_id, sort_order);`
- **Causa raiz:** O IF NOT EXISTS do CREATE INDEX só olha o nome, não a definição. Quando uma migration posterior reusa um nome já existente para indexar outras colunas (ou até outra tabela, como idx_notifications_user_read, criado em workspace_notifications e depois 'recriado' em notifications), o comando vira um no-op silencioso: o índice antigo permanece e o novo nunca nasce. Nenhum dos dez pares foi dropado — a varredura de DROP I
- **Impacto no negócio:** Consultas que o time acredita estarem otimizadas continuam lentas, e o próximo agente que ler a migration mais recente vai concluir, errado, que o índice composto existe.
- **Verificação adversarial:** Confere, e confirmei par por par no HEAD (os arquivos de migration são imutáveis; nada mudou). `idx_quotes_version`: 20251228100001_quote_versioning.sql:9 cria `quotes(version)` e, cinco meses depois, 20260402110456:9 pede `quotes(parent_quote_id, version)` com IF NOT EXISTS — como a migration anterior roda primeiro, o composto é no-op e nunca existe. `idx_collection_items_collection`: 20251227100009_sql_optimizations.sql:77 cria `collection_item
- **Etapas previstas no plano:** 1

#### F-089 — Vinte e seis pares de índices idênticos convivem nas mesmas tabelas; notifications carrega cinco índices sobrepostos em user_id

- **Severidade:** Media · **Confiança:** confirmado · **Status:** EXECUTADO
- **Camada:** BANCO / INTEGRIDADE, INDICES E SCHEMA
- **Evidência (código de 01/12):**
  - `supabase/migrations/20251220140213_3ea8f71f-d506-46a7-8f3b-ef6b5607a592.sql:41` — `CREATE INDEX idx_notifications_user_id ON public.notifications(user_id);`
  - `supabase/migrations/20251220140213_3ea8f71f-d506-46a7-8f3b-ef6b5607a592.sql:42` — `CREATE INDEX idx_notifications_created_at ON public.notifications(created_at DESC);`
  - `supabase/migrations/20251227100009_sql_optimizations.sql:95` — `CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(created_at DESC);`
- **Causa raiz:** Quatro ondas de 'otimização' (20251220, 20251227, 20260412, 20260413) recriaram os mesmos índices com nomes diferentes, sem nunca dropar os anteriores. A migration 20261007230000, que foi feita exatamente para isso, dropou apenas 19 nomes e não cobriu esses pares. Resultado: 26 pares tabela+colunas idênticos e mais 29 índices que são prefixo estrito de outro índice da mesma tabela.
- **Impacto no negócio:** Cada notificação, orçamento ou item gravado paga a atualização de índices duplicados, e o banco ocupa espaço à toa — custo de escrita e de armazenamento sem nenhum ganho de leitura.
- **Verificação adversarial:** Conferido hoje nos arquivos: os indices sobrepostos continuam criados e nenhum foi dropado. Pares exatos que eu mesmo li: notifications(created_at DESC) existe duas vezes — idx_notifications_created_at (20251220140213_...:42) e idx_notifications_created (20251227100009_sql_optimizations.sql:95); quote_items(quote_id) existe duas vezes — idx_quote_items_quote_id (20251214194907_...:219, recriado com IF NOT EXISTS em 20260412232015:13, 202604130057
- **Etapas previstas no plano:** 1

#### F-120 — Filtro dos 4 widgets do dashboard roda apenas sobre as páginas já baixadas: o vendedor vê resultado incompleto

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** PERFORMANCE E CARGA
- **Evidência (código de 01/12):**
  - `src/components/dashboard/MyPendingOrdersWidget.tsx:73` — `const all = useMemo(() => data?.pages.flat() ?? [], [data]);`
  - `src/components/dashboard/MyRecentQuotesWidget.tsx:74` — `const all = useMemo(() => data?.pages.flat() ?? [], [data]);`
  - `src/components/dashboard/MyDiscountRequestsWidget.tsx:71` — `const all = useMemo(() => data?.pages.flat() ?? [], [data]);`
- **Causa raiz:** A paginação é keyset server-side correta (PAGE_SIZE=20 em MyPendingOrdersWidget.tsx:25, 100 em MyClientsWidget.tsx:27), mas o filtro de status, de período e a busca textual são aplicados depois, em memória, só sobre `data.pages.flat()`. O servidor nunca recebe o filtro: a query é fixa em `.in("status", [...])` + `.order("updated_at")` + `.limit(PAGE_SIZE)` (MyPendingOrdersWidget.tsx:57-63). Quem tem 300 pedidos e fil
- **Impacto no negócio:** O vendedor filtra "pedidos enviados" no painel, a tela diz "Nenhum pedido encontrado com os filtros atuais" e ele conclui que não tem nenhum — quando tem. Decisão de follow-up tomada sobre dado errado.
- **Verificação adversarial:** Li os 4 widgets no HEAD; nenhum recebeu commit desde 54e7819 (git log 54e7819..HEAD vazio nos 4 arquivos). MyPendingOrdersWidget.tsx:56-63 fixa a query em .eq(seller_id).in(status,[...]).order(updated_at).limit(20) e o filtro de status/periodo/busca roda em memoria sobre data.pages.flat() (linhas 73-82). Mesmo padrao em MyRecentQuotesWidget.tsx:74-82, MyDiscountRequestsWidget.tsx:71-84 e MyClientsWidget.tsx:151-161 (PAGE_SIZE=100). Procurei prote
- **Etapas previstas no plano:** 2

#### F-121 — Ranking de "mais vendidos" baixa a tabela quote_items inteira, sem filtro e sem limite, em duas rotas de entrada do catálogo

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO · **precisa de aprovação humana**
- **Camada:** PERFORMANCE E CARGA
- **Evidência (código de 01/12):**
  - `src/hooks/usePromoSalesRanking.ts:13` — `.from('quote_items').select('product_id, quantity') sem limit/range/filtro`
  - `src/hooks/useCatalogState.ts:152` — `const { data: promoSalesMap } = usePromoSalesRanking();`
  - `src/pages/filters/useFiltersPageState.ts:106` — `const { data: promoSalesMap } = usePromoSalesRanking();`
- **Causa raiz:** Agregação (SUM/COUNT por produto) feita no cliente a partir da tabela de itens crua. Em usePromoSalesRanking não há `.gte(created_at)`, `.limit()` nem `.range()`: a query é a tabela completa de itens de orçamento, e ela é disparada no carregamento do catálogo (useCatalogState.ts:152) e da página de filtros (useFiltersPageState.ts:106). O resultado só serve para um Map<product_id, soma> — zero necessidade de trazer li
- **Impacto no negócio:** A tela principal do catálogo fica presa esperando um download que cresce para sempre junto com o histórico de orçamentos; e, se o PostgREST do projeto tiver teto de linhas configurado, o ranking passa a ser calculado sobre um pedaço arbitrário do histórico, exibindo "mais vendidos" errado sem nenhum aviso.
- **Verificação adversarial:** Li src/hooks/usePromoSalesRanking.ts inteiro no HEAD (arquivo sem commits desde 54e7819): linhas 13-16 sao .from('quote_items').select('product_id, quantity') sem .gte, sem .limit e sem .range - tabela crua inteira, so para montar um Map<product_id, soma> (linhas 20-27). O useQuery nao tem 'enabled', entao dispara no mount do catalogo (useCatalogState.ts:152) e da pagina de filtros (useFiltersPageState.ts:106), mesmo quando sortBy nem e 'best-sel
- **Etapas previstas no plano:** 3

#### F-122 — product_sku e created_at não têm índice em order_items/quote_items, as colunas por onde todo o histórico é filtrado

- **Severidade:** Media · **Confiança:** hipotese · **Status:** RASTREADO · **precisa de aprovação humana**
- **Camada:** PERFORMANCE E CARGA
- **Evidência (código de 01/12):**
  - `src/hooks/useProductInsights.ts:160` — `.from('product_views').select('*', { count: 'exact', head: true }).eq('product_sku', productSku)`
  - `src/hooks/useProductInsights.ts:165` — `.from('quote_items').select('quantity, quote_id', { count: 'exact' }).eq('product_sku', productSku)`
  - `src/hooks/useProductInsights.ts:170` — `.from('order_items').select('quantity, order_id', { count: 'exact' }).eq('product_sku', productSku)`
- **Causa raiz:** Varri todas as migrations: os únicos índices criados em order_items são `idx_order_items_order_id` e `idx_order_items_organization_id`; em quote_items são `idx_quote_items_quote_id` e `idx_quote_items_product`. Não existe índice em `product_sku` em nenhuma das três tabelas de histórico (order_items, quote_items, product_views) nem em `created_at` nas duas tabelas de itens — e product_views, que é indexada, é indexada
- **Impacto no negócio:** Cada abertura de página de produto custa três varreduras completas do histórico de pedidos, orçamentos e visualizações; e os painéis de inteligência comercial varrem as mesmas tabelas por data. Conforme o histórico cresce, a página de produto e a BI ficam lentas para todo mundo ao mesmo tempo, porque o custo cai no mes
- **Verificação adversarial:** Varri as migrations eu mesmo: grep -rniE 'index.*product_sku|product_sku.*index' em supabase/migrations/*.sql retorna ZERO linhas. Os unicos indices nessas tabelas sao idx_quote_items_quote_id / idx_quote_items_quote / idx_quote_items_product (20251214194907...:219, 20251227100009_sql_optimizations.sql:40-41), idx_order_items_order_id (20260413005750...:12), idx_order_items_organization_id (20260404160306...:12) e, em product_views, idx_product_v
- **Etapas previstas no plano:** 2

#### F-124 — Listas de IDs vindas de consulta sem limite são jogadas direto em .in(), sem fatiar

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** PERFORMANCE E CARGA
- **Evidência (código de 01/12):**
  - `src/hooks/useProductRecommendations.ts:53` — `const orderIds = ordersWithProduct.map(o => o.order_id); ... .in('order_id', orderIds)`
  - `src/hooks/useClientTopProducts.ts:27` — `const orderIds = orders.map(o => o.id); ... .in('order_id', orderIds)`
  - `src/hooks/useProductInsights.ts:111` — `const orderIds = orderItems.map((item) => item.order_id)... .in('id', orderIds)`
- **Causa raiz:** Em cada caso a consulta anterior não tem `.limit()`, então o array de UUIDs cresce sem teto; `.in()` do supabase-js vira querystring de um GET, e cada UUID custa ~40 bytes depois do encode. Com alguns milhares de pedidos do mesmo SKU (ou do mesmo cliente) a URL passa de 100 kB e o gateway rejeita antes do Postgres — e, mesmo quando passa, a lista gigante degrada o plano. O repositório já resolveu exatamente isso em o
- **Impacto no negócio:** Nos produtos e clientes de maior giro — justamente os que mais importam — o bloco de "comprados juntos" e o "top produtos do cliente" param de carregar, com erro de rede em vez de dado. Quanto mais o produto vende, maior a chance de a tela dele quebrar.
- **Verificação adversarial:** Os tres trechos estao no HEAD, sem commit desde 54e7819. useProductRecommendations.ts:46-50: .from('order_items').select('order_id').eq('product_sku', sku) sem .limit, e o array vai inteiro para .in('order_id', orderIds) na linha 56-59. useClientTopProducts.ts:19-31: .from('orders').select('id').eq('client_id', clientId) sem .limit, e o resultado vai para .in('order_id', orderIds). useProductInsights.ts:111-113: orderIds vem de order_items sem te
- **Etapas previstas no plano:** 2

#### F-125 — Simulador abre disparando até 100 invocações simultâneas da edge external-db-bridge, uma por técnica

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** PERFORMANCE E CARGA
- **Evidência (código de 01/12):**
  - `src/hooks/useTechniquePricingOptions.ts:203` — `await Promise.all(techniqueCodes.map(async (code) => { ... supabase.functions.invoke('external-db-bridge', ...) }))`
  - `src/hooks/useSimulation.ts:166` — `invokeExternalDb<ExternalTechnique>({ table: 'personalization_techniques', ..., limit: 100 })`
  - `src/hooks/useSimulation.ts:172` — `const { isLoading: pricingLoading, getPricingInfo } = useMultipleTechniquePricing(techniqueCodes);`
- **Causa raiz:** `techniqueCodes` vem da lista de técnicas ativas, carregada com `limit: 100` (useSimulation.ts:166). `useMultipleTechniquePricing` faz um `Promise.all` com um `supabase.functions.invoke` por código, sem fila nem teto de concorrência — é um N+1 clássico, só paralelizado. Hoje são N edge invocations por abertura do simulador; a cada técnica nova cadastrada, uma requisição a mais. O repositório já tem a ferramenta certa
- **Impacto no negócio:** O simulador de preços demora a ficar utilizável e, em horário de pico, as invocações concorrentes competem com as demais chamadas da edge — pode degradar o simulador e outras telas ao mesmo tempo. Também multiplica o custo de execução de função por abertura de tela.
- **Verificação adversarial:** Li useMultipleTechniquePricing no HEAD (src/hooks/useTechniquePricingOptions.ts:189-226, arquivo sem commits desde 54e7819): o useEffect faz await Promise.all(techniqueCodes.map(...)) com um supabase.functions.invoke('external-db-bridge') por codigo (linhas 203-211), sem fila, sem teto de concorrencia e sem cache de react-query - e um useState local, logo cada montagem do simulador refaz tudo. A entrada e a lista de tecnicas ativas carregada com 
- **Etapas previstas no plano:** 1

#### F-126 — import * as Lucide em 8 arquivos desliga o tree-shaking e cria um chunk de 765,60 kB de ícones nas rotas de kit

- **Severidade:** Media · **Confiança:** confirmado · **Status:** EXECUTADO
- **Camada:** PERFORMANCE E CARGA
- **Evidência (código de 01/12):**
  - `src/components/kit-builder/KitBuilderHeader.tsx:10` — `import * as Lucide from 'lucide-react';`
  - `src/components/kit-builder/KitIdentityPicker.tsx:29` — `const ICONS = Lucide as unknown as Record<string, ComponentType<{ className?: string }>>;`
  - `src/components/kit-library/KitCard.tsx:72` — `(Lucide as unknown as Record<string, ComponentType<{ className?: string }>>)[data.icon] ||     Lucide.Package;`
- **Causa raiz:** O nome do ícone vem do banco (`data.icon`, `current.icon`), então o código resolve o componente por lookup dinâmico no namespace inteiro do pacote. Para isso funcionar, o Rollup precisa manter todos os ícones, e o particionamento natural (vite.config.ts:60-84 deliberadamente não força manualChunks para ícones) materializa isso num chunk único. O build que rodei confirma: `dist/assets/lucide-react-CT6Vlqso.js 765.60 k
- **Impacto no negócio:** Quem passa o mouse pelo menu, ou abre o montador de kits, baixa 148 kB comprimidos (765 kB descomprimidos) só de ícones — em 4G isso é vários segundos de tela parada, e o custo volta a cada deploy porque o hash do arquivo muda.
- **Verificação adversarial:** Os 8 `import * as Lucide` continuam no HEAD (grep): src/components/kit-builder/KitBuilderHeader.tsx:10, IdentitySuggestionButton.tsx:6, KitIdentityPicker.tsx:5, SimilarKitsWidget.tsx:6, src/components/kit-library/KitTemplatePreviewDialog.tsx:5, RelatedTemplates.tsx:5, KitCard.tsx:5 e src/pages/admin/KitTemplatesAdminPage.tsx:5. O lookup dinamico que impede o tree-shaking esta vivo: KitIdentityPicker.tsx:29 (`const ICONS = Lucide as unknown as Rec
- **Etapas previstas no plano:** 1

#### F-127 — favorites-watcher e collections-watcher varrem a tabela inteira e montam .in() com todos os product_id de uma vez

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** PERFORMANCE E CARGA
- **Evidência (código de 01/12):**
  - `supabase/functions/favorites-watcher/index.ts:50` — `const { data: favs, error: favErr } = await service       .from("favorite_items")       .select("id, user_id, list_id, product_id, price_at_save")    `
  - `supabase/functions/favorites-watcher/index.ts:64` — `const productIds = [...new Set(items.map((i) => i.product_id))];     const { data: products } = await service       .from("products")       .select("i`
  - `supabase/functions/collections-watcher/index.ts:49` — `const { data: items, error: itemErr } = await service       .from("collection_items")       .select("id, collection_id, product_id, price_at_save")   `
- **Causa raiz:** As duas funções foram escritas como um varredor de passo único: leem todos os favoritos/itens de coleção com snapshot de preço (sem `.limit()`, sem `.range()`, sem cursor), carregam tudo na memória da edge e depois pedem os preços atuais num único `.in()` com o conjunto completo de product_id. São tabelas que crescem com o uso normal (cada vendedor favoritando produtos). Nenhuma das duas tem retomada: se a execução e
- **Impacto no negócio:** O aviso de "preço caiu no produto que você favoritou" para de ser enviado silenciosamente quando a base de favoritos cresce: a função falha ou devolve um pedaço, e ninguém percebe porque o retorno continua `ok: true`. O vendedor perde a oportunidade comercial que a funcionalidade existe para criar.
- **Verificação adversarial:** Li os dois arquivos no HEAD e nenhum mudou desde 54e7819 (git log --oneline 54e7819..HEAD nos dois diretorios volta vazio). favorites-watcher/index.ts:50-53 le `favorite_items` com `.not("price_at_save","is",null)` e nada mais — sem `.limit()`, sem `.range()`, sem cursor — e :64-68 monta `.in("id", productIds)` com o Set completo. collections-watcher/index.ts:49-52 faz o mesmo em `collection_items`, e ainda abre um segundo `.in()` em :63-67 (`col
- **Etapas previstas no plano:** 2

#### F-128 — Prefetch de variantes no hover do card baixa a imagem em tamanho cheio, e a URL baixada não é a que o card usa

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** PERFORMANCE E CARGA
- **Evidência (código de 01/12):**
  - `src/components/products/ProductCardImage.tsx:44` — `const image = new Image();       image.src = variant.image;`
  - `src/utils/image-utils.ts:66` — `export function getCdnUrl(urlCdn: string, variant: CdnVariant = 'public'): string {`
  - `src/utils/color-variant-carousel.ts:44` — `image: color.images?.[0] || color.image,`
- **Causa raiz:** O prefetch usa `variant.image` cru, que é o `url_cdn` do banco terminando em `/public` — 1366x768 segundo a tabela de variantes documentada em src/utils/image-utils.ts:58-65. Mas o card renderiza via `OptimizedImage ... variant="card"` (ProductCardImage.tsx:91), que chama `getCdnUrl(url, 'card')` e pede a URL `/card` (400x400). São URLs diferentes, logo o prefetch não aquece o cache do que vai aparecer: ele baixa a v
- **Impacto no negócio:** Passear o mouse pelo catálogo consome dezenas de MB de dados móveis sem deixar a troca de cor mais rápida em nada — é banda gasta por nada, e em celular compete com o carregamento dos próprios cards.
- **Verificação adversarial:** src/components/products/ProductCardImage.tsx nao mudou desde 54e7819 (git log vazio). O prefetch esta em `useVariantPrefetch`, linhas 40-48: `const image = new Image(); image.src = variant.image;` (linha 44-45), usando a URL crua. `variant.image` vem de src/utils/color-variant-carousel.ts:44 (`image: color.images?.[0] || color.image`), isto e o `url_cdn` do banco, que termina em `/public` = 1366x768 pela tabela em src/utils/image-utils.ts:58-65. 
- **Etapas previstas no plano:** 1

#### F-130 — process-batch-export monta o arquivo de exportação com select('*') sem limite dentro da edge function

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** PERFORMANCE E CARGA
- **Evidência (código de 01/12):**
  - `supabase/functions/process-batch-export/index.ts:79` — `const query = client.from('quotes').select('*').eq('seller_id', job.user_id).order('created_at', { ascending: false })   if (typeof filters.status ===`
  - `supabase/functions/process-batch-export/index.ts:62` — `function buildFile(rows: Record<string, unknown>[], exportType: ExportType) {   if (exportType === 'csv') return { content: csvBytes(rows), extension:`
- **Causa raiz:** A exportação de orçamentos lê todas as linhas do vendedor com `select('*')` — todas as colunas, incluindo as grandes — sem `.limit()` nem paginação, e em seguida `buildFile` serializa o array completo em memória (XLSX.write monta a planilha inteira em um ArrayBuffer). Note o contraste no mesmo arquivo: a exportação de pedidos usa um RPC dedicado (`sicoob_export_orders_for_actor`, linha 76), que é o caminho certo; só 
- **Impacto no negócio:** O vendedor baixa a planilha de orçamentos, ela chega marcada como concluída, e faltam linhas — ou a exportação falha por memória e ele não entende por quê. Relatório comercial incompleto tratado como completo é pior do que relatório que não sai.
- **Verificação adversarial:** Li supabase/functions/process-batch-export/index.ts no HEAD. O `select('*')` sem teto esta na linha 79, dentro de `exportRows`: `client.from('quotes').select('*').eq('seller_id', job.user_id).order('created_at', {...})`, e o `await query` em :81 sem `.limit()` nem `.range()`. O array completo cai em `buildFile` (:62-70), que no caminho excel faz `XLSX.utils.json_to_sheet(rows)` + `XLSX.write(..., { type: 'array' })` — planilha inteira num ArrayBu
- **Etapas previstas no plano:** 2

#### F-129 — Aprovação em lote de pedidos Sicoob faz 3 idas ao servidor por pedido, todas disparadas de uma vez

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** RASTREADO · **precisa de aprovação humana**
- **Camada:** PERFORMANCE E CARGA
- **Evidência (código de 01/12):**
  - `src/services/sicoob/orderService.ts:261` — `async approveOrdersBulk(orderIds: string[]): Promise<{ successes: string[], failures: { id: string, reason: string }[] }> {     const results = await `
  - `src/services/sicoob/orderService.ts:241` — `const { data: { user } } = await supabase.auth.getUser();     if (!user) throw new Error(UNAUTHENTICATED_USER_ERROR);`
  - `src/pages/sicoob/orders/OrdersPage.tsx:208` — `const result = await sicoobOrderService.approveOrdersBulk(selectedOrderIds);`
- **Causa raiz:** `approveOrdersBulk` é um N+1 só paralelizado: para cada id faz um `select status`, depois chama `updateOrderStatus`, que por sua vez faz `supabase.auth.getUser()` (orderService.ts:242) e um RPC de transição — três round-trips por pedido, e o `getUser()` é repetido identicamente N vezes. O `Promise.allSettled` não tem limite de concorrência, então selecionar 50 pedidos abre 50 rajadas simultâneas. Como cada pedido é u
- **Impacto no negócio:** O gestor aprova um lote, a tela trava e no fim informa que parte falhou — ele precisa descobrir quais pedidos ficaram para trás e repetir, sem saber se a falha foi do pedido ou do aperto no servidor. Dinheiro aprovado pela metade é retrabalho e risco de pedido esquecido.
- **Verificação adversarial:** O codigo alegado existe igual no HEAD: `approveOrdersBulk` em src/services/sicoob/orderService.ts:261-289, com `select('status')` por id em :264-268 e `await this.updateOrderStatus(...)` em :271; `updateOrderStatus` faz `supabase.auth.getUser()` em :241 e a transicao em :244 (`executeApprovalStatusTransition`, corpo em :129-144, 1 chamada) ou o RPC em :251-256. Confirmo os 3 round-trips por pedido e o `getUser()` repetido identicamente N vezes, s
- **Etapas previstas no plano:** 3

#### F-131 — Reordenar itens por arrastar grava um UPDATE por item, em série, com await dentro do laço

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** PERFORMANCE E CARGA
- **Evidência (código de 01/12):**
  - `src/components/admin/personalization-manager/usePersonalizationManager.ts:264` — `for (let i = 0; i < reordered.length; i++) {       const item = reordered[i];       if (item && item.sort_order !== i) {         await supabase.from("`
  - `src/pages/RolePermissionsPage.tsx:124` — `for (const item of toRemove) {         await supabase           .from('role_permissions')           .delete()           .eq('role', item.role)        `
  - `src/hooks/useCollections.ts:511` — `orderedProductIds.forEach((pid, idx) => {         supabase           .from("collection_items")           .update({ sort_order: idx })           .eq("c`
- **Causa raiz:** Escrita item a item em laço com `await`, uma requisição HTTP por linha e em série (os dois primeiros casos), quando o conjunto todo poderia ir num `upsert` único. Nenhum dos quatro erros é tratado: nos dois primeiros o `toast.success("Ordem atualizada!")` é exibido sem checar o retorno de nenhum update; em useCollections.ts:511 os updates são `void`/`.then()` sem await, então a invalidação da query pode acontecer ant
- **Impacto no negócio:** Arrastar um componente numa lista de 15 itens gera 15 gravações sequenciais: o admin vê "Ordem atualizada!" e, se uma falhar no meio, a ordem fica embaralhada no banco sem nenhum aviso — e ao recarregar a tela a ordem que ele montou simplesmente não está lá.
- **Verificação adversarial:** Os quatro trechos existem no HEAD (nenhum dos 4 arquivos mudou desde 54e7819 — git log vazio), mas corrijo dois pontos do auditor. (a) src/components/admin/ProductPersonalizationManager.tsx:110-118 tem o laco serial e o `toast.success("Ordem atualizada!")` sem checar retorno, porem esse arquivo e CODIGO MORTO: `grep -rn "admin/ProductPersonalizationManager" src/ e2e/ tests/` nao retorna nada; o componente vivo e src/components/admin/personalizati
- **Etapas previstas no plano:** 2

---

## CR-14 — Erro técnico vazando para a tela e estado de carregamento ausente

**Causa raiz comum:** Mensagem crua do Postgres em inglês, tela branca quando a consulta falha, saldo zero indistinguível de erro, formulário sem validação e ação que falha em silêncio.

**Ocorrências confirmadas:** 18 · **pior severidade:** Alta · **IDs:** F-010, F-006, F-009, F-011, F-135, F-137, F-067, F-068, F-065, F-030, F-033, F-005, F-132, F-014, F-015, F-017, F-138, F-013

#### F-010 — Fila de aprovações rejeita com prompt() nativo sem validar o motivo, e engole a mensagem de erro do banco

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** INTERFACE / FORMULARIOS, ACOES E ESTADOS
- **Evidência (código de 01/12):**
  - `src/pages/sicoob/GestorApprovalsPage.tsx:73` — `const reason = prompt(`Por favor, informe o motivo da rejeição.${origin}`);`
  - `src/pages/sicoob/GestorApprovalsPage.tsx:74` — `if (reason) { rejectMutation.mutate({ id, orderId, reason }); } // aceita espacos e motivo curto`
  - `src/pages/sicoob/GestorApprovalsPage.tsx:58` — `onError: (error) => { console.error("Error rejecting:", error); toast.error("Erro ao rejeitar pedido."); }`
- **Causa raiz:** O banco exige motivo com pelo menos 10 caracteres (reject_sicoob_order) e a tela do pedido replica essa regra antes de enviar. A fila do gestor usa prompt() e aceita qualquer string não vazia, inclusive espaços. Quando o motivo é curto, o RPC lança a exceção mas o onError descarta error.message e mostra só "Erro ao rejeitar pedido.". A página também não trata isError da listagem: em falha, approvals fica undefined, a
- **Impacto no negócio:** O gestor digita um motivo curto, recebe "Erro ao rejeitar pedido." sem saber o porquê e tenta de novo às cegas; o pedido fica parado na fila. Em falha de carregamento, a fila parece vazia.
- **Verificação adversarial:** Confere integralmente no HEAD. src/pages/sicoob/GestorApprovalsPage.tsx:71-76: `const reason = prompt(...); if (reason) { rejectMutation.mutate({ id, orderId, reason }); }` — sem trim e sem minimo, entao "   " ou "nao" passam. O banco recusa: supabase/migrations/20260927203000_sicoob_approval_delegations.sql:465-466 em reject_sicoob_order faz `IF length(btrim(COALESCE(p_reason,''))) < 10 THEN RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Inform
- **Etapas previstas no plano:** 1

#### F-006 — Carteira do PA mostra "Saldo Disponível R$ 0,00" sem distinguir carregando, erro e verba não alocada

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** INTERFACE / FORMULARIOS, ACOES E ESTADOS
- **Evidência (código de 01/12):**
  - `src/pages/sicoob/PAWalletPage.tsx:314` — `const { data: budget } = useQuery({ ... enabled: Boolean(paId) }); // isLoading/isError descartados`
  - `src/pages/sicoob/PAWalletPage.tsx:325` — `const { data: requests } = useQuery({ ... }); // idem`
  - `src/pages/sicoob/PAWalletPage.tsx:334` — `const amounts = readPaBudgetAmounts(budget);`
- **Causa raiz:** As duas useQuery da página desestruturam só data; isLoading, isError e error são descartados. getBudgetByPa usa maybeSingle e devolve null quando não há verba para a competência corrente, e os ternários das linhas 348-351 convertem null em 0. Se o perfil não tiver pa_id, as queries ficam disabled e budget permanece undefined — mesmo resultado. Os três cenários (carregando, falha de consulta, verba do mês não alocada)
- **Impacto no negócio:** O gestor do PA abre a carteira, lê "Saldo Disponível R$ 0,00" e conclui que a verba acabou, quando na verdade ela só não foi alocada para o mês (ou a consulta falhou). Decisão de compra tomada em cima de número falso.
- **Verificação adversarial:** Confere no HEAD. Em src/pages/sicoob/PAWalletPage.tsx:314 e :325 as duas useQuery continuam desestruturando so `data` — nao ha isLoading, isError nem error. A linha :334 chama readPaBudgetAmounts(budget) e, em src/lib/sicoob/paBudgetState.ts:41-57, toAmount(value) faz `Number(value ?? 0)`, logo budget undefined (carregando / sem pa_id) ou null (sem verba na competencia, maybeSingle em src/services/sicoob/budgetService.ts:41-50) produz planejada=0
- **Etapas previstas no plano:** 1

#### F-009 — Detalhe do pedido renderiza tela em branco quando o pedido não existe ou a consulta falha

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** INTERFACE / FORMULARIOS, ACOES E ESTADOS
- **Evidência (código de 01/12):**
  - `src/pages/sicoob/orders/OrderDetailPage.tsx:343` — `if (!controller.order) return null;`
  - `src/pages/sicoob/orders/OrderDetailPage.tsx:342` — `if (controller.resources.orderQuery.isLoading) return <div className="flex items-center justify-center h-64"><p>Carregando detalhes do pedido...</p></`
  - `src/pages/sicoob/orders/OrderDetailPage.tsx:184` — `const order = resources.orderQuery.data ?? undefined;`
- **Causa raiz:** Depois do estado de carregamento, o componente devolve null para qualquer caso em que order seja undefined — pedido inexistente, id inválido na URL, bloqueio por RLS ou erro de rede. orderQuery.isError e orderQuery.error existem (useSicoobOrder em src/hooks/sicoob/useSicoobOrder.ts:7) mas não são consumidos. O resultado é uma página vazia, sem título, sem mensagem e sem caminho de volta.
- **Impacto no negócio:** Ao clicar num link de pedido já excluído, fora do escopo do usuário ou quando a API falha, a pessoa vê uma tela branca e não sabe se é erro, falta de permissão ou pedido inexistente.
- **Verificação adversarial:** Confere no HEAD, apenas deslocado 43 linhas. Li src/pages/sicoob/orders/OrderDetailPage.tsx:342-343: `if (controller.resources.orderQuery.isLoading) return <div ...>Carregando detalhes do pedido...</div>; if (!controller.order) return null;`. order vem de resources.orderQuery.data ?? undefined (linha 184), e orderQuery e o useQuery de src/hooks/sicoob/useSicoobOrder.ts:6-12, que expoe isError/error — nenhum dos dois e consumido em lugar algum do 
- **Etapas previstas no plano:** 1

#### F-011 — Formulário de verba do /admin/verbas sem validação e com parseFloat que vira NaN, escondendo o motivo real da recusa do banco

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** INTERFACE / FORMULARIOS, ACOES E ESTADOS
- **Evidência (código de 01/12):**
  - `src/pages/admin/AdminVerbasPage.tsx:579` — `<Input type="number" ... value={formData.verba_total} onChange={(e) => setFormData({ ...formData, verba_total: parseFloat(e.target.value) })} />`
  - `src/pages/admin/AdminVerbasPage.tsx:580` — `<Input type="number" ... value={formData.limite_alcada ?? ""} onChange={(e) => setFormData({ ...formData, limite_alcada: parseFloat(e.target.value) })`
  - `src/pages/admin/AdminVerbasPage.tsx:582` — `<Button onClick={() => onSave(formData)}>Salvar</Button> // nenhuma validacao antes`
- **Causa raiz:** O banco já protege os valores (CHECKs de verba_total > 0 e limite_alcada <= verba_total). O BudgetsTab replica essas regras no front e mostra o erro em Alert (linha 174). O AdminVerbasPage, que escreve na mesma tabela, não valida nada: onSave(formData) é disparado direto no clique (linha 578) e o catch substitui a mensagem do Postgres por "Erro ao salvar verba". Além disso parseFloat("") é NaN, que o supabase-js seri
- **Impacto no negócio:** O admin tenta alocar verba com alçada maior que o total, ou apaga um campo, e recebe só "Erro ao salvar verba" — sem saber qual regra quebrou nem o que corrigir. A mesma operação feita pela outra tela (gestão Sicoob) explica o erro.
- **Verificação adversarial:** Confere no HEAD. src/pages/admin/AdminVerbasPage.tsx:579 e :580 mantem `parseFloat(e.target.value)` direto no setFormData, e :533 repete no limite por categoria — apagar o campo da um value "" e parseFloat("") === NaN no state. O botao Salvar (linha 582, `onClick={() => onSave(formData)}`) dispara sem nenhuma validacao previa, e handleSave (linhas 162-186) manda ao RPC salvar_verba_pa com `p_verba_total: formData.verba_total ?? 0` (linha 172 — `?
- **Etapas previstas no plano:** 1

#### F-135 — Mensagem crua do Postgres/Supabase, em ingles, e mostrada ao usuario final no carrinho, na verba do PA e na aprovacao de pedido

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** EXPERIENCIA DE USO, ACESSIBILIDADE E MOBILE
- **Evidência (código de 01/12):**
  - `src/hooks/cart/useCart.ts:127` — `toast.error("Erro ao adicionar ao carrinho: " + err.message);`
  - `src/hooks/cart/useCart.ts:72` — `if (error) throw error;`
  - `src/pages/sicoob/PAWalletPage.tsx:354` — `toast.error('Erro ao enviar solicitação: ' + (err instanceof Error ? err.message : String(err)));`
- **Causa raiz:** O `PostgrestError` devolvido pelo supabase-js e relancado cru (`if (error) throw error`, useCart.ts:72) e o `.message` dele vai direto para o corpo do toast. Esse campo e o texto do Postgres em ingles: para uma negativa de RLS vira 'new row violates row-level security policy for table "cart_items"', para um conflito de chave vira 'duplicate key value violates unique constraint "..."', e para erro de constraint de ver
- **Impacto no negócio:** O gerente de PA tenta pedir aumento de verba, falha, e le na tela um texto tecnico em ingles com nome de tabela do banco. Ele nao sabe o que fazer, abre chamado, e de passagem o nome das tabelas e das policies do banco e exposto a quem usa o portal.
- **Verificação adversarial:** Conferi no HEAD. src/hooks/cart/useCart.ts:72 ainda faz `if (error) throw error` com o PostgrestError cru (idem nas linhas 62, 97, 138, 184, 242) e o onError da linha 126-129 concatena esse texto no toast: `toast.error("Erro ao adicionar ao carrinho: " + err.message)`. Em src/pages/sicoob/PAWalletPage.tsx o onError migrou para a linha 353 e o toast para 354, com a mesma concatenacao de err.message. Em src/pages/sicoob/orders/OrdersPage.tsx a apro
- **Etapas previstas no plano:** 3

#### F-137 — Quando o orcamento nao pode ser enviado, a tela lista os campos pendentes como chaves internas (prazo_pagamento, valor_frete) embora o mapa em portugues ja exista

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** EXPERIENCIA DE USO, ACESSIBILIDADE E MOBILE
- **Evidência (código de 01/12):**
  - `src/components/quotes/QuoteBuilderSummaryColumn.tsx:254` — `{!p.isFormValid && <p className="text-xs text-destructive">Campos pendentes: {p.validationErrors.join(", ")}</p>}`
  - `src/lib/validations/quoteSchema.ts:86` — `export const QUOTE_FIELD_LABELS: Record<string, string> = { ... }`
  - `src/hooks/useQuoteBuilderState.ts:171` — `const missing = validationErrors.map((error) => QUOTE_FIELD_LABELS[error] || error).join(', ');`
- **Causa raiz:** `validationErrors` e um array de chaves internas ('prazo_pagamento', 'valor_frete', 'itens'). O toast disparado no salvar (useQuoteBuilderState.ts:170) passa essas chaves pelo `QUOTE_FIELD_LABELS` e mostra 'Prazo de Pagamento'; o aviso permanente ao lado do botao (QuoteBuilderSummaryColumn.tsx:254) faz `.join(", ")` no array cru e mostra 'Campos pendentes: prazo_pagamento, valor_frete'. Ou seja, o mesmo dado e exibid
- **Impacto no negócio:** O vendedor ve o botao de enviar desabilitado e um aviso com nomes de campo em snake_case que nao correspondem a nenhum rotulo da tela. Ele nao sabe o que falta preencher e o orcamento fica parado.
- **Verificação adversarial:** Confere no HEAD sem deslocamento. src/components/quotes/QuoteBuilderSummaryColumn.tsx:254 faz `{!p.isFormValid && <p ...>Campos pendentes: {p.validationErrors.join(", ")}</p>}` sobre o array cru. Em src/lib/validations/quoteSchema.ts o validateQuoteForm empurra exatamente as chaves internas ('empresa', 'contato', 'prazo_pagamento', 'prazo_entrega', 'frete', 'valor_frete' pelo fieldMap das linhas 66-73, e 'itens' na linha 81), e QUOTE_FIELD_LABELS
- **Etapas previstas no plano:** 1

#### F-067 — Erro interno cru devolvido no corpo da resposta e formato de erro divergente entre funções

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** EDGE FUNCTIONS / ROBUSTEZ E CONTRATO
- **Evidência (código de 01/12):**
  - `supabase/functions/webhook-dispatcher/index.ts:294` — `const msg = err instanceof Error ? err.message : "Erro desconhecido";`
  - `supabase/functions/send-notification/index.ts:103` — `const errorMessage = error instanceof Error ? error.message : 'Unknown error';`
  - `supabase/functions/webhook-inbound/index.ts:142` — `const msg = err instanceof Error ? err.message : "Erro";`
- **Causa raiz:** Não existe um helper único de resposta de erro. O repositório já tem o padrão certo em várias funções — `sicoob-reorder/index.ts:382` devolve `{ error: "erro_interno" }`, `process-queue/index.ts:77` idem, `sync-quote-bitrix/index.ts:488` usa `publicMessage` fixo por faixa de status — mas essas nove ainda ecoam `error.message` no corpo. Como o `catch` externo envolve também as chamadas ao Postgres e a provedores, o qu
- **Impacto no negócio:** Detalhe interno do banco e das integrações chega ao navegador de qualquer chamador, servindo de mapa para quem estiver sondando o sistema. E a tela nem sempre consegue mostrar a mensagem, porque o campo muda de nome de função para função.
- **Verificação adversarial:** Li os quatro catch no HEAD: supabase/functions/webhook-dispatcher/index.ts:293-298 devolve JSON.stringify({error: msg}) com err.message em 500; supabase/functions/send-notification/index.ts:102-105 idem via jsonRes(...,{error: errorMessage},500); supabase/functions/webhook-inbound/index.ts:141-146 idem; supabase/functions/categories-api/index.ts:223-232 devolve {success:false, error: error instanceof Error ? error.message : 'Unknown error'} em 50
- **Etapas previstas no plano:** 3

#### F-068 — sicoob-artwork-register devolve 400 com a mensagem interna do Postgres para qualquer falha, inclusive erro de servidor

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** EDGE FUNCTIONS / ROBUSTEZ E CONTRATO
- **Evidência (código de 01/12):**
  - `supabase/functions/sicoob-artwork-register/index.ts:84` — `} catch (error) {     const message = error instanceof Error ? error.message : 'Não foi possível registrar a arte.';     return json(req, { error: mes`
  - `supabase/functions/sicoob-artwork-register/index.ts:80` — `if (registerError) throw registerError;     if (!artworkId) throw new Error('O banco não confirmou o registro da arte.');`
- **Causa raiz:** O `catch` é único e sempre devolve 400, misturando três classes de erro: validação de caminho (`assertArtworkPath`, linha 50), falha do RPC `create_sicoob_order_artwork_version` (linha 80) e qualquer exceção inesperada. Como o status é fixo em 400, uma indisponibilidade do banco é apresentada ao cliente como erro de requisição — então o front não tem como decidir entre "corrija os dados" e "tente novamente", e nenhum
- **Impacto no negócio:** Quando o registro da arte falha por problema de servidor, o usuário vê uma mensagem técnica do banco e a interface o trata como se ele tivesse enviado algo errado — ele refaz o upload inutilmente em vez de tentar de novo depois.
- **Verificação adversarial:** Arquivo intacto desde 54e7819 (git log 54e7819..HEAD -- supabase/functions/sicoob-artwork-register/index.ts vazio). Li o arquivo inteiro: um unico try (linha 30) cobre autenticacao, assertArtworkPath(body.orderId, body.filePath) na linha 50, download do Storage, o RPC create_sicoob_order_artwork_version na linha 73 e os dois throws das linhas 80-81 (if (registerError) throw registerError; if (!artworkId) throw new Error('O banco nao confirmou o r
- **Etapas previstas no plano:** 1

#### F-065 — system-healthcheck lê variáveis VITE_* que não existem no runtime da Edge e por isso reporta o sistema "healthy" sem testar nenhuma das duas bridges

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** EDGE FUNCTIONS / ROBUSTEZ E CONTRATO
- **Evidência (código de 01/12):**
  - `supabase/functions/system-healthcheck/index.ts:67` — `const bridgeUrl = Deno.env.get('VITE_EXTERNAL_DB_URL');`
  - `supabase/functions/system-healthcheck/index.ts:87` — `const crmUrl = Deno.env.get('VITE_CRM_BRIDGE_URL');`
  - `supabase/functions/system-healthcheck/index.ts:109` — `const allHealthy = Object.values(health.services).every((s: any) => s.status === 'healthy' || s.status === 'skipped');`
- **Causa raiz:** `VITE_*` é prefixo de variável de build do Vite, consumida no bundle do front; não é segredo da Edge Function, e o ledger do repositório classifica as duas como escopo "build" e ainda "preencher". No runtime Deno elas resolvem `undefined`, os dois ramos caem no `else` e marcam `skipped`, e a linha 109 trata `skipped` como equivalente a `healthy`. Resultado: `health.status = 'healthy'` com HTTP 200 (linha 117) tendo v
- **Impacto no negócio:** O endpoint de saúde diz que está tudo bem mesmo com o catálogo e o CRM externos fora do ar. Quem usa esse sinal para decidir se há incidente é informado errado.
- **Verificação adversarial:** Li o arquivo inteiro no HEAD e os tres trechos estao onde o auditor disse: system-healthcheck/index.ts:67 `Deno.env.get('VITE_EXTERNAL_DB_URL')`, :87 `Deno.env.get('VITE_CRM_BRIDGE_URL')`, com `else { ... = 'skipped' }` em 83 e 103, e :109 `const allHealthy = Object.values(health.services).every((s: any) => s.status === 'healthy' || s.status === 'skipped')` alimentando :111 `health.status = allHealthy ? 'healthy' : ...` com HTTP 200 na linha 117.
- **Etapas previstas no plano:** 1

#### F-030 — useCart: rollback da quantidade restaura o valor otimista em vez do valor do servidor e não há refetch — subtotal e decisão de alçada ficam com quantidade que nunca foi gravada

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** HOOKS E ESTADO (src/hooks, src/stores, src/contexts e uso de
- **Evidência (código de 01/12):**
  - `src/hooks/cart/useCart.ts:218` — `const debouncedUpdateQuantity = useCallback((itemId, quantity) => { queryClient.setQueryData<CartItem[]>([QUERY_KEY, userId], (old) => ...)`
  - `src/hooks/cart/useCart.ts:194` — `const previous = queryClient.getQueryData<CartItem[]>([QUERY_KEY, userId]);`
  - `src/hooks/cart/useCart.ts:206` — `onError: (err, variables, context) => { if (context?.previous) queryClient.setQueryData([QUERY_KEY, userId], context.previous); ... }`
- **Causa raiz:** A ordem das escritas no cache quebra o snapshot de rollback. `debouncedUpdateQuantity` (linha 218) grava a quantidade nova no cache IMEDIATAMENTE e só 1s depois dispara `updateQuantity.mutate`. Quando `onMutate` (linha 193) finalmente roda, o `getQueryData` que ele usa para montar `previous` já lê o valor otimista — `previous` é o estado otimista, não o do servidor. Se o UPDATE falha, `onError` (linha 206) restaura e
- **Impacto no negócio:** Se a gravação da quantidade falhar, o carrinho continua mostrando a quantidade e o total que o usuário digitou, e a tela decide se o pedido precisa de aprovação em cima de um valor que o banco não tem.
- **Verificação adversarial:** Confirmado no HEAD; `git log 54e7819..HEAD -- src/hooks/cart/useCart.ts` esta VAZIO (arquivo intocado, linhas iguais as do auditor). Li a sequencia: `debouncedUpdateQuantity` (linha 218-231) grava a quantidade nova no cache via `setQueryData` ANTES de agendar o setTimeout de 1s; quando o timeout dispara `updateQuantity.mutate`, o `onMutate` (linha 193-205) monta `previous` com `queryClient.getQueryData` — que ja retorna o valor otimista. Em falha
- **Etapas previstas no plano:** 1

#### F-033 — useSellerCarts: dez mutations sem onError — ação do vendedor no orçamento falha em silêncio e o seletor de status volta sozinho

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** HOOKS E ESTADO (src/hooks, src/stores, src/contexts e uso de
- **Evidência (código de 01/12):**
  - `src/hooks/useSellerCarts.ts:274` — `const updateCartStatus = useMutation({ ... onSuccess: () => { queryClient.invalidateQueries({ queryKey: [QUERY_KEY] }); } }) // sem onError`
  - `src/hooks/useSellerCarts.ts:219` — `const updateItemQuantity = useMutation({ mutationFn: ... .from("seller_cart_items").update({ quantity }).eq("id", itemId) })`
  - `src/hooks/useSellerCarts.ts:205` — `const removeItem = useMutation({ mutationFn: async (itemId: string) => { ... .delete().eq("id", itemId) } })`
- **Causa raiz:** Das doze mutations do hook, só `createCart` (linha 141) e `duplicateCart` (linha 333) têm `onError`. As outras dez — `deleteCart` (147), `addItem` (162), `removeItem` (205), `updateItemQuantity` (219), `updateItemNotes` (233), `updateItemSortOrder` (247), `updateCartNotes` (260), `updateCartStatus` (274), `moveItemToCart` (339) e `duplicateItemToCart` (354) — só têm `onSuccess: invalidateQueries`. Como o default glob
- **Impacto no negócio:** O vendedor muda o status de um orçamento ou a quantidade de um item, a gravação falha e a tela não avisa nada — ele acha que salvou.
- **Verificação adversarial:** Confirmado no HEAD; `git log 54e7819..HEAD -- src/hooks/useSellerCarts.ts src/contexts/SellerCartContext.tsx` esta VAZIO. Contei as mutations do arquivo: so `createCart` (linha 114, onError na 141) e `duplicateCart` (288, onError na 333) tratam erro. As outras dez tem apenas `onSuccess: invalidateQueries` — deleteCart (147/155), addItem (162/199), removeItem (205/213), updateItemQuantity (219/227), updateItemNotes (233/241), updateItemSortOrder (
- **Etapas previstas no plano:** 1

#### F-005 — Cinco botões sem handler em telas de verba, pedido e cadastro — clicar não faz nada

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** INTERFACE / FORMULARIOS, ACOES E ESTADOS
- **Evidência (código de 01/12):**
  - `src/components/products/inline-price/QuantityCalculator.tsx:27` — `<Button className="w-full gap-2 h-11 font-bold" size="lg"><Calculator className="h-4 w-4" />Adicionar {customQuantity.toLocaleString('pt-BR')} un ao O`
  - `src/components/products/inline-price/QuantityCalculator.tsx:37` — `<Button className="w-full gap-2" size="lg"><Calculator className="h-4 w-4" />Adicionar {customQuantity.toLocaleString('pt-BR')} un ao Orcamento</Butto`
  - `src/pages/admin/sicoob/tabs/BudgetsTab.tsx:204` — `<Button variant="outline" size="sm" className="gap-2"><Filter className="h-4 w-4" />Filtros</Button>`
- **Causa raiz:** Botões renderizados sem onClick, sem asChild e sem type="submit", e fora de qualquer Trigger (DialogTrigger/PopoverTrigger/DropdownMenuTrigger). Confirmado por varredura das tags <Button> nos quatro diretórios da camada, descartando as que têm handler ou são filhas de Trigger. Em PADashboardPage o botão de cima (linha 241) ficou sem asChild enquanto o de baixo (linha 247) tem — descuido local. QuantityCalculator rece
- **Impacto no negócio:** O vendedor calcula a quantidade na tabela de preços, clica em "Adicionar N un ao Orçamento" e nada acontece — o pedido não entra. O PA clica em "Solicitar Aumento de Limite" no seu painel e nada acontece. O admin clica em "Filtros" e "Ver Detalhes" sem efeito.
- **Verificação adversarial:** Confere em parte, e ainda sustenta correcao concreta em 3 dos 4 locais citados. Ja corrigido: src/pages/sicoob/PADashboardPage.tsx — o botao "Solicitar Aumento de Limite" hoje tem asChild e <Link to="/pa/verba"> (linhas 241-247 da versao atual), igual ao vizinho; o descuido apontado nao existe mais. Continuam sem handler, lidos agora: src/components/products/inline-price/QuantityCalculator.tsx:27 (CompactCalculator) e :37 (StandardCalculator) — d
- **Etapas previstas no plano:** 3

#### F-132 — Rejeitar pedido na fila do Gestor usa prompt() nativo: a rejeicao pode nao acontecer sem nenhum aviso, e aceita motivo em branco

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** EXPERIENCIA DE USO, ACESSIBILIDADE E MOBILE
- **Evidência (código de 01/12):**
  - `src/pages/sicoob/GestorApprovalsPage.tsx:73` — `const reason = prompt(`Por favor, informe o motivo da rejeição.${origin}`);`
  - `src/pages/sicoob/GestorApprovalsPage.tsx:66` — `if (await askConfirm({ title: 'Aprovar pedido?', ... }))`
  - `src/components/quotes/QuoteBuilderSummaryColumn.tsx:196` — `const name = prompt("Nome do Kit:");`
- **Causa raiz:** A mesma tela resolve a aprovacao com o dialogo proprio da aplicacao (askConfirm, linha 65) e a rejeicao com `prompt()` do navegador (linha 72). O prompt nativo tem tres problemas de comportamento, nao de estetica: (a) navegadores suprimem prompt()/confirm() quando o usuario marca 'impedir que esta pagina crie dialogos adicionais' e em varias webviews embarcadas — nesse caso a funcao retorna null, cai no `if (reason)`
- **Impacto no negócio:** O gestor clica em Rejeitar, escreve o motivo e nada acontece — ou registra uma rejeicao com motivo vazio no pedido. Em ambos os casos o pedido do PA fica parado na fila sem ninguem entender por que, e a auditoria da decisao perde o motivo.
- **Verificação adversarial:** Li src/pages/sicoob/GestorApprovalsPage.tsx no HEAD: linha 66 usa askConfirm (dialogo da app, importado de @/stores/useConfirmDialogStore na linha 16) para aprovar, e a linha 73 ainda usa `prompt()` nativo para colher o motivo da rejeicao. O arquivo so mudou por 1883301 (teto da cooperativa), que nao tocou esse handler. O guard e `if (reason)`: string vazia cai fora, mas '   ' (so espacos) passa e vai para rejectMutation sem trim nem minimo de ca
- **Etapas previstas no plano:** 2

#### F-014 — Bloqueio de papel joga o usuário em /403 sem caminho de volta: a tela perde a rota bloqueada e não tem logout nem "solicitar acesso"

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** INTERFACE / ROTEAMENTO E PROTECAO DE ROTA
- **Evidência (código de 01/12):**
  - `src/components/layout/ProtectedRoute.tsx:71` — `return <Navigate to="/403" replace />;`
  - `src/components/layout/SicoobRoute.tsx:43` — `if (!hasAccess) return <Navigate to="/403" replace />;`
  - `src/components/layout/AdminRoute.tsx:94` — `return <Navigate to="/403" replace />;`
- **Causa raiz:** As três guardas de papel usam `<Navigate to="/403" replace />` em vez de renderizar a tela de bloqueio no lugar da rota. Com isso: (a) `location.pathname` dentro de ForbiddenPage já é `/403`, então a mensagem sempre diz "você não tem permissão para acessar a página /403" — a rota realmente bloqueada é perdida (não há `state`, e `replace` apaga o histórico); (b) `/403` está declarada no bloco público do App.tsx, fora 
- **Impacto no negócio:** Quem clica num link que seu papel não pode abrir vê uma mensagem errada (cita /403, não a página) e, se a conta estiver sem papel, fica preso numa tela sem botão de sair — precisa limpar o navegador para voltar ao login.
- **Verificação adversarial:** Nenhum commit tocou os 4 arquivos entre 54e7819 e HEAD (git log 54e7819..HEAD -- ... vazio). Li hoje: src/components/layout/ProtectedRoute.tsx:71 `return <Navigate to="/403" replace />;`, src/components/layout/SicoobRoute.tsx:43 `if (!hasAccess) return <Navigate to="/403" replace />;` e src/components/layout/AdminRoute.tsx:94 (idem, apos auditDeniedAccess) — nenhuma das tres passa `state`, ao contrario do redirect de login logo acima (ProtectedRo
- **Etapas previstas no plano:** 2

#### F-015 — Botões em telas de PA e de Pedidos levam a rotas que o papel do próprio usuário não pode abrir (403 garantido)

- **Severidade:** Media · **Confiança:** confirmado · **Status:** EXECUTADO
- **Camada:** INTERFACE / ROTEAMENTO E PROTECAO DE ROTA
- **Evidência (código de 01/12):**
  - `src/pages/sicoob/PADashboardPage.tsx:250` — `<Link to="/relatorios/sicoob">  (card Suporte & Dúvidas, sem gate de papel)`
  - `src/pages/sicoob/orders/OrdersPage.tsx:258` — `onClick={() => controller.navigate("/gestor/auditoria")}  (botão Auditoria sem gate, ao lado de canCreateOrder)`
  - `src/lib/access/role-policy.ts:45` — `'/gestor/auditoria': MANAGERS,`
- **Causa raiz:** A sidebar filtra cada item por `canAccessSicoobPath` (src/components/layout/sidebar/SidebarNavGroup.tsx:82-86), mas CTAs dentro das páginas não passam por filtro nenhum. `/dashboard-pa` é liberada para PA_ROLES (inclui gerente_pa e comprador_pac) e seu card "Suporte & Dúvidas" aponta para `/relatorios/sicoob`, que SICOOB_ROUTE_ACCESS restringe a MANAGERS — SicoobRoute redireciona para /403. Mesmo padrão em `/sicoob/p
- **Impacto no negócio:** Gerente de PA e comprador de PAC clicam em "Extrato Detalhado de Verba" no próprio painel e recebem Acesso Negado; vendedor clica em "Auditoria" na lista de pedidos e recebe o mesmo. Dois caminhos mortos nas telas mais usadas do portal.
- **Verificação adversarial:** Os dois CTAs continuam sem filtro no HEAD. src/pages/sicoob/PADashboardPage.tsx:250 `<Link to="/relatorios/sicoob">` dentro do card "Suporte & Duvidas" de DashboardSidebar, renderizado sem condicao; /dashboard-pa e liberada para PA_ROLES (role-policy.ts:34) mas /relatorios/sicoob e MANAGERS (role-policy.ts:47), que nao inclui gerente_pa nem comprador_pac — SicoobRoute.tsx:43 manda para /403. src/pages/sicoob/orders/OrdersPage.tsx:258 tem `<Button
- **Etapas previstas no plano:** 1

#### F-017 — O SSOT de RBAC que alimenta /admin/rbac-rotas descreve guardas que não existem: declara /tendencias como AdminRoute+AAL2, lista 3 rotas inexistentes e omite 71 rotas montadas (as 18 do SicoobRoute inclusive)

- **Severidade:** Media · **Confiança:** confirmado · **Status:** EXECUTADO
- **Camada:** INTERFACE / ROTEAMENTO E PROTECAO DE ROTA
- **Evidência (código de 01/12):**
  - `src/lib/rbac/route-matrix.ts:74` — `{ path: "/tendencias", label: "Tendências", guard: "AdminRoute", role: "admin", mfaAal2: true, category: "admin" },`
  - `src/routes/config/products.ts:58` — `path: "/tendencias",  (productRoutes → montado sob ProtectedRoute em App.tsx:123)`
  - `src/lib/rbac/route-matrix.ts:55` — `{ path: "/auth/callback", ... }  — rota inexistente; a real é /sso/callback (public.ts)`
- **Causa raiz:** `RBAC_ROUTES` é declarada como "SSOT auditável da matriz de acesso por rota" e é a fonte da página /admin/rbac-rotas, mas nada no CI compara a tabela com o roteador fora das rotas `role === "dev"` — é exatamente o recorte que tests/rls/dev-routes-guarded.test.ts valida. Resultado: /tendencias é montada em productRoutes, dentro do grupo que só tem ProtectedRoute (src/App.tsx:106-108), e aparece na sidebar sem restriçã
- **Impacto no negócio:** A tela que a equipe técnica usa para auditar "quem acessa o quê" mostra números errados: 65 rotas em vez de 133, guarda errada em /tendencias e duas rotas que não existem. Qualquer revisão de acesso feita a partir dela parte de dado falso.
- **Verificação adversarial:** Continua valendo, com numeros diferentes dos do auditor. (a) src/lib/rbac/route-matrix.ts:74 declara `{ path: "/tendencias", guard: "AdminRoute", role: "admin", mfaAal2: true }`, mas /tendencias e registrada em src/routes/config/products.ts:58 e productRoutes e montado em src/App.tsx:123-125 dentro do grupo `<Route element={<ProtectedRoute />}>` (App.tsx:115) — nenhum AdminRoute, nenhum AAL2: qualquer autenticado abre. (b) Rodei um comparador (ma
- **Etapas previstas no plano:** 2

#### F-138 — Jargao interno e tokens de depuracao visiveis para o usuario nas telas de pedido e aprovacao: 'BPMN', 'TRUSTED_TOKEN', 'AUTH_SUCCESS', 'Overbudget', 'Status do Workflow'

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** EXPERIENCIA DE USO, ACESSIBILIDADE E MOBILE
- **Evidência (código de 01/12):**
  - `src/components/sicoob/orders/OrderActionDialog.tsx:37` — `<span className="text-[8px] font-mono font-bold text-sicoob-green/60">TRUSTED_TOKEN</span><span className="text-[8px] font-mono text-sicoob-green/40">`
  - `src/components/sicoob/orders/OrderActionDialog.tsx:87` — `<label ...>Justificativa Operacional (BPMN)</label>`
  - `src/pages/sicoob/orders/OrdersKanbanPage.tsx:315` — `description: `O fluxo BPMN não permite mover de "..." para "...".``
- **Causa raiz:** Vocabulario de implementacao vazou para a camada de apresentacao. 'BPMN' e o nome de uma notacao de modelagem de processo — nao diz nada para um gerente de PA ou gestor de Singular, e aparece como rotulo do campo obrigatorio de justificativa, como selo no cabecalho do Kanban, como titulo de card no detalhe do pedido e dentro da mensagem de erro de transicao invalida. 'TRUSTED_TOKEN'/'AUTH_SUCCESS' sao literais em cai
- **Impacto no negócio:** O usuario que decide sobre dinheiro le, na hora da decisao, texto que parece saida de depuracao ('TRUSTED_TOKEN', 'AUTH_SUCCESS') e termos que ele nao entende ('BPMN', 'Overbudget'). Isso derruba a confianca justamente na tela mais sensivel, e numa auditoria interna pega mal o portal exibir pseudo-tokens de autenticaca
- **Verificação adversarial:** Conferi os 4 trechos no HEAD e todos continuam idênticos. src/components/sicoob/orders/OrderActionDialog.tsx:37 ainda renderiza `<span>TRUSTED_TOKEN</span>` e `<span>AUTH_SUCCESS</span>` quando isSigned; a linha 87 do mesmo arquivo é `<label ...>Justificativa Operacional (BPMN)</label>`; src/pages/sicoob/orders/OrdersKanbanPage.tsx:315 tem a mensagem de erro `O fluxo BPMN não permite mover de ...` e a 372 o badge `BPMN Compliance`. Encontrei aind
- **Etapas previstas no plano:** 1

#### F-013 — Nome do PA no painel de verba é extraído do nome do usuário por split de string, caindo em "Minha Agência"

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** INTERFACE / FORMULARIOS, ACOES E ESTADOS
- **Evidência (código de 01/12):**
  - `src/pages/sicoob/PADashboardPage.tsx:268` — `function getPaDisplayName(fullName: string | null | undefined): string {   return fullName?.split(' - ')[1] || 'Minha Agência'; }`
  - `src/pages/sicoob/PADashboardPage.tsx:277` — `const paName = getPaDisplayName(profile?.full_name);`
  - `src/pages/sicoob/PADashboardPage.tsx:287` — `<DashboardSidebar stats={dashboardStats} paName={paName} />`
- **Causa raiz:** O nome do posto é inferido do campo profiles.full_name procurando um separador " - ", convenção que não é imposta em lugar nenhum do cadastro. Quando o nome da pessoa não segue esse formato, o painel de inteligência de verba (OrderBudgetIntelligence, linha 229-234) recebe o literal "Minha Agência". O dado real está disponível: profile.pa_id já é passado na mesma página para o HierarchyPath (linha 280), que resolve o 
- **Impacto no negócio:** No painel do PA, o cartão de verba identifica a unidade como "Minha Agência" ou com um pedaço do nome da pessoa em vez do nome do posto — confuso para quem opera mais de uma unidade.
- **Verificação adversarial:** Confirmado no HEAD, mas o impacto e menor do que o alegado. src/pages/sicoob/PADashboardPage.tsx:268-270 ainda e exatamente 'return fullName?.split(' - ')[1] || 'Minha Agência';' e a linha 277 faz 'const paName = getPaDisplayName(profile?.full_name)'. Grep por "split(' - ')" em src/ retorna essa unica ocorrencia: a convencao 'XXX - NOME DO PA' em profiles.full_name nao e imposta em nenhum cadastro, validacao ou constraint do front. O dado real es
- **Etapas previstas no plano:** 1

---

## CR-15 — Interação que exige mouse e rótulo que não existe

**Causa raiz comum:** Card e linha só abrem por clique, formulário de verba com rótulos soltos, botões só de ícone sem nome acessível, aba sem rolagem no celular e vocabulário inconsistente.

**Ocorrências confirmadas:** 7 · **pior severidade:** Alta · **IDs:** F-133, F-136, F-140, F-143, F-141, F-142, F-139

#### F-133 — Produto do catalogo e pedido Sicoob so abrem com clique de mouse: o card/linha e um elemento sem papel, sem foco e sem tecla

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** EXECUTADO
- **Camada:** EXPERIENCIA DE USO, ACESSIBILIDADE E MOBILE
- **Evidência (código de 01/12):**
  - `src/components/products/ProductCard.tsx:339` — `return <article ref={cardRef} data-testid="product-card" ... onClick={controller.handleCardClick}>`
  - `src/components/products/ProductCard.tsx:266` — `<h3 data-testid="product-card-name" ...>{product.name}</h3>`
  - `src/components/products/ProductTableView.tsx:260` — `<tr className={rowClassName(selected)} ... onClick={() => onNavigate(product, activeColorName, matchedColor)}>`
- **Causa raiz:** O alvo de navegacao principal de cada item e o container (`<article>`, `<tr>`, `<Card>`, `<div>`) com `onClick`, sem `role="button"`/`<a>`, sem `tabIndex` e sem `onKeyDown`. Em ProductCard o nome do produto e um `<h3>` puro (linha 266), nao um link — ou seja, nao existe nenhum elemento focavel dentro do card que leve a pagina do produto; os unicos focaveis sao os botoes de acao (favoritar, adicionar ao orcamento). Em
- **Impacto no negócio:** Quem navega por teclado — inclusive quem usa o portal com teclado por preferencia ou por lesao — nao consegue abrir nenhum produto do catalogo nem nenhum pedido da lista Sicoob. Para leitor de tela o card nao e anunciado como clicavel, so como um bloco de texto. Em acessibilidade de portal corporativo isso e o tipo de 
- **Verificação adversarial:** Conferi os quatro locais no HEAD. src/components/products/ProductCard.tsx:339: `<article ... onClick={controller.handleCardClick}>` sem role, sem tabIndex e sem onKeyDown — tem apenas focus-within:ring, que depende de algo focavel dentro. Dentro do card, o nome do produto segue um `<h3>` puro (linha 266) e grep por 'Link|<a |href' no arquivo nao retorna nada: nao existe link para a pagina do produto. Os unicos focaveis sao botoes de acao (favorit
- **Etapas previstas no plano:** 4

#### F-136 — O formulario que define a verba mensal e a alcada do PA tem rotulos que nao estao ligados a nenhum campo

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** EXPERIENCIA DE USO, ACESSIBILIDADE E MOBILE
- **Evidência (código de 01/12):**
  - `src/pages/admin/sicoob/tabs/BudgetsTab.tsx:277` — `<label>Valor da Verba (R$)</label>  (Input name="amount" sem id, linha 278)`
  - `src/pages/admin/sicoob/tabs/BudgetsTab.tsx:287` — `<label>Limite de Alçada p/ Pedido (R$)</label>  (Input name="alcada" sem id, linha 288)`
  - `src/pages/admin/sicoob/tabs/BudgetsTab.tsx:236` — `<label>Posto de Atendimento (PA)</label>  (Select name="pa_id", linha 237)`
- **Causa raiz:** Dois padroes errados convivem. (1) `<label>` sem `htmlFor` sobre um `Input`/`Select` sem `id` — 9 ocorrencias no repo, todas nas abas Sicoob de hierarquia e verba (`grep -rn '<label>' src/`). Sem a associacao, o leitor de tela anuncia 'campo de texto, em branco' no campo que define quanto o PA pode gastar, e clicar no texto 'Valor da Verba (R$)' nao foca o campo. (2) `<Label>` do shadcn tambem sem `htmlFor` — 427 oco
- **Impacto no negócio:** Quem cadastra a verba mensal e a alcada de um PA faz isso num formulario onde os campos nao tem nome para tecnologia assistiva e onde clicar no rotulo nao leva o cursor ao campo. Num formulario de 5 campos todos numericos (mes, ano, valor, alcada), errar a linha significa gravar o teto de gasto no campo errado.
- **Verificação adversarial:** Confere no HEAD, com as linhas deslocadas. grep -rn '<label>' src/ devolve 9 ocorrencias, todas nas abas Sicoob: BudgetsTab.tsx:236 (Posto de Atendimento), 252 (Mes), 267 (Ano), 277 (Valor da Verba) e 287 (Limite de Alcada p/ Pedido); PAsTab.tsx:87 e 243 (Singular Responsavel); CooperativasTab.tsx:200 (Central Regional) e 209 (Curadoria Tematica). Li BudgetsTab.tsx:276-294: o `<label>Valor da Verba (R$)</label>` nao tem htmlFor e o `<Input name="
- **Etapas previstas no plano:** 4

#### F-140 — eslint-plugin-jsx-a11y está instalado e carregado, mas só 1 das ~30 regras está ligada — e a regra de rótulo trava o ESLint, então nada de acessibilidade é barrado no CI

- **Severidade:** Media · **Confiança:** confirmado · **Status:** EXECUTADO
- **Camada:** EXPERIENCIA DE USO, ACESSIBILIDADE E MOBILE
- **Evidência (código de 01/12):**
  - `eslint.config.js:109` — `'jsx-a11y/anchor-is-valid': 'warn',`
  - `eslint.config.js:61` — `'jsx-a11y': jsxA11y,`
  - `eslint.config.js:7` — `import jsxA11y from 'eslint-plugin-jsx-a11y';`
- **Causa raiz:** O plugin e importado (linha 7) e registrado (linha 61), mas a unica regra habilitada e `jsx-a11y/anchor-is-valid` como 'warn' (linha 109). Nenhuma regra de `jsx-a11y:recommended` roda. E quando tentei habilitar `jsx-a11y/label-has-associated-control`, o ESLint 9.39.4 aborta com `TypeError: (0 , _minimatch.default) is not a function` dentro de `eslint-plugin-jsx-a11y/lib/util/mayContainChildComponent.js:38` — incompat
- **Impacto no negócio:** Toda a acessibilidade do portal depende de alguem notar na revisao manual. Os 244 defeitos abaixo entraram na main sem nenhum sinal, e os proximos entram igual — inclusive em telas novas de dinheiro.
- **Verificação adversarial:** O nucleo do achado confere: em eslint.config.js o plugin e importado na linha 7 (`import jsxA11y from 'eslint-plugin-jsx-a11y'`), registrado na 61 (`'jsx-a11y': jsxA11y`) e a UNICA regra habilitada e a 109 (`'jsx-a11y/anchor-is-valid': 'warn'`) — nenhuma regra do preset recommended roda, e como e 'warn' nada bloqueia o CI. git log 54e7819..HEAD -- eslint.config.js nao retorna nada: o arquivo nao foi tocado nesses 124 commits. Procurei protecao al
- **Etapas previstas no plano:** 2

#### F-143 — Abas administrativas com 6 a 8 itens usam TabsList sem rolagem nem quebra de linha — no celular as últimas abas tendem a ficar fora da tela

- **Severidade:** Media · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** EXPERIENCIA DE USO, ACESSIBILIDADE E MOBILE
- **Evidência (código de 01/12):**
  - `src/components/ui/tabs.tsx:15` — `"inline-flex h-10 items-center justify-center rounded-md bg-muted p-1 text-muted-foreground",`
  - `src/components/ui/tabs.tsx:30` — `"inline-flex items-center justify-center whitespace-nowrap rounded-sm px-4 py-3 text-sm font-medium md:px-3 md:py-1.5",`
  - `src/pages/admin/AdminUsuariosPage.tsx:74` — `<TabsList>`
- **Causa raiz:** A base do `TabsList` (tabs.tsx:15) e `inline-flex` sem `flex-wrap` e sem `overflow-x`. Nessas duas paginas o `TabsList` e usado sem className nenhuma, com 8 e 6 gatilhos de rotulos longos ('Usuários & Roles', 'Tentativas FULL bloqueadas'). A largura somada passa facilmente de 375px, e como nao ha rolagem nem quebra, o conteudo transborda o container. A tela de detalhe do pedido Sicoob resolve isso corretamente (`<Tab
- **Impacto no negócio:** Um administrador no celular pode nao alcançar as ultimas abas de usuarios e de chaves de seguranca. Baixo volume de uso (admin), mas as abas escondidas incluem reset de senha e auditoria.
- **Verificação adversarial:** Confirmei a causa no componente base e nas duas paginas. src/components/ui/tabs.tsx:15 ainda e `"inline-flex h-10 items-center justify-center rounded-md bg-muted p-1 text-muted-foreground"` — sem flex-wrap e sem overflow-x. E o agravante que o auditor nao citou: o TabsTrigger base (tabs.tsx:30) tem `whitespace-nowrap px-4 py-3` (padding maior justamente no mobile, `md:px-3 md:py-1.5`), logo os rotulos nao quebram nem encolhem — transbordam. src/p
- **Etapas previstas no plano:** 1

#### F-141 — Botões só de ícone sem nome acessível nas telas Sicoob roteadas (voltar, limpar seleção, anexar comentário)

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** EXPERIENCIA DE USO, ACESSIBILIDADE E MOBILE
- **Evidência (código de 01/12):**
  - `src/pages/sicoob/orders/OrderDetailPage.tsx:231` — `<Button variant="ghost" size="icon" onClick={() => controller.navigate("/sicoob/pedidos")}><ArrowLeft className="h-5 w-5" /></Button>`
  - `src/pages/sicoob/GestorApprovalsPage.tsx:86` — `<Button variant="ghost" size="icon" onClick={() => navigate(-1)}>`
  - `src/pages/sicoob/orders/OrdersKanbanPage.tsx:358` — `<Button variant="ghost" size="icon" className="rounded-full hover:bg-sicoob-green/10" onClick={() => navigate('/sicoob/pedidos')}>`
- **Causa raiz:** O conteudo do botao e so um icone do lucide-react, e nao ha `aria-label`, `title` nem `<span className="sr-only">`. Sem texto, o nome acessivel fica vazio e o leitor de tela anuncia apenas 'botão'. Varredura programatica sobre src/ (procurando `size="icon"` sem aria-label/aria-labelledby/title/asChild) encontrou 63 ocorrencias; as listadas acima sao as que estao em telas efetivamente roteadas dos fluxos principais. V
- **Impacto no negócio:** Num leitor de tela, o cabecalho do detalhe do pedido anuncia 'botão' sem dizer que e o voltar; o usuario descobre por tentativa e erro. Nao e perda de dado, mas e navegacao as cegas nas telas de pedido e aprovacao.
- **Verificação adversarial:** Os 4 botoes continuam sem nome acessivel no HEAD. Li: OrderDetailPage.tsx:231 (`<Button variant="ghost" size="icon" onClick={() => controller.navigate("/sicoob/pedidos")}><ArrowLeft className="h-5 w-5" /></Button>` — sem aria-label/title/sr-only); GestorApprovalsPage.tsx:86 (`<Button variant="ghost" size="icon" onClick={() => navigate(-1)}>` com `<ArrowLeft/>` na 87); OrdersKanbanPage.tsx:358-364 (botao rounded-full com `<ArrowLeft className="h-5
- **Etapas previstas no plano:** 2

#### F-142 — O botão de fechar de todo painel lateral (Sheet) anuncia 'Close' em inglês, contra a política de idioma do projeto

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** EXPERIENCIA DE USO, ACESSIBILIDADE E MOBILE
- **Evidência (código de 01/12):**
  - `src/components/ui/sheet.tsx:62` — `<span className="sr-only">Close</span>`
  - `src/components/ui/sheet.tsx:60` — `<SheetPrimitive.Close className="absolute right-4 top-4 rounded-sm opacity-70 ...">`
- **Causa raiz:** O `sr-only` do botao de fechar ficou com o texto padrao do shadcn em ingles. Como e o unico conteudo textual do botao, esse e o nome acessivel: em qualquer um dos 22 arquivos que renderizam `SheetContent`, o leitor de tela em pt-BR le 'Close'. O Dialog equivalente do mesmo repo ja foi traduzido (src/components/ui/dialog.tsx:89-91 tem `aria-label="Fechar diálogo"` e `<span className="sr-only">Fechar</span>`), o que mo
- **Impacto no negócio:** Pequeno, mas e a unica palavra em ingles que um usuario de leitor de tela ouve em todos os paineis laterais do portal, e viola uma regra que o projeto declara 'DEFINITIVO - NÃO NEGOCIÁVEL'.
- **Verificação adversarial:** src/components/ui/sheet.tsx:60-63 segue com `<SheetPrimitive.Close ...><X className="h-4 w-4" /><span className="sr-only">Close</span></SheetPrimitive.Close>` — texto em ingles, e como e o unico conteudo textual, esse e o nome acessivel. git log 54e7819..HEAD -- src/components/ui/sheet.tsx nao retorna commit nenhum, logo nada mudou no intervalo. O contraste com o Dialog confere: src/components/ui/dialog.tsx:87 tem `aria-label="Fechar diálogo"` e 
- **Etapas previstas no plano:** 1

#### F-139 — O mesmo conceito aparece como 'verba', 'orçamento' e 'orçamentária' — e 'Orçamentos' no menu já significa proposta comercial

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** EXPERIENCIA DE USO, ACESSIBILIDADE E MOBILE
- **Evidência (código de 01/12):**
  - `src/pages/sicoob/GestorApprovalsPage.tsx:83` — `<PageSEO title="Aprovações Pendentes" description="Gerencie pedidos que excederam o orçamento." path="/gestor/aprovacoes" noIndex />`
  - `src/pages/sicoob/GestorApprovalsPage.tsx:91` — `<p className="text-muted-foreground">Pedidos que aguardam validação por excederem o orçamento do PA.</p>`
  - `src/pages/sicoob/PAWalletPage.tsx:149` — `<CardTitle className="text-sm font-medium">Verba Mensal</CardTitle>`
- **Causa raiz:** O produto usa 'Orçamento' com dois significados que colidem. No menu lateral, 'Orçamentos' (linha 129) e o modulo de proposta comercial (/orcamentos/novo, /meus-orcamentos) e 'Verbas' (linha 281) e o teto de gasto do PA. Mas a fila de aprovacao do gestor — que trata exatamente de teto de gasto — chama isso de 'orçamento do PA' (linha 90), enquanto a tela do proprio PA chama de 'Verba Mensal' (linha 150) e o cadastro 
- **Impacto no negócio:** O gestor le 'pedidos que excederam o orçamento do PA' e pode entender que o assunto e uma proposta comercial, nao o teto de gasto — enquanto o PA, na tela dele, so conhece a palavra 'Verba'. Gestor e PA discutindo a mesma restricao com nomes diferentes gera retrabalho e aprovacao errada.
- **Verificação adversarial:** A colisao de vocabulario continua exatamente como descrita. Li src/pages/sicoob/GestorApprovalsPage.tsx:83 (`description="Gerencie pedidos que excederam o orçamento."`) e :91 (`Pedidos que aguardam validação por excederem o orçamento do PA.`) — a fila do gestor chama o teto de gasto de "orçamento". Na tela do PA o mesmo conceito e "Verba": src/pages/sicoob/PAWalletPage.tsx:149 (`Verba Mensal`), :232 (`Solicitar Aumento de Verba`), :368 (`Gestão d
- **Etapas previstas no plano:** 1

---

## CR-16 — Infraestrutura exposta e dependência frágil

**Causa raiz comum:** Runner self-hosted em repositório público montando o socket do Docker, e comparação de segredo sem tempo constante.

**Ocorrências confirmadas:** 3 · **pior severidade:** Media · **IDs:** F-093, F-054, F-064

#### F-093 — Runner self-hosted online em repositório público, montando /var/run/docker.sock (root no host do VPS)

- **Severidade:** Media · **Confiança:** hipotese · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** INFRAESTRUTURA, DEPLOY E CI
- **Evidência (código de 01/12):**
  - `infrastructure/github-runner/docker-compose.yml:27` — `- /var/run/docker.sock:/var/run/docker.sock`
  - `infrastructure/github-runner/docker-compose.yml:23` — `LABELS: self-hosted,linux,x64`
  - `infrastructure/github-runner/docker-compose.yml:18` — `image: myoung34/github-runner:ubuntu-jammy`
- **Causa raiz:** O repositório é público (`visibility: public`, `allow_forking: true`, `pull_request_creation_policy: all`) e tem um runner self-hosted registrado e online. O container do runner monta o socket do Docker do host, o que equivale a root no VPS: quem executa um job nesse runner pode criar um container privilegiado e montar `/`. Em repo público, qualquer pessoa pode abrir uma PR de fork que adiciona/edita um workflow com 
- **Impacto no negócio:** Um estranho pode executar código próprio no servidor da empresa e tomar a máquina inteira, com acesso a tudo que estiver nela, a partir de uma simples sugestão de alteração no projeto público.
- **Verificação adversarial:** O arquivo continua identico no HEAD (`git log 54e7819..HEAD -- infrastructure/` nao retorna nada): infrastructure/github-runner/docker-compose.yml:18 usa `myoung34/github-runner:ubuntu-jammy`, :23 registra `LABELS: self-hosted,linux,x64` e :27 monta `/var/run/docker.sock:/var/run/docker.sock` (equivale a root no host). `gh api repos/adm01-debug/Brindes_Sicoob_V2` confirma `visibility: public` e `allow_forking: true`. Protecao parcial que o audito
- **Etapas previstas no plano:** 2

#### F-054 — sicoob-approval-notifications compara o segredo do worker com !== em vez do comparador timing-safe que o próprio repositório mantém

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** EDGE FUNCTIONS / AUTENTICAÇÃO E AUTORIZAÇÃO
- **Evidência (código de 01/12):**
  - `supabase/functions/sicoob-approval-notifications/index.ts:37` — `if (req.headers.get("Authorization") !== `Bearer ${workerSecret}`) return json({ error: "credencial_do_worker_necessaria" }, 401);`
  - `supabase/functions/_shared/internal-service-auth.ts:14` — `export async function secretsMatch(actual: string, expected: string): Promise<boolean> {`
- **Causa raiz:** O repositório criou `secretsMatch` em `_shared/internal-service-auth.ts` exatamente para comparar segredos em tempo constante (compara digests SHA-256, nunca as strings), e as 15 funções `service` o usam via `requireInternalService`. Esta função, que é a única `service` que não passa por esse helper, compara o header inteiro com `!==`, cujo curto-circuito vaza, em princípio, o prefixo correto pelo tempo de resposta. 
- **Impacto no negócio:** A porta do worker de aprovações é trancada com uma fechadura mais fraca do que a que o próprio sistema já tem pronta; na prática é difícil de explorar pela rede, mas é a única exceção num padrão que, de resto, está consistente.
- **Verificação adversarial:** Confere e esta intacto: `git log --oneline 54e7819..HEAD -- supabase/functions/sicoob-approval-notifications/index.ts` nao retorna nada. A linha 37 de hoje e literalmente `if (req.headers.get("Authorization") !== `Bearer ${workerSecret}`) return json({ error: "credencial_do_worker_necessaria" }, 401);` — comparacao direta de string, com curto-circuito. O helper existe e e o padrao da casa: supabase/functions/_shared/internal-service-auth.ts:14-22
- **Etapas previstas no plano:** 1

#### F-064 — sync-quote-bitrix descarta silenciosamente itens sem bitrix_product_id e responde success: true sem informar o que ficou de fora

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** EDGE FUNCTIONS / ROBUSTEZ E CONTRATO
- **Evidência (código de 01/12):**
  - `supabase/functions/sync-quote-bitrix/index.ts:272` — `const itemsValidos = rawItems.filter((item: any) => !!item.bitrix_product_id);`
  - `supabase/functions/sync-quote-bitrix/index.ts:275` — `log.warn("items_excluded_no_bitrix_id", { count: itemsExcluidos });`
  - `supabase/functions/sync-quote-bitrix/index.ts:286` — `log.warn("item_ignored_invalid_offer_id", ...); return null;`
- **Causa raiz:** O payload enviado ao Bitrix é filtrado três vezes — por `bitrix_product_id` ausente (linha 272), por `offer_id` inválido (linha 285) e por `quantity` inválida (linha 297) — e cada descarte gera apenas um `log.warn`. A resposta ao front (linha 477) é `{ success: true, result }` sem `itemsExcluidos` nem `products_count`. Só é lançado erro quando **todos** os itens caem (linhas 277-280 e 376-379); um orçamento de 10 ite
- **Impacto no negócio:** O negócio fechado no Bitrix sai com menos itens e valor menor que a proposta que o cliente recebeu, e o vendedor vê "sincronizado com sucesso". A divergência só aparece na conferência manual ou no faturamento.
- **Verificação adversarial:** Conferido no HEAD: sync-quote-bitrix/index.ts:272-276 filtra por bitrix_product_id e so emite `log.warn("items_excluded_no_bitrix_id")`; 285-287 descarta offer_id invalido com warn; 296-299 descarta quantity invalida com warn; o erro so sobe quando TODOS caem (277-280). `products_count` existe apenas no log interno da linha 446, e a resposta da linha 477 e `{ success: true, result }` — sem itemsExcluidos, sem products_count. Tudo como alegado. MA
- **Etapas previstas no plano:** 1

---

## CR-17 — Achados isolados (sem causa raiz compartilhada)

#### F-002 — Editar um template de kit apaga os itens e a personalização do template (items_data e personalization_data enviados fixos e vazios no update)

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** RASTREADO
- **Camada:** INTERFACE / FORMULARIOS, ACOES E ESTADOS
- **Evidência (código de 01/12):**
  - `src/pages/admin/KitTemplatesAdminPage.tsx:81` — `items_data: [],`
  - `src/pages/admin/KitTemplatesAdminPage.tsx:82` — `personalization_data: {},`
  - `src/hooks/useAdminKitTemplates.ts:38` — `.update(payload as never)`
- **Causa raiz:** handleSave monta o payload com items_data: [] e personalization_data: {} em hardcode, sem distinguir criação de edição. O hook useAdminKitTemplates faz .update(payload) com esse mesmo objeto, então as duas colunas são sobrescritas com vazio em qualquer edição — inclusive uma que só mude o nome, a cor ou o preço. O clone (useKitTemplates.ts:63) copia items_data para custom_kits, mas total_price continua com o valor an
- **Impacto no negócio:** Depois de qualquer edição de um template, o kit sugerido fica sem nenhum item; o vendedor que clonar recebe uma caixa vazia já precificada com o valor cheio do kit original. A composição original é perdida sem aviso e sem como desfazer.
- **Verificação adversarial:** Conferido no HEAD. src/pages/admin/KitTemplatesAdminPage.tsx:69-84 continua montando um payload unico com items_data: [] (:81) e personalization_data: {} (:82) em hardcode, sem distinguir criacao de edicao — openEdit (:63-67) nem le essas duas colunas do template. O hook src/hooks/useAdminKitTemplates.ts:34-39 faz `.update(payload as never).eq('id', id)` quando ha id, entao qualquer edicao (so o nome, a cor ou o preco) sobrescreve as duas colunas
- **Etapas previstas no plano:** 1

#### F-079 — A auditoria de concessão e revogação de papéis engole qualquer falha: a mudança de papel passa, o registro não

- **Severidade:** Media · **Confiança:** hipotese · **Status:** RASTREADO · **precisa de aprovação humana**
- **Camada:** BANCO / FUNÇÕES, TRIGGERS E SECURITY DEFINER
- **Evidência (código de 01/12):**
  - `supabase/migrations/20260426101707_47c20611-2342-44a9-8ad3-981586b226dd.sql:64` — `EXCEPTION WHEN OTHERS THEN   -- nunca bloqueia a operação principal por falha no log   RAISE WARNING 'audit_user_role_changes failed: %', SQLERRM;   R`
  - `supabase/migrations/20260426101707_47c20611-2342-44a9-8ad3-981586b226dd.sql:51` — `INSERT INTO public.admin_audit_log (     user_id, action, resource_type, resource_id, details, source, created_at   ) VALUES (`
- **Causa raiz:** `audit_user_role_changes()` é a trigger que registra em `admin_audit_log` toda concessão, troca e revogação de linha em `user_roles` — a trilha que prova quem virou dev ou admin e quando. O bloco `EXCEPTION WHEN OTHERS` final transforma qualquer erro na gravação (constraint violada, RLS negando o INSERT, coluna removida, tabela cheia) em um `RAISE WARNING` e deixa a operação principal concluir. O resultado é que a es
- **Impacto no negócio:** Se a gravação da auditoria falhar por qualquer motivo, alguém pode ganhar papel de administrador sem que fique registro nenhum de quem concedeu.
- **Verificação adversarial:** Confere e e a definicao vigente. `audit_user_role_changes()` tem uma unica definicao (20260426101707:4-68); depois dela so 20260529192614:24, que faz `ALTER FUNCTION ... SET search_path = public` sem mexer no corpo. O bloco das linhas 64-67 (`EXCEPTION WHEN OTHERS THEN RAISE WARNING ...; RETURN COALESCE(NEW, OLD);`) envolve o INSERT em admin_audit_log das linhas 51-60 e os tres triggers AFTER INSERT/UPDATE/DELETE em public.user_roles (linhas 73-8
- **Etapas previstas no plano:** 1

#### F-091 — sicoob_order_items.order_id é anulável: o item do pedido pode existir sem pedido e não é contado em nenhum total

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** BANCO / INTEGRIDADE, INDICES E SCHEMA
- **Evidência (código de 01/12):**
  - `supabase/migrations/20260502144243_1a4cfdfa-bdfb-4c0d-9a34-8a4d8730d915.sql:19` — `order_id UUID REFERENCES public.sicoob_orders(id) ON DELETE CASCADE,`
  - `src/integrations/supabase/types.ts:10258` — `order_id: string | null`
  - `supabase/migrations/20260927193000_sicoob_cross_cooperative_rls.sql:135` — `CREATE POLICY sicoob_order_items_read_scoped ON public.sicoob_order_items FOR SELECT TO authenticated USING (public.sicoob_current_actor_can_read_orde`
- **Causa raiz:** A coluna ficou sem NOT NULL na criação e nenhuma das 624 migrations a ajustou — nem a baseline de reconciliação 20260915143442, que adicionou oito colunas a essa tabela. Como a policy de leitura é sicoob_current_actor_can_read_order(order_id), uma linha com order_id NULL fica invisível para todos os papéis, mas continua referenciável por sicoob_delivery_allocations.order_item_id, que é NOT NULL.
- **Impacto no negócio:** Um item sem pedido não aparece em nenhuma tela, não entra no total do pedido e não é debitado da verba — mas pode estar amarrado a uma alocação de entrega, produzindo divergência entre o que foi distribuído e o que foi cobrado. Hoje nenhuma policy de escrita direta existe sobre a tabela, então o risco é latente, não ex
- **Verificação adversarial:** Conferido hoje: sicoob_order_items.order_id continua sem NOT NULL na criacao (20260502144243_...:17-19, 'order_id UUID REFERENCES public.sicoob_orders(id) ON DELETE CASCADE') e segue anulavel no schema real — src/integrations/supabase/types.ts:10258 'order_id: string | null', no bloco sicoob_order_items que comeca em 10251. Nenhuma migration posterior ajustou (nao ha SET NOT NULL para a coluna). A consequencia descrita tambem confere: a policy de
- **Etapas previstas no plano:** 1

---

## CR-18 — Achados da própria execução desta auditoria (01/12/2026)

**Causa raiz comum:** verificações de CI que terminam com sucesso sem verificar, artefato medido que
envelhece no repositório e dependência que só instala dentro de um host privado. Todos têm evidência de
comando rodado nesta sessão — ver `02-CENARIOS.md`, Parte A2.

**Ocorrências:** 6 · **pior severidade:** Alta · **IDs:** F-200 a F-205

#### F-200 — Vulnerabilidade crítica na árvore de dependências, que o gate local acusa e o gate do CI não vê

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** EXECUTADO
- **Camada:** Infra e CI
- **Evidência (01/12):** `npm audit --audit-level=high` sai 1 e aponta `cross-spawn` 7.0.0–7.0.6
  (GHSA-ghv9-86vm-4v8m, injeção de comando no Windows ao executar `.bat`), puxada por `eslint@9.39.4`
  (`npm ls cross-spawn`). `node scripts/check-npm-audit.mjs` imprime
  `❌ SECURITY GATE FAILED: 1 critical/high vulnerabilities: cross-spawn (critical)`.
  `npm audit fix --dry-run` não propõe nenhuma troca de pacote.
- **Causa raiz:** o advisory é novo e o range do `eslint` não alcança versão corrigida; a política do
  repositório (`scripts/lib/npm-audit-policy.mjs:4,8`) tem `ALLOWLIST` vazia e `ALLOWED_ADVISORIES` sem
  essa entrada, então o gate bloqueia.
- **Impacto no negócio:** a falha em si só afeta máquina Windows de desenvolvedor, não o portal em
  produção. O que importa é o segundo fato: a verificação de segurança do sistema de entrega **não
  enxerga** essa vulnerabilidade, então ela não serve de proteção — passa verde com uma vulnerabilidade
  crítica na árvore.
- **Correção desta auditoria (01/12, depois do levantamento):** o texto anterior deste achado afirmava
  que o próximo run do CI reprovaria, e **isso estava errado**. Medido no run
  [46667899073](https://github.com/adm01-debug/Brindes_Sicoob_V2/actions/runs/46667899073): o job
  `npm audit — CVE Scan` instalou os mesmos 943 pacotes do mesmo `package-lock.json`
  (`added 943 packages, and audited 946 packages in 10s`) e o gate imprimiu
  `✅ SECURITY GATE PASSED.` 0,7 s depois de `🛡️ SECURITY GATE: Running npm audit...` (14:31:49 →
  14:31:50). Na mesma máquina desta sessão, o mesmo comando sobre o mesmo lockfile devolve
  `{"critical":1,"total":1}`. Os dois checks obrigatórios que chamam esse gate
  (`.github/workflows/ci.yml:76` e `.github/workflows/security.yml:47`) portanto não barram o pacote.
- **Causa da divergência: NÃO VERIFICADO.** Duas hipóteses, nenhuma comprovada: o `cache: 'npm'` do
  `actions/setup-node` restaura um `_cacache` com a resposta de advisories anterior à publicação do
  GHSA, ou o endpoint de advisories responde diferente para o registry que o lockfile fixa
  (`europe-west1-npm.pkg.dev`, 57 entradas). Confirmar exige rodar `npm audit --json` dentro do CI com
  a saída crua publicada como artefato — não foi feito nesta sessão.
- **Etapas previstas no plano:** 2

#### F-201 — `check-security-definer-acl.mjs` termina com sucesso sem auditar nada

- **Severidade:** Média · **Confiança:** confirmado · **Status:** EXECUTADO
- **Camada:** Infra e CI
- **Evidência (01/12):** `node scripts/check-security-definer-acl.mjs` sai **0** imprimindo
  `⚠️ SECURITY DEFINER ACL gate: VITE_SUPABASE_URL/SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são obrigatórios. Execução local ignorada.`
- **Causa raiz:** ausência de credencial é tratada como "ignorar", não como "não verificado".
- **Impacto no negócio:** a conferência de permissão das funções privilegiadas do banco pode nunca ter
  rodado, e ninguém percebe, porque o resultado é sempre "passou".
- **Verificação adversarial:** medido; o mesmo comportamento foi observado em 23/11 e persiste.
- **Etapas previstas no plano:** 1

#### F-202 — Dois checks obrigatórios estão vermelhos na `main` por segredo ausente

- **Severidade:** Alta · **Confiança:** confirmado · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** Infra e CI
- **Evidência (01/12):** `gh api repos/adm01-debug/Brindes_Sicoob_V2/commits/<sha de e70fe6c>/check-runs`
  lista `drift-check` e `performance-audit` com `failure`. No log do job 142444805300:
  `::error::Secret SUPABASE_ACCESS_TOKEN não configurado` e, em seguida, `exit code 1` em
  `scripts/db/check-migration-ledger-drift.mjs`. No job 142281734112:
  `::error::Secrets ausentes:$MISSING. Configure em Settings > Secrets and variables > Actions`.
- **Causa raiz:** os dois workflows dependem de segredo que não existe no repositório, e falham em vez de
  reportar "não verificado".
- **Impacto no negócio:** a verificação que detecta alteração de banco feita fora do processo oficial está
  cega, e a auditoria de desempenho do banco não roda. Mudança aplicada direto no banco passa sem registro.
- **Verificação adversarial:** medido na API do GitHub; os logs nomeiam o segredo exato.
- **Etapas previstas no plano:** 2

#### F-203 — `inventario/estado/rotas.json` está desatualizado há mais de 8 dias

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** EXECUTADO
- **Camada:** Infra e CI
- **Evidência (01/12):** `node scripts/inventario/gerar-rotas.mjs --check` sai 1 com
  `inventario/estado/rotas.json desatualizado: rode node scripts/inventario/gerar-rotas.mjs e commite o resultado.`
  O mesmo comando dava o mesmo resultado em 23/11.
- **Causa raiz:** o artefato é gerado por workflow semanal e nenhum gate de PR exige que ele acompanhe as rotas.
- **Impacto no negócio:** o mapa de telas que os agentes e a documentação usam como referência não
  corresponde ao sistema, o que leva a decisões sobre uma versão que não existe mais.
- **Verificação adversarial:** medido.
- **Etapas previstas no plano:** 1

#### F-204 — O `package-lock.json` exige um registry privado para instalar

- **Severidade:** Média · **Confiança:** confirmado · **Status:** EXECUTADO · **precisa de aprovação humana**
- **Camada:** Infra e CI
- **Evidência (01/12 e 23/11):** 57 entradas do `package-lock.json` resolvem em
  `europe-west1-npm.pkg.dev/lovable-core-prod/sandbox-npm-cache`. Nesta sessão o `npm ci` ficou em retry
  infinito com `http fetch GET 403 https://europe-west1-npm.pkg.dev/...` até esse host ser liberado no
  proxy; `--replace-registry-host=always` não resolve (gera
  `npm error 404 'stack-utils@https://registry.npmjs.org/lovable-core-prod/sandbox-npm-cache/...'`), e
  `npm install --no-package-lock` quebra com `Cannot read properties of null (reading 'edgesOut')`
  por causa de `overrides` + dependências `file:vendor/*`.
- **Causa raiz:** o lockfile foi gerado dentro do ambiente da Lovable e manteve as URLs daquele cache.
- **Impacto no negócio:** quem não estiver dentro daquele ambiente — um agente, um novo desenvolvedor, um
  runner diferente — não consegue instalar o projeto; e se aquele host sair do ar ou mudar de política, o
  projeto para de instalar em qualquer lugar.
- **Verificação adversarial:** a auditoria interna de 28/11 classificou isto como **refutado**
  ("o CI instala normalmente; é só risco de disponibilidade"). No CI realmente instala. Esta auditoria
  mediu o outro lado: fora daquele host o `npm ci` **não completa**, e foi preciso alterar a rede do
  ambiente para concluir. O achado é real, com o escopo corrigido: afeta ambientes externos, não o CI.
- **Etapas previstas no plano:** 2

#### F-205 — O gate de lint é diferencial e não barra erro que já esteja na `main`

- **Severidade:** Baixa · **Confiança:** confirmado · **Status:** EXECUTADO
- **Camada:** Infra e CI
- **Evidência:** em 23/11, `npx eslint src` acusava `error complexity 13` em
  `src/components/sicoob/orders/OrderInvoicesTab.tsx:19` enquanto
  `node scripts/check-eslint-baseline.mjs` saía **0**, imprimindo "ESLint gate — 1 erro(s) globais" e
  "✅ Nenhuma regressão de lint nos arquivos alterados"; `.eslint-baseline.json` declarava
  `"totalErrors": 0`. O erro específico foi corrigido no PR #404 e hoje `eslint src` sai 0, mas o
  mecanismo continua o mesmo (`scripts/check-eslint-baseline.mjs:36,79`): um erro que entre pela `main`
  sem passar por PR não é barrado, e o arquivo de baseline continua afirmando zero sem conferir.
- **Causa raiz:** o gate compara só os arquivos alterados contra a referência, e o baseline é um número
  gravado, não medido no momento do check.
- **Impacto no negócio:** a afirmação de que "a dívida de lint está em zero" não é garantida por nenhuma
  verificação; é uma convenção.
- **Verificação adversarial:** medido nas duas datas. A ocorrência concreta caiu; o mecanismo permanece.
- **Etapas previstas no plano:** 1

---

## Achados que caíram na verificação

Registrados para que o executor não os reabra. 21 deles foram corrigidos pelo próprio time entre 23/11 e 01/12.

| ID | Achado | Por que caiu | Evidência |
|---|---|---|---|
| F-003 | Tela do pedido decide aprovação com a alçada do PA do usuário no mês corrente, enquanto o  | já corrigido | Corrigido pelo commit ee56b7f, "fix: verba e alcada usam a competencia do pedido (SIC-028)" (#469), que esta entre 54e7819 e HEAD. No codigo de hoje src/pages/sicoob/orders/OrderDetailPage.tsx:64 cham |
| F-004 | "Solicitar Aumento de Verba" grava um pedido que ninguém consegue aprovar nem rejeitar, e  | já corrigido | Corrigido por duas migrations que entraram depois de 54e7819. supabase/migrations/20261126121000_limit_increase_decision.sql cria public.can_decide_limit_increase (:20) e public.decide_limit_increase_ |
| F-008 | Alçada individual igual a zero não tira a autonomia do usuário: o código cai na alçada do  | já corrigido | Corrigido no intervalo. `git diff 54e7819..HEAD -- src/hooks/admin/useApprovalThreshold.ts` mostra a troca exata: `-  return profileThreshold // budgetThreshold // 0;` / `+  return budgetThreshold ??  |
| F-016 | A tela de verba do PA (/pa/verba) não tem nenhuma entrada na UI, e o único botão que levar | já corrigido | Corrigido pelo commit 1883301 ("feat: teto da cooperativa passa a valer no banco e ganha tela (DB-19) (#473)"). O diff 54e7819..HEAD em src/pages/sicoob/PADashboardPage.tsx mostra exatamente a troca a |
| F-018 | /admin/conexoes/status monta a mesma página de /admin/conexoes; a tela de status dedicada  | já corrigido | A pagina orfa nao existe mais: `ls src/pages/admin/AdminConexoesStatusPage.tsx` da "No such file or directory" e `find src -iname "*ConexoesStatus*"` nao retorna nada. O commit ccb8551 ("chore: remove |
| F-031 | A alçada exibida no pedido não é a alçada usada na decisão, e o limite consultado é sempre | já corrigido | Corrigido pelo commit ee56b7f "fix: verba e alcada usam a competencia do pedido (SIC-028) (#469)", o unico toque no arquivo depois de 54e7819. Li o src/hooks/admin/useApprovalThreshold.ts atual e as D |
| F-037 | A alcada que a tela usa nao e a alcada que o banco cobra: front le o PA e o mes do ATOR (e | já corrigido | As tres divergencias citadas foram corrigidas pelo commit ee56b7f ("fix: verba e alcada usam a competencia do pedido (SIC-028)", #469), unico commit no arquivo entre 54e7819 e HEAD. (1) O hook agora r |
| F-039 | "Alterar Papel" no admin Sicoob nao altera papel nenhum: grava profiles.role com nomes for | já corrigido | Corrigido pelo commit 5321aef ("fix: aba de vinculos passa a conceder o papel real em user_roles (SIC-010)", #464). O trecho citado (update direto em profiles com `updates.role = role`) nao existe mai |
| F-042 | Escalacao a Diretoria nao tem criterio de valor em camada nenhuma; a regra 1,5x da alcada  | já corrigido | O código morto citado não existe mais. `src/hooks/usePaBudget.ts` hoje tem 131 linhas e o arquivo inteiro não contém `requiresBoardApproval` nem `isBoardApprovalRequired`: o retorno do hook (linhas 11 |
| F-044 | Escopo de pedido no front filtra por papeis que nao existem ('gestor_pa', 'gestor_singular | já corrigido | Os três trechos citados foram corrigidos. (1) `applyProfileScope` não existe mais em `src/services/sicoob/orderService.ts` — grep por `gestor_pa`, `gestor_singular`, `applyProfileScope` e `profile?.ro |
| F-048 | quote-sync não autentica nada: qualquer requisição dispara o envio de orçamentos (com PII  | já corrigido | Corrigido pelo commit 9ecd06e ('fix(edges): fecha as 4 funcoes que aceitavam chamada anonima (#508)', 29/11/2026), posterior ao levantamento. No codigo de hoje, quote-sync/index.ts:16 define `const QU |
| F-051 | admin-audit-hook deixa qualquer usuário logado forjar linhas do log de auditoria, e a cade | proteção existente | A premissa de RLS do achado nao confere. A migration citada (supabase/migrations/20260515134847:12) e desfeita 31 segundos depois: supabase/migrations/20260515134918_ed1e89e6-041a-4c22-9dbe-03d0d8401f |
| F-052 | O gate de CI e o teste de bypass só verificam enforcement das categorias supervisor e dev  | já corrigido | A parte com dentes do achado foi fechada entre 22/11 e hoje pelo commit 9ecd06e ("fix(edges): fecha as 4 funcoes que aceitavam chamada anonima (#508)"). scripts/check-edge-authorization.mjs ganhou a s |
| F-055 | quote-sync grava e exporta orçamentos sem nenhuma verificação de autorização no handler | já corrigido | O handler hoje nao executa mais nada antes de responder 410. `supabase/functions/quote-sync/index.ts:16` define `const QUOTE_SYNC_DISABLED = true;` e as linhas 115-121 devolvem `{error:"endpoint_desat |
| F-056 | quote-sync marca o orçamento como sincronizado e responde 200 "synced successfully" mesmo  | já corrigido | Mesmo motivo do 55: o caminho que produzia o falso sucesso esta morto. O `case "sync_quote"` com o `await sendToSalesPro(quoteData); await updateCRMSyncStatus(...)` e o `message: "Quote synced success |
| F-059 | secure-upload grava no storage sem validar tamanho, MIME ou extensão do multipart | proteção existente | A parte factual confere — `grep -nE "size/MAX/limit/allow/mime/extens" supabase/functions/secure-upload/index.ts` nao retorna nenhuma linha, a unica checagem e `if (!file)` (linha 63), `file.arrayBuff |
| F-061 | kit-ai-builder é um endpoint de IA sem autenticação, sem validação de schema e sem rate li | já corrigido | Li supabase/functions/kit-ai-builder/index.ts inteiro no HEAD: a linha 23 e `const auth = await authenticateRequest(req);` ANTES de ler o body (commit 9ecd06e, "fecha as 4 funcoes que aceitavam chamad |
| F-072 | 9 partições de admin_audit_log foram criadas sem ENABLE ROW LEVEL SECURITY e a correção re | já corrigido | No banco oficial as 19 particoes estao com RLS ligada e 2 policies cada. inventario/estado/banco.json (medido_em 2026-11-30T10:44:43Z, projeto cfmzkthhgliqelozlmwu) lista admin_audit_log_default, _y20 |
| F-074 | 170 policies em 96 tabelas vivas usam has_role(...,'admin') direto em vez do helper semânt | genérico demais | Duas partes do achado nao se sustentam. (1) A parte factual: a regra do AGENTS.md entrou em 19/11/2026 (git log -S 'helper semantico' -- AGENTS.md -> commit 116bb44, 2026-11-19), e as migrations citad |
| F-075 | Buckets legados art-files e signatures continuam públicos e com policies sem escopo de don | não se aplica | Os buckets `art-files` e `signatures` nao existem no projeto oficial. scripts/db/.inventory-cache.json (listagem ao vivo do Storage de cfmzkthhgliqelozlmwu, 2026-11-27T12:50:00Z) traz os 14 buckets ex |
| F-078 | A alçada que o front usa para decidir se precisa de aprovação não é a que o banco cobra: f | já corrigido | Corrigido em ee56b7f ('fix: verba e alcada usam a competencia do pedido (SIC-028)', PR #469), depois do commit auditado. Li src/hooks/admin/useApprovalThreshold.ts no HEAD: (a) FONTE invertida — linha |
| F-080 | O gate de CI de SECURITY DEFINER não audita o papel authenticated, justo o papel que toda  | proteção existente | O trecho confere (a definicao vigente de `audit_security_definer_acl()` e 20261118130000:13-59 e tem exatamente tres ramos: PUBLIC com EXECUTE, anon fora da allowlist e `authenticated` SO em funcao de |
| F-081 | Trigger trigger_log_price continua em products gravando numa tabela que foi derrubada | não se aplica | A tabela em que o trigger estaria pendurado nao existe no projeto oficial. inventario/estado/banco.json (medido_em 2026-11-30T10:44:43Z, projeto cfmzkthhgliqelozlmwu, 244 tabelas em public) nao lista  |
| F-094 | Seis Edge Functions acionadas por pg_cron estão fora da allowlist do único deploy autoriza | já corrigido | A allowlist de deploy-sicoob-functions.yml:42-69 hoje tem 28 nomes e inclui TODAS as funcoes chamadas por pg_cron. Levantei as funcoes invocadas nas migrations (`grep -rn 'functions/v1/' supabase/migr |
| F-098 | O gate anti-demonstração do ci.yml é tautológico: o build que ele inspeciona já remove as  | não se aplica | O arranjo descrito existe (hoje em .github/workflows/ci.yml:174-187, sem VITE_ENABLE_DEMO_PAGES; vite.config.ts:27-30 injeta __ENABLE_DEMO_PAGES__ como literal; src/routes/config/public.ts:10-19 guard |
| F-105 | Orçamento é marcado como sincronizado mesmo quando o n8n/SalesPro não recebeu nada | já corrigido | O caminho principal do achado morreu depois do commit auditado. Em supabase/functions/quote-sync/index.ts:16 há `const QUOTE_SYNC_DISABLED = true;` e o handler devolve 410 "endpoint_desativado" antes  |
| F-106 | Qualquer usuário logado manda e-mail com a marca Sicoob para qualquer endereço, com link q | já corrigido | Corrigido pelo commit a8dad98 ("fix: servidor resolve destinatario do email transacional", #411), que está em 54e7819..HEAD e tocou os dois arquivos citados. No HEAD, supabase/functions/send-transacti |
| F-118 | send-transactional-email: qualquer usuario autenticado dispara e-mail com a marca Sicoob p | já corrigido | Corrigido no intervalo. `git log 54e7819..HEAD -- supabase/functions/send-transactional-email/` aponta a8dad98 (23/11/2026, 'fix: servidor resolve destinatario do email transacional', PR #411) e o ind |
| F-119 | Chave anon comitada em duas migrations de cron, apontando para projeto Supabase legado (nm | não se aplica | O texto continua nos arquivos — decodifiquei os dois JWTs sem exibir valor e as claims sao role=anon, ref=nmojwpihnslkssljowjh, iss=supabase, exp=2088153428 (20260424154125:15-19 e 20260429163414_sche |
| F-123 | Catálogo só manda is_active e busca ao banco: os outros 10 filtros rodam no navegador e ob | trecho não confere | A premissa central do achado nao se sustenta no codigo de hoje. (1) 'Os outros 10 filtros rodam no navegador' e falso: categoria, cor, material, tag, tecnica, tamanho, ramo/segmento de atividade, mark |
| F-134 | No Kanban de pedidos, mover um pedido de coluna e impossivel no celular e no teclado: a al | proteção existente | A parte tecnica confere no HEAD (o arquivo nao mudou desde 54e7819: git log 54e7819..HEAD -- src/pages/sicoob/orders/OrdersKanbanPage.tsx nao retorna commit): linha 285 registra so PointerSensor, sem  |
