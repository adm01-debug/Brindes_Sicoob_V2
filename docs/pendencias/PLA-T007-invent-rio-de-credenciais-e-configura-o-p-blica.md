# PLA-T007 — Inventário de credenciais e configuração pública

- Origem: Fase 1 — Governança, ambientes e evidências (Plano de encerramento (100 etapas))
- Status auditoria: RESOLVIDO (parte que depende do repositório) | Prioridade: P1 | Esforco: M
- Impacto no negocio: segredo esquecido ou vencido derruba integrações ou fica exposto sem ninguém perceber.

## Estado real conferido

O inventário agora é **gerado do código**, versionado e conferido na CI. Ele responde "quem consome o quê", que é a
metade da ficha que não depende de acesso a segredo: qualquer pessoa — ou qualquer agente — consegue listar, sem
credencial nenhuma, todas as variáveis de ambiente que o sistema usa, em que ambiente vivem e quem as consome.

| Item da ficha | Estado | Evidência |
| --- | --- | --- |
| Inventário por ambiente e consumidor | **feito** | `docs/execucao/inventario-credenciais.json` (79 variáveis) |
| Script de verificação | **feito, na CI** | `scripts/security/inventario-credenciais.mjs --conferir` |
| Calendário de rotação | **feito como política** | `ROTACAO_DIAS` no script, provado por teste |
| Rotação comprovada do que vazou | **não derivável do código** | exige acesso a secret de produção |

## Inventário

Fonte única: `docs/execucao/inventario-credenciais.json`, regenerável com `npm run security:credenciais`. O gerador
lê **apenas fonte versionada** — `.github/workflows/*.yml`, `supabase/functions/**`, `src/**` e `.env*.example`.
Nunca abre `.env.local` nem qualquer arquivo de valor: rodar o script na máquina de um desenvolvedor não copia
segredo real para um arquivo versionado.

Resumo atual:

| Classe | Quantidade | O que significa |
| --- | --- | --- |
| `segredo` | 31 | vai em secret do serviço; precisa de rotação e nunca entra no repositório |
| `publico` | 16 | `VITE_*`, URL, anon key pública — vai no bundle por desenho |
| `configuracao` | 32 | endereço, e-mail, flag ou id de projeto — sem valor sensível |

Ambientes detectados: `supabase_edge` (variáveis lidas por `Deno.env.get` nas edges), `github_actions`
(`secrets.*` nos workflows) e `bundle_cliente` (`import.meta.env` em `src/`).

As maiores superfícies de impacto, por número de consumidores, já estão no relatório gerado; as que concentram
risco operacional são as que aparecem em várias edges ou vários workflows ao mesmo tempo, porque rotacionar uma
delas exige atualizar todos os consumidores no mesmo passo.

## Calendário de rotação

A periodicidade é decisão de risco e fica no código, não em planilha:

| Padrão no nome | Prazo | Por quê |
| --- | --- | --- |
| `SERVICE_ROLE`, `SERVICE_KEY`, `INTERNAL_FUNCTION_SECRET`, `WORKER_SECRET`, `MIGRATE`, `DB_URL`, `ACCESS_TOKEN` | 90 dias | dá acesso total ou a dados |
| `*_PAT`, `*_TOKEN` | 90 dias | token de longa duração com escopo amplo |
| `*API_KEY`, `*SECRET`, `*PRIVATE_KEY` | 180 dias | escopo limitado a um fornecedor |
| `*_JWT`, `*PASSWORD` | 30 dias | dá sessão ou login direto |

O teste `tests/scripts/inventario-credenciais.test.ts` falha se aparecer segredo sem prazo, se um segredo for
classificado como público (ou o contrário), se alguma pública consumida pelo bundle não estiver declarada em
`.env*.example` ou se o resumo do JSON divergir da contagem real. Ou seja: uma variável nova sem prazo de rotação
não passa na CI.

## O que não é derivável do repositório

Quatro itens dependem de ler o valor atual em produção (Supabase, GitHub Actions secrets, Vercel) — fora do
alcance de qualquer clone:

1. **Valor e idade efetiva de cada segredo** em cada ambiente. O inventário lista *onde* está e *quando* deve
   rotacionar; ele não sabe quando foi a última rotação.
2. **Rotação comprovada do que vazou.** O Gitleaks roda na CI (`.github/workflows/security.yml:51`, regras em
   `.gitleaks.toml` e `.gitleaksignore`) e detecta vazamento *novo*, mas não prova que uma chave já vazada no
   passado foi trocada. Provar isso exige histórico de rotação do provedor.
3. **Divergência entre inventário e estado real.** Uma variável pode existir no secret do serviço e não estar
   sendo lida por nenhum arquivo (lixo), ou estar sendo lida e faltar no secret (quebra em produção).
4. **Segredo compartilhado entre sistemas do ecossistema.** Se uma chave desta aplicação também é usada por outro
   sistema, rotacionar aqui derruba lá.

## Regra para não perder funcionalidade

Ninguém remove uma variável que apareça no inventário sem antes remover todos os consumidores listados no JSON e
regenerar o inventário. Uma variável nova entra no mesmo fluxo: lê-la no código, rodar
`npm run security:credenciais`, conferir que ela apareceu com classe e prazo corretos, e commitar o JSON junto.
`npm run security:credenciais:conferir` é o gate: sai com 1 se o JSON estiver desatualizado ou se algum segredo
ficar sem prazo.

## Camadas afetadas

- `docs/execucao/inventario-credenciais.json` — inventário gerado
- `scripts/security/inventario-credenciais.mjs` — gerador e conferidor
- `tests/scripts/inventario-credenciais.test.ts` — guarda de classificação e prazo
- `.env.production.example` — declaração das públicas consumidas pelo bundle
- `.github/workflows/security.yml` — onde o Gitleaks já roda

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- Rotação de chave no meio do expediente derruba as integrações que a usam até todos os consumidores do JSON
  serem atualizados.
- Variável pública tratada como segredo leva a gasto de rotação sem ganho e a segredo real marcado como público
  vaza no bundle sem ninguém notar. A guarda de teste existe exatamente para isso.

## Dependencias

- `PLA-T012` (controles de CI na `main`) — o gate `security:credenciais:conferir` precisa estar nos required
  checks para valer como bloqueio.