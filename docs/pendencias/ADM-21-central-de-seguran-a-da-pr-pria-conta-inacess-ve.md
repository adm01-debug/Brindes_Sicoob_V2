# ADM-21 — Central de segurança da própria conta inacessível para usuários comuns

- Origem: Usuários, papéis e segurança (Admin, BI e IA)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: vendedores e gerentes não conseguem ativar 2FA, ver dispositivos nem histórico de login próprios.

## Estado real conferido

RESOLVIDO: Aba "Chaves MCP" com `<McpKeysList />` publicada em `src/pages/admin/AdminSegurancaPage.tsx`; a rota `/admin/seguranca/chaves` deixou de estar orfa. PR #503.

NAO IMPLEMENTADO

## O que falta (auditoria)

rota `/minha-conta` ou `/seguranca` sob `ProtectedRoute`.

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

- PRONTO (23/12/2026). **Resolvido depois da auditoria.**

| Peca | Evidencia |
|---|---|
| Rota do usuario comum | `src/App.tsx:130` — `<Route path="/seguranca" element={<MinhaSegurancaPage />} />` |
| Atalho no menu do avatar | `src/components/layout/Header.tsx:132` — item "Seguranca" -> `navigate('/seguranca')` |
| Central do admin (continua existindo) | `src/routes/config/dev.ts:19-20` e `:72-73` — `/admin/seguranca` e `/admin/seguranca/chaves` |

O que a ficha pedia — "rota `/minha-conta` ou `/seguranca` sob `ProtectedRoute`" — existe com o nome
`/seguranca`. O usuario comum chega la pelo menu do proprio avatar, sem precisar ser admin.
A aba "Chaves MCP" (`<McpKeysList />`) continua em `/admin/seguranca/chaves`, restrita a admin/dev, que e
o correto: chave MCP e credencial de servico, nao de usuario final.
