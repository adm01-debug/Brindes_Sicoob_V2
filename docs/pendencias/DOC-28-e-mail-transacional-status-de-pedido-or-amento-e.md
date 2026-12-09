# DOC-28 — E-mail transacional (status de pedido, orçamento enviado/aprovado)

- Origem: Tema C — docs/NOTIFICATION_SYSTEM.md e e-mail (Documentação funcional)
- Status auditoria: RESOLVIDO | Prioridade: P2 | Esforco: P
- Impacto no negocio: nenhum no código; depende só do secret já rastreado em `docs/secrets.md`.

## Estado real conferido (09/12/2026)

IMPLEMENTADO — mesma evidência de EDG-20 (veja aquele doc para o detalhe completo): fila durável com
recibo via Resend (`deliver.ts`, `providerId` guardado no retorno), sem simulação.

## O que falta (auditoria)

nada de código; ver EDG-20 para o secret pendente de verificação.

## Camadas afetadas

- `supabase/functions/send-transactional-email/`

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- EDG-20

## Criterio de aceite

- ver EDG-20

## Estado final

- NAO INICIADO
- FECHADO em 09/12/2026: duplicata do mesmo gap de EDG-20, já corrigido lá com a evidência completa.
