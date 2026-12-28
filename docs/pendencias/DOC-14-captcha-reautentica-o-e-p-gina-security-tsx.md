# DOC-14 — CAPTCHA, reautenticação e página `Security.tsx`

- Origem: Tema B — docs/FUNCIONALIDADES_E_FERRAMENTAS.md (inventário) (Documentação funcional)
- Status auditoria: PARCIAL | Prioridade: P3 | Esforco: M
- Impacto no negocio: login mais exposto a robôs de força bruta, com mitigação parcial por rate-limit.

## Estado real conferido


## O que falta (auditoria)

CAPTCHA no login e na redefinição de senha, e reautenticação para ações sensíveis do usuário comum (ou retirar do inventário).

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

- **PRONTO** (2026-12-25) — a parte de código está implementada; CAPTCHA segue BLOQUEADA_EXTERNA.

### Reautenticação (implementada)

A auditoria dizia que `useReauthentication.ts` foi "nome inventado". Parte certo: nunca existiu. Foi escrito agora.

| Peça | Onde | O que faz |
|---|---|---|
| Regra | `src/lib/security/reauth.ts` | Janela de 5 min (`REAUTH_JANELA_MS`), 5 tentativas antes de bloquear 5 min, funções puras testáveis |
| Hook | `src/hooks/useReauthentication.ts` | `pedir(email)` devolve `true` sem perguntar dentro da janela; fora dela abre o diálogo |
| Diálogo | `src/components/security/ReauthDialog.tsx` | Pede a senha, mostra erro sem revelar a senha, conta o bloqueio |
| Prova | `supabase.auth.signInWithPassword` | Única forma que o servidor aceita como "é você mesmo agora" |

Ações sensíveis protegidas:

| Ação | Arquivo |
|---|---|
| Encerrar outras sessões / todas | `ActiveSessionsCard.tsx` |
| Remover passkey | `PasskeyManager.tsx` |
| Excluir IP permitido | `IPRestrictionManager.tsx` |
| Trocar a senha | `MeuPerfilPage.tsx` (`PasswordCard`) |

**Trocar senha exige a senha atual.** O Supabase não tem "trocar informando a atual"; a alternativa
oficial é o link por e-mail (`resetPasswordForEmail` com `redirectTo: /reset-password`), que virou o botão
"Enviar link para criar nova senha" ao lado do formulário. A mensagem não revela se o e-mail existe.
Antes, uma sessão aberta em notebook destravado trocava a senha e tomava a conta.

### CAPTCHA (não implementado — bloqueado na plataforma)

Precisa de Turnstile + configuração no painel do Supabase Auth, que não é código deste repositório.
Não adiantei porque sem a chave no painel o `captchaToken` enviado pelo cliente faz o login FALHAR
(Supabase rejeita token quando a proteção está desligada no projeto) — implementar agora quebraria o login
de todo mundo. Mitigação em vigor: rate-limit por e-mail no `AuthContext` (5 tentativas, bloqueio com
mensagem ao usuário).

## Verificação

- `npx tsc --noEmit -p tsconfig.app.json` — limpo
- `npx eslint` nos arquivos tocados — 0 erros (só `max-lines-per-function`, norma do repo)
- `npx vitest run tests/lib/security tests/services/` — **201 testes, 30 arquivos, todos passando**
- `node scripts/check-route-ref-usage.mjs` — 202 arquivos, nenhum achado
- **NÃO VERIFICADO:** o fluxo real de login dentro do diálogo não foi exercitado contra o Supabase (sem credencial nesta sessão)

## Remedição 2026-12-17 (verificação própria)

**Implementado** (não constava no item):

- encerrar sessões de outros aparelhos ou todas — `src/components/security/ActiveSessionsCard.tsx`, renderizado em
  `src/pages/MeuPerfilPage.tsx:489`; usa `supabase.auth.signOut({ scope })` (`others` / `global`);
- Central de Segurança da própria conta em `/seguranca` (`src/App.tsx:126` → `MinhaSegurancaPage.tsx` →
  `SecuritySettings` → `SecurityDashboard`), que cobre senha com MFA, IPs permitidos e passkeys.

**Não implementado, medido por comando:**

- CAPTCHA: `git grep -i captcha -- src` devolve **zero** resultados. O inventário
  (`docs/FUNCIONALIDADES_E_FERRAMENTAS.md`) citava `src/hooks/useCaptcha.ts`, que **nunca existiu em nenhuma das
  25 refs remotas** — era nome inventado, não trabalho perdido;
- reautenticação: `src/hooks/useReauthentication.ts` está na mesma situação (zero ocorrências de código, só
  comentários) — nenhum fluxo pede a senha de novo antes de ação sensível;
- `src/pages/Security.tsx`: não existe; a tela real é `src/pages/MinhaSegurancaPage.tsx` (ADM-21).

**Decisão pendente do dono:** CAPTCHA no login precisa de Turnstile + configuração no painel do Supabase Auth
(plataforma). Reautenticação é código, mas exige definir quais ações do usuário comum a exigem (trocar senha,
desativar MFA, encerrar sessões, alterar IPs permitidos). Sem essa lista, implementar é adivinhar UX em tela de
produção.
