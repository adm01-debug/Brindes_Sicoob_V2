# PLC-39 — CSP e cabeçalhos de segurança ausentes na raiz do domínio publicado

- Origem: D. Observabilidade e segurança de borda (Planos de melhorias e correções)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: P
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
