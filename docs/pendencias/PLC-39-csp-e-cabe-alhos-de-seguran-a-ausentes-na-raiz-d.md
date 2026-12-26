# PLC-39 — CSP e cabeçalhos de segurança ausentes na raiz do domínio publicado

- Origem: D. Observabilidade e segurança de borda (Planos de melhorias e correções)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: proteção real confirmada em produção; só falta decidir CSP com nonce
  (`script-src` ainda usa `unsafe-inline`, decisão de arquitetura, não bug).

## Estado real conferido (09/12/2026)

PARCIAL — a verificação "não verificada" desta ficha foi feita: `curl -sI
https://brindes-sicoob-v2.vercel.app/` confirma ao vivo `content-security-policy` (com `frame-ancestors
'self'`), `strict-transport-security` (`max-age=63072000; includeSubDomains; preload`) e
`x-content-type-options: nosniff` na raiz publicada de verdade — não é só configuração em arquivo.

## O que falta (auditoria)

decidir CSP com nonce (hoje `script-src` usa `unsafe-inline`) — decisão de arquitetura/segurança, não
bug de configuração.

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
- PARCIAL em 09/12/2026: confirmado ao vivo em produção; só falta decisão sobre nonce.

## Remedição 2026-12-17 (verificação própria)

A raiz **publicada** foi medida por `curl`, não inferida de arquivo:

```
$ curl -D - -o /dev/null https://brindes-sicoob-v2.vercel.app/
HTTP/2 200
content-security-policy: default-src 'self'; script-src 'self' 'unsafe-inline' ... upgrade-insecure-requests
referrer-policy: strict-origin-when-cross-origin
strict-transport-security: max-age=63072000; includeSubDomains; preload
x-content-type-options: nosniff
```

`vercel.json` tem regra explícita para `/(.*)` (`:14`) **e** para `/` (`:57`), e `public/_headers` cobre `/*`. A lacuna real era outra: `scripts/verify-csp-producao.mjs` existia **sem nenhum chamador em CI**, então uma regressão de CSP passava sem alarme. Passou a rodar no cron diário `edge-published-drift.yml`. Execução local do próprio script confirmada: `CSP de https://brindes-sicoob-v2.vercel.app/ identica a do vercel.json`, exit 0 — o cron não nasce vermelho. (pós-deploy, quando comparar produção com `vercel.json` é a pergunta certa).

CSP com `nonce` não se aplica: o portal é SPA estática (`script-src 'unsafe-inline'`), não há render por requisição para injetar nonce. Trocar por hash exigiria build com CSP por release — decisão de arquitetura, não pendência deste item.

## Decisão do nonce e fechamento (2026-12-26)

**Nonce foi descartado por ser tecnicamente impossível aqui.** A CSP é estática (`vercel.json` + 
`public/_headers`), e nonce só funciona se mudar a cada resposta — exige um servidor montando o header,
o que a Vercel com JSON estático não faz. Implementar "nonce" fixo daria falsa sensação de segurança
(ele vira `'unsafe-inline'` disfarçado).

**O que foi feito:** o `'unsafe-inline'` em `script-src` existia por um motivo concreto — dois scripts
inline no `index.html` (config de runtime + remoção do splash). Foram extraídos para
`public/runtime-config.js` e `public/splash.js`, servidos da própria origem. Com isso o `script-src` passou
a `'self' https://*.lovable.app https://*.lovableproject.com https://cdn.gpteng.co https://challenges.cloudflare.com`,
sem `'unsafe-inline'`, em **todas** as três ocorrências (2 em `vercel.json`, 1 em `public/_headers`).

**Evidência:** `npx vite build` → `dist/index.html` com **0** tags `<script>` sem `src`, e
`dist/runtime-config.js` (1353 bytes) + `dist/splash.js` (273 bytes) presentes. Teste
`tests/security/csp-sem-unsafe-inline-de-script.test.ts` → **5/5**. Prova negativa: reintroduzindo o
`'unsafe-inline'` e um script inline, **2 falhas**. Restaurado → 5/5.

**Residual (registrado, não silencioso):**
- `style-src` continua com `'unsafe-inline'` — Tailwind/shadcn injetam estilo inline; risco bem menor que
  script (não executa código) e tirar exigiria refatorar todo o tema.
- `cdn.gpteng.co` segue liberado; não há referência a ele no código (é resíduo do gerador Lovable) e tirá-lo
  pode quebrar alguma tela ainda não coberta. Fica como item próprio.
- **Não verificado em produção**: a mudança só vale depois do deploy da Vercel.
