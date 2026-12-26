# EDG-34 — `secure-upload` não varre arquivos de fato

- Origem: Segurança / auth (Edge Functions e integrações)
- Status auditoria: PARCIAL | Prioridade: P2 | Esforco: M
- Impacto no negocio: imagens e artes enviadas por usuários podem carregar malware sem detecção.

## Estado real conferido

PARCIAL: a `secure-upload` usa o scanner de EDG-28 e falha fechada quando ele está configurado
(`SICOOB_MALWARE_SCANNER_URL`/`_TOKEN`) ou quando `UPLOAD_SCAN_REQUIRED=true`. Sem nenhum dos dois o
upload continua sendo aceito, auditado como não analisado, para não derrubar os envios em produção.
Falta o dono contratar o scanner (mesma dependência de EDG-28).

O upload **não** está todo coberto:

- Gravação direta no storage: a migration
  `20261226132000_edg34_upload_direto_no_storage_so_imagem.sql` (ainda não aplicada) limita o caminho
  direto a imagem raster e reserva `verified/` à edge. Até ser aplicada, qualquer usuário autenticado
  grava qualquer arquivo em `personalization-images` e na própria pasta de `mockup-art-files`.
- Mesmo com a migration, galeria de produto, foto piloto, logo e layout de mockup gravam direto: só a
  extensão é conferida, o conteúdo não é varrido.
- Os demais buckets com upload direto (`sicoob-order-documents`, `proposals`, `component-media`,
  `product-videos`, `supplier-logos`, `avatars`, `qa-evidences`) ficaram fora deste item.

## O que falta (auditoria)

submissão do arquivo ou o mesmo scanner obrigatório de EDG-28, falha fechada sem chave.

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

- PARCIAL (depende de scanner contratado, publicação da edge e aplicação da migration)
