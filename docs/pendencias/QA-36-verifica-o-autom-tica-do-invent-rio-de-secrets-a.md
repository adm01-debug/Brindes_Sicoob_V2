# QA-36 — Verificação automática do inventário de secrets ("a criar") e documento desatualizado

- Origem: G. Segurança (gitleaks / CodeQL / audit / dependabot / compliance) (Testes, CI e infraestrutura)
- Status auditoria: PRONTO | Prioridade: P2 | Esforco: P
- Impacto no negocio: integrações quebram por segredo ausente e só se descobre lendo log de produção.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

o script e a reconciliação do documento com a API.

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

---

## Fechamento (auditoria 2026-12-24)

A ficha dizia "o script e a reconciliação do documento com a API". O script **já existe**
e roda no CI — a ficha e a seção "Como usar isto" do documento ficaram para trás.

| O que a ficha pedia | Estado real |
| --- | --- |
| script de verificação "a criar" | `scripts/check-secrets-inventory.mjs` existe (5,7 KB), com teste em `tests/scripts/secrets-inventory.test.ts` |
| rodando no CI | `.github/workflows/ci.yml:224` — `node scripts/check-secrets-inventory.mjs` |
| documento reconciliado com a realidade | `docs/secrets.md:40` já traz o "Estado medido por ambiente — 14/12/2026" com contagens por escopo |

### O que foi corrigido

A seção "Como usar isto", item 3, ainda dizia "(`scripts/check-secrets-inventory.mjs`, a
criar)" e prometia o que ainda estava por fazer. Passou a afirmar o que existe, com o número
da última execução, e — o mais importante — a declarar o **limite**: o script compara
documentação com código, não documento com valor. Ele não prova que o segredo existe no
dashboard nem que a integração funciona.

### Verificação executada

- `node scripts/check-secrets-inventory.mjs` → exit 0, "50 lidos no codigo, 67 na tabela,
  Inventario consistente"
- `npx vitest run tests/scripts/secrets-inventory.test.ts` → **3/3**

### O que continua NÃO VERIFICADO (registrado no próprio documento)

Segredos de Edge Function e do Vault não são enumeráveis sem Management API token; essa ponta
segue declarada como não verificada em `docs/secrets.md`. Não é lacuna desta ficha — é limite
de acesso, e está escrito onde precisa estar.
