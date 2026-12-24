# Proteção da branch `main`

## Estado observado em 22/09/2026 (histórico — superado abaixo)

A regra remota exigia uma revisão, mas não possuía status checks obrigatórios e
permitia bypass administrativo. PRs foram mescladas com jobs em falha porque o
orçamento do GitHub Actions impedia a inicialização.

## Estado configurado em 31/10/2026

Ajustes aplicados via API (`gh api`) por `adm01-debug`:

- `allow_auto_merge: true` — PR verde entra sozinho após `gh pr merge --auto --squash`.
- `delete_branch_on_merge: true` — branch remota removida após merge.
- `required_approving_review_count: 0` (antes: 1) — o repositório possui um
  único colaborador humano e o GitHub proíbe aprovar o próprio PR; a exigência
  de 1 review tornava todo PR estruturalmente não mesclável sem bypass.
  Os 10 status checks obrigatórios, `strict` (branch atualizada), `enforce_admins`,
  bloqueio de force push e de exclusão permanecem ativos.
- `require_last_push_approval: false` (antes: `true`) — mesmo com contagem 0,
  essa flag mantinha todo PR em `BLOCKED` ("the base branch policy prohibits
  the merge") porque exige aprovação de *outra* pessoa no último push. Foi a
  causa final do bloqueio do PR #184 após todos os checks ficarem verdes.
- `dismiss_stale_reviews: true` mantido.

Quando houver um segundo revisor humano, restaurar `required_approving_review_count: 1`
e `require_last_push_approval: true`.

Evidência: PR #184 mesclado por auto-merge em 31/10/2026 15:10 UTC (`1f4f2bd89`)
após a correção, com os 10 checks obrigatórios verdes e 0 conversas pendentes.
PR #231 (08/11/2026) confirmou o estado por leitura ao vivo da API: ver
`docs/agentes/github-ci.md` para a tabela completa e os 10 nomes exatos dos
checks obrigatórios.

## Estado medido em 24/12/2026

Tudo o que a ficha QA-58 pedia como "alvo" está configurado, exceto o ruleset, que foi
**decidido não criar**:

| Alvo | Estado |
|---|---|
| só squash | `allow_squash_merge: true`, `allow_merge_commit: false`, `allow_rebase_merge: false` |
| apagar branch após merge | `delete_branch_on_merge: true` |
| branch atualizada | `required_status_checks.strict: true` |
| regra vale para admin | `enforce_admins: true` |
| force push / exclusão | `false` / `false` |
| ruleset com bypass do Lovable | **não existe** (`GET /rulesets` → `[]`) — decisão abaixo |

### Por que não criar o ruleset

Um ruleset com bypass para `lovable-dev[bot]` daria ao robô um caminho que nenhum outro autor tem,
num repositório com `enforce_admins: true` e zero revisores humanos. O bypass nunca foi necessário:
o Lovable entrega por pull request, e o branch protection clássico já cobre tudo o que o ruleset
cobriria. Criar o ruleset só para acomodar o bot reintroduziria a exceção que a auditoria pediu
para fechar. Se o Lovable precisar de status "pending" (o que é o caso de uso real de bypass),
a solução é ajustar o job, não abrir a branch.

Onde a lista de bots ainda importava — o `branch-protection-sentinel.yml` aceitava
`lovable-dev[bot]`, `gpt-engineer-app[bot]` e `renovate[bot]` como autores legítimos de push em
`main` — foi corrigido: agora só `github-actions[bot]` e `dependabot[bot]`, pelo mesmo motivo
acima. Os outros passam pelo mesmo caminho de PR.

## Configuração alvo

> **Superado em 24/12/2026.** A lista abaixo é o desenho que a ficha QA-58 pediu. Ele está
> configurado; o que difere é a alíquota de revisão (0 e não 1 — o repositório tem um único
> colaborador humano, então exigir 1 review tornaria todo PR estruturalmente não mesclável; ver
> `github-ci.md`) e o ruleset (decidido não criar, ver acima).

Em <https://github.com/adm01-debug/Brindes_Sicoob_V2/settings/branches>, a
regra de `main` deve exigir:

- pull request com pelo menos uma aprovação;
- descarte de aprovação após novo commit;
- resolução de todas as conversas;
- branch atualizada antes do merge;
- checks de qualidade, Sicoob, segurança, drift de migrations e E2E aplicáveis;
- aplicação da regra também a administradores;
- force push e exclusão desativados.

Os nomes exatos dos checks devem ser selecionados a partir de uma execução
verde, pois o GitHub registra o nome do job, não apenas o arquivo do workflow.
O `branch-protection-sentinel.yml` fornece auditoria complementar; ele não
substitui a regra do GitHub.

## Validação após configurar

1. Abrir um PR sem aprovação e confirmar que o merge está bloqueado.
2. Fazer um check obrigatório falhar e confirmar que uma aprovação não libera o merge.
3. Tentar bypass com conta administrativa e confirmar a recusa.
4. Confirmar que force push e exclusão de `main` são recusados.
5. Registrar data, responsável e captura da configuração na evidência de release.

Hotfixes seguem PR, revisão e checks. Exceções precisam de incidente registrado
e revisão posterior; não devem permanecer como bypass permanente.
