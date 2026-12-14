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

- NAO INICIADO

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
