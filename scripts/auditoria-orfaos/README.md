# auditoria-orfaos

Acha arquivos de `src/` que existem e que nada do sistema usa (órfãos), e rotas registradas sem nenhum link que leve a elas. Não altera código: só lê o repositório e grava o resultado em `.orfaos/`. Essa pasta fica fora do Git via `.git/info/exclude`.

Usado na auditoria de 14/12/2026 (`docs/execucao/o-que-falta-2026-12-14/`).

## Comandos (na raiz do repositório, com `node_modules` instalado)

```bash
mkdir -p .orfaos
node scripts/auditoria-orfaos/scan.cjs . .orfaos/scan.json
node scripts/auditoria-orfaos/confirma.cjs .
node scripts/auditoria-orfaos/rotas.cjs .
```

| script | o que faz | saída |
|---|---|---|
| `scan.cjs` | Monta o grafo de imports pela API do TypeScript (`node_modules/typescript`), partindo da única entrada de produção, `src/main.tsx` (`index.html`). | `.orfaos/scan.json`: totais, órfãos por pasta e, por órfão, exports, quem importa, uso só por teste, re-export só em barrel e se o arquivo só tem tipos. |
| `confirma.cjs` | Para cada órfão do `scan.json`, roda `grep` do caminho do arquivo e dos nomes exportados em `src/`. Ignora o próprio arquivo e outros órfãos. | Grava o comando, o número de linhas e uma amostra de cada `grep` de volta no `scan.json`. |
| `rotas.cjs` | Lê as rotas de `src/routes/config/*.ts`. Procura cada caminho em código de navegação (`to=`, `navigate`, `href`, `<Link`, `path:` de menu…). Ignora arquivos que só registram rotas: `route-matrix`, `role-policy`, `restricted-routes`, breadcrumbs, skeletons. | `.orfaos/rotas.json`, com a lista `sem_link`. |

### Regras que o `scan.cjs` aplica

- **Aliases:** `@/` resolve para `src/`. Um apelido do `vite.config.ts` que aponta um pacote para um arquivo de `src/` (ex.: `'trim-canvas'` → `src/lib/vendor/trim-canvas.ts`) entra como ponto de entrada, porque quem o importa é a dependência em `node_modules`.
- **Imports dinâmicos:** `import()` e `lazyWithRetry(() => import(...))` contam como uso.
- **Barrels:** um re-export num `index.ts` só conta se o nome re-exportado for importado por código vivo. A resolução é por símbolo.
- **Tipos:** `import type` não torna um arquivo vivo. Um arquivo de tipos alcançado a partir de código vivo é contado como "só tipo" e não é órfão.
- **Uso por teste:** uma segunda varredura parte de `tests/`, de `e2e/` e dos `*.test.*`/`*.stories.*` dentro de `src/`. Um arquivo alcançado só por ali continua órfão, marcado `usado_por_teste`.
- **Ilhas:** um órfão importado apenas por outro órfão é agrupado com ele (union-find).

### Limitações conhecidas

- Referência montada em tempo de execução (nome de arquivo concatenado, `import.meta.glob` com padrão dinâmico) não é seguida. Na auditoria de 14/12, 4 arquivos de tipos alcançados só via barrel apareceram como órfãos na primeira versão. Eles saíram da lista quando a regra de tipos acima foi corrigida e ficam no inventário como `FALSO_POSITIVO`.
- `rotas.cjs` não enxerga URL montada fora de `src/`. A rota `/dossie/:token` é gerada em `src/components/bi/ShareDossierButton.tsx:24` com template string, o regex não pega, e ela aparece como "sem link" (falso positivo registrado).
