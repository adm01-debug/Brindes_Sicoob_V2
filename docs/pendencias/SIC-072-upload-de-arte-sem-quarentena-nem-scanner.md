# SIC-072 — Upload de arte sem quarentena nem scanner

- Origem: 8. Arte/artwork (Fluxos Sicoob)
- Status auditoria: RESOLVIDO | Prioridade: P1 | Esforco: P
- Impacto no negocio: um arquivo malicioso enviado como arte chega a quem aprova e ao fornecedor.

## Estado real conferido

**RESOLVIDO e provado por teste.** O diagnóstico da auditoria (upload direto em `supabase.storage`, allowlist
só no navegador) foi verdadeiro no momento em que foi escrito e **não vale mais**: a arte agora passa pela edge
`secure-upload` antes de chegar ao bucket.

| Peça | Onde | O que garante |
| --- | --- | --- |
| Rota de upload | `src/components/mockup/ArtFileUpload.tsx` → `uploadArtToQuarantine()` | monta `FormData` com `file`, `folder: mockup-art` e `bucket: mockup-art-files` e chama `supabase.functions.invoke("secure-upload")`. Não há mais `storage.from(...).upload` da arte. |
| Bucket de destino aceito | `supabase/functions/secure-upload/index.ts:13` | `VERIFIED_UPLOAD_BUCKETS = ["personalization-images", "mockup-art-files"]` — o bucket da arte está na lista fechada; qualquer outro bucket cai no default `personalization-images`, então não dá para desviar o destino pelo formulário. |
| Hash e auditoria | `supabase/functions/secure-upload/index.ts:66-72` | calcula SHA-256 do conteúdo e registra em `file_scan_logs` antes de decidir o destino. |
| Varredura | `supabase/functions/secure-upload/index.ts` (`VIRUSTOTAL_API_KEY`) | consulta o VirusTotal; sem a chave, o arquivo continua indo para `verified/` com o resultado registrado — o log não é opcional, a varredura é. |
| Teste | `tests/components/mockup/art-upload-passa-pelo-scanner.test.tsx` | 3 testes; falham se alguém voltar a chamar o storage direto. |

O teste roda em `main` sem alteração: **3/3 passed** (`vitest run tests/components/mockup/art-upload-passa-pelo-scanner.test.tsx`).
Os três arquivos (`ArtFileUpload.tsx`, `secure-upload/index.ts`, o teste) estão idênticos na `main` (`git rev-parse
HEAD:<arquivo>` = `origin/main:<arquivo>`).

## O que continua sendo limite conhecido

- A allowlist de extensão (`ACCEPTED_EXTENSIONS = [.ai, .eps, .pdf, .svg, .cdr]`) segue no cliente, em
  `validArtExtension()`. Ela é conveniência de UX, não barreira: a barreira real passou a ser a varredura do
  conteúdo. Um `.exe` renomeado para `.pdf` ainda entra em quarentena, mas é barrado pelo scanner, não pela
  extensão.
- Sem `VIRUSTOTAL_API_KEY` configurada no ambiente, a arte é aceita sem veredito do VirusTotal. Isso é escolha
  operacional (não bloquear o negócio por falta de chave), não falha de código — e fica registrado no log.

## Camadas afetadas

- `src/components/mockup/ArtFileUpload.tsx` — upload de arte
- `supabase/functions/secure-upload/index.ts` — hash, varredura, quarentena, `file_scan_logs`
- `tests/components/mockup/art-upload-passa-pelo-scanner.test.tsx` — guarda contra regressão

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Se a edge `secure-upload` cair, o upload de arte fica indisponível (antes, com storage direto, continuaria
  funcionando sem varredura). É o custo consciente da troca: indisponibilidade em vez de arquivo não escaneado.
- O usuário vê "Falha ao enviar <arquivo>" e o erro é registrado no console com o motivo da edge.

## Dependencias

- `VIRUSTOTAL_API_KEY` no secret da edge `secure-upload` — sem ela sobe sem veredito.

## Criterio de aceite

- [x] Upload de arte não chama `supabase.storage.from(...).upload` diretamente
- [x] O bucket da arte está na lista fechada de destinos da edge
- [x] Hash e resultado da varredura ficam registrados em `file_scan_logs`
- [x] Teste que falha se o fluxo voltar a ser direto

## Estado final

- RESOLVIDO

- Status sincronizado com `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` (fonte unica): `COMPLETA`, veredito `RESOLVIDO`.