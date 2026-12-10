# FE-162 — Login rápido de personas de teste órfão (com senha padrão)

- Origem: 16. Autenticação e conta (Frontend núcleo)
- Status auditoria: RESOLVIDO | Prioridade: P3 | Esforco: P
- Impacto no negocio: risco de segurança se for ligado por engano.

## Estado real conferido

Não existe, em nenhum lugar de `src/`, componente de login rápido de persona de teste nem senha
padrão (`grep -rniE "persona|quicklogin|senha.?padr|DEFAULT_PASSWORD|teste@123"` sem nenhum resultado
real — só falsos positivos de "personalization"). O único atalho condicionado a ambiente em
`src/pages/Auth.tsx:402-416` é um link para `/loja-demo`, sob `import.meta.env.DEV` — já restrito a
dev e eliminado pelo dead-code elimination do Vite em build de produção. Sem senha padrão, sem persona.

## O que falta (auditoria)

nada — já restrito a DEV (`Auth.tsx:402`), sem senha padrão em lugar nenhum do código.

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
- FECHADO/RESOLVIDO em 2026-12-10 (varredura automatizada, verificado adversarialmente, confirmado
  manualmente por falta de evidência de código): o risco descrito não existe hoje — não há
  componente de persona/senha padrão em `src/`, e o único link condicionado a ambiente já está sob
  `import.meta.env.DEV` (`Auth.tsx:402`).
