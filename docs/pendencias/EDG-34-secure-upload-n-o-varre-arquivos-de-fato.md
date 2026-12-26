# EDG-34 — `secure-upload` não varre arquivos de fato

- Origem: Segurança / auth (Edge Functions e integrações)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: M
- Impacto no negocio: imagens e artes enviadas por usuários podem carregar malware sem detecção.

## Estado real conferido

O `secure-upload` consultava o VirusTotal **apenas pelo hash** e tratava `404` (arquivo que o
serviço nunca viu) como `"Arquivo novo no VirusTotal (análise pendente). Permitido upload inicial."`
— sem submeter o arquivo e sem voltar depois. Como **peça de arte é sempre arquivo novo**, na prática
não havia proteção alguma. Pior: sem `VIRUSTOTAL_API_KEY` o bloco `if (vtApiKey)` inteiro era pulado
e o arquivo ia para o bucket `verified` sem uma única checagem.

## O que foi feito

### 1. Arquivo novo é submetido, não liberado — `supabase/functions/secure-upload/index.ts`
- Novo `submeterParaAnalise(vtApiKey, fileBuffer, fileName, mimeType)`: `POST` em
  `https://www.virustotal.com/api/v3/files` com `x-apikey`, `FormData` e timeout de 20 s; devolve
  `{ analise: { analysis_id, status }, motivo }`.
- No ramo `vtRes.status === 404`: `await submeterParaAnalise(...)`, `scanDetails.analise_pendente = true`
  e `scanDetails.analysis_id = analise.analysis_id` (antes o id do envio era descartado).
- Frase que liberava o arquivo (`Permitido upload inicial`) removida.

### 2. Sem scanner, upload recusado (fail-closed) — mesmo arquivo
- Novo bloco `if (!vtApiKey)`: loga `security_check_unavailable`, grava `file_scan_logs` com
  `status_code: 403` e razão `Scanner de arquivos indisponível: upload recusado`, e responde 403.
- Antes o upload passava sem varredura.

### 3. A análise pendente é fechada — `supabase/functions/recheck-file-scans/index.ts` (novo)
- Worker chamado por cron: lista `file_scan_logs` com `analise_pendente = true` (lote de 25),
  consulta `/analyses/<id>` e decide:
  - **limpo** → limpa a marca, `status_code = 200`;
  - **detectado** (`malicious > 0 || suspicious > 0`) → move o arquivo para `quarantine/<path>`,
    `status_code = 451` e limpa a marca. Se o move falhar, **não** marca como limpo;
  - **ainda em análise** → segue pendente;
  - **erro/timeout da API** → segue pendente, contabilizado em `erros`;
  - **mais de 24 h ou sem id** → marca `analise_expirada` e para de varrer.
- Autenticação por `requireInternalService` (segredo `x-sicoob-internal-secret`), igual aos demais
  workers. Sem `VIRUSTOTAL_API_KEY` responde 503 sem processar.

### 4. Publicação e autorização
- `_shared/edge-authz-manifest.ts`: `category: "service"`, `enforcedBy: "custom"`,
  `skipAnonBypassTest: true`.
- `scripts/ci/verify-supabase-functions-published.mjs`: `recheck-file-scans` entra na fonte única.
- `.github/workflows/deploy-sicoob-functions.yml`: entra na lista de deploy (o teste de paridade
  `tests/scripts/edge-deploy-lista-do-manifesto.test.ts` falha se as duas listas divergirem).

### 5. Migration — `supabase/migrations/20270102090000_edg34_rechecar_analise_de_arquivo.sql`
- Índice parcial `idx_file_scan_logs_analise_pendente` em `(created_at)` com
  `WHERE scan_result ->> 'analise_pendente' = 'true'`.
- `dispatch_recheck_file_scans()` (`SECURITY DEFINER`, `search_path` fixo) + `cron.schedule`
  `recheck-file-scans` a cada 15 min, mesmo padrão do `inbound-processor` (URL e segredo do Vault,
  `REVOKE` de `PUBLIC/anon/authenticated`, `GRANT` só para `service_role`).

## Evidência de verificação

- `tests/edge-functions/secure-upload-submeter-analise.test.ts` — **4/4**. Prova negativa: trocando
  a mensagem de recusa e `analise_pendente = true → false`, **1 falha**.
- `tests/edge-functions/recheck-file-scans.test.ts` — **6/6**: varre só os pendentes, consulta pelo
  `analysis_id`, detectado vai para quarentena com 451, erro não limpa a pendência, análise vencida
  não é varrida para sempre, cron e índice presentes.
- `npx vitest run tests/edge-functions/ tests/scripts/edge-deploy-lista-do-manifesto.test.ts` →
  **57 arquivos, 510 testes, todos verdes**.
- `check-edge-allowlist-coverage.mjs` → 101 publicáveis, 0 invocadas pelo front sem caminho de
  publicação. `actionlint` no workflow alterado → limpo. `tsc --noEmit` → limpo.

## Residual (declarado, não escondido)

- **A chave precisa existir em produção.** `docs/secrets.md:80` marca `VIRUSTOTAL_API_KEY` como
  ⚠️ NÃO VERIFICADO. Com o fail-closed, **sem a chave todo upload de arte é recusado** — é a postura
  correta, mas é mudança de comportamento que o dono precisa saber antes de aplicar a migration.
- A rechecagem roda a cada 15 min com lote de 25; pico acima disso atrasa, não perde (o índice
  cobre a fila e nada é descartado).
- `check-secrets-inventory.mjs` acusa `TWILIO_*` sem documentação — **herdado** (aparece igual na
  árvore limpa), fora do escopo desta ficha.

## Achado irmão
`EDG-28` compartilha o mesmo scanner; conferir lá se o outro ponto de upload também passou a exigir
varredura.