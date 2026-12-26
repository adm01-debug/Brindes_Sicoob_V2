# QA-30 — Manifest PWA incompleto

- Origem: F. PWA (Testes, CI e infraestrutura)
- Status auditoria: RESOLVIDO — manifest completo e imagens conferidas | Prioridade: P3 | Esforco: P
- Impacto no negocio: a instalação no iPhone e a vitrine do Chrome ficam degradadas ou com imagem de outro ambiente.

## Estado real conferido

**RESOLVIDO — conferido byte a byte.** `public/manifest.json` declara 4 icones (192 e 512, `any` e
`maskable`) e o screenshot `form_factor: wide`, todos servidos do proprio dominio (caminhos `/icon-*.png`,
`/screenshot-desktop.png` em `public/`). Lendo o cabecalho IHDR de cada PNG, as dimensoes reais batem com o
declarado: `icon-192` 192x192, `icon-512` 512x512, `icon-maskable-192` 192x192, `icon-maskable-512` 512x512,
`screenshot-desktop` 1920x1080.

## O que falta (auditoria)

**Nada.**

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
