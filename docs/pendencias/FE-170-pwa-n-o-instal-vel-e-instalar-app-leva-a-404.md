# FE-170 — PWA não instalável e "Instalar App" leva a 404

- Origem: 17. Layout, PWA, atalhos e onboarding (Frontend núcleo)
- Status auditoria: RESOLVIDO — conferido no codigo | Prioridade: P2 | Esforco: P
- Impacto no negocio: PAs e gestores não conseguem instalar o portal no celular.

## Estado real conferido

**RESOLVIDO.** `index.html:27-28` liga `rel="manifest"` a `/manifest.json` e declara
`apple-touch-icon` (`/icon-192.png`); a rota `/instalar` esta registrada em `src/routes/config/tools.ts:17`
apontando para o componente real `@/pages/PWAInstallPage`. O comentario acima da rota registra que antes ela
nao existia e o toque caia no NotFound.

## O que falta (auditoria)

link do manifest, ícones PNG 192/512 e apple-touch-icon, e a rota `/instalar`.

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

- Status sincronizado com `docs/execucao/lacunas-funcionalidades-2026-10-11/indice-lacunas.csv` (fonte unica): `RESOLVIDO`, veredito `RESOLVIDO`.
