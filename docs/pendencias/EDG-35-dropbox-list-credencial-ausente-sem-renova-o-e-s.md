# EDG-35 — `dropbox-list`: credencial ausente, sem renovação e sem autenticação

- Origem: Segurança / auth (Edge Functions e integrações)
- Status auditoria: BLOQUEADA_EXTERNA | Prioridade: P2 | Esforco: P
- Impacto no negocio: biblioteca de arquivos curados fica indisponível; se configurada como está, expõe a conta inteira.

## Estado real conferido

PARCIAL em 31/12/2026: a função exige sessão com papel `supervisor` ou `dev` antes de ler a credencial e só
lista a pasta de `DROPBOX_ROOT_PATH` (`supabase/functions/dropbox-list/pasta-autorizada.ts`). Sem a pasta
definida, não lista nada; por decisão do dono, nenhuma está liberada por enquanto.

## O que falta (auditoria)

cadastrar as credenciais do app Dropbox (externas) e a definição da pasta pelo dono.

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

- PARCIAL: autenticação, restrição de pasta e renovação do acesso (`credencial.ts`) prontas; credenciais e pasta
  dependem do dono.
