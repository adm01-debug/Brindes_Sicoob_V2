# Runbook — CI vermelha

> Quem age, o que fazer e quando reverter. Complementa `docs/RUNBOOK.md`.
> Relacionado: QA-43 (`notificar-falha.yml`), QA-47.

## 1. Como você descobre

Duas formas, e as duas já são automáticas:

1. **O autor vê na hora:** o PR mostra o check vermelho. Enquanto o PR está aberto, quem abriu resolve.
2. **Issue automática:** `ci.yml` e as 6 rotinas agendadas chamam
   `.github/workflows/notificar-falha.yml`, que abre uma issue com a label `rotina-vermelha`
   — uma por `workflow + motivo`, não uma por execução. Falhas repetidas comentam na mesma issue.

Se não há issue e o check está vermelho, é porque a falha é de PR aberto: o autor é o dono.

## 2. Primeiro passo sempre: ler o resumo, não o log inteiro

```bash
# resumo da falha (barato, já diz o job e o motivo)
gh run view <run-id> --log-failed

# se precisar do detalhe de UM job
gh run view <run-id> --log --job <job-id>
```

Não abra o log inteiro de uma run grande: 90% do custo é ruído de job que passou.

## 3. Decidir: falha minha ou herdada?

| Sintoma | Causa | Ação |
| --- | --- | --- |
| Vermelho já em `main` antes do seu commit | herdada | Abra ficha nova; **não** conserte de carona no seu PR |
| Vermelho só no seu PR | sua | Corrija no mesmo PR |
| Vermelho no merge do seu PR | seu merge | `fix:` em branch **nova**, mesma sessão |
| Rotina agendada vermelha | ambiente/credencial/schema | Ver seção 5 |

## 4. Reexecutar vs. reverter

**Reexecute** (`gh run rerun <run-id> --failed`) só quando o motivo é comprovadamente externo:
timeout de runner, 429 de API de terceiro, rede. Se o mesmo job falhar duas vezes no mesmo
commit, **não reexecute de novo**: é código ou ambiente, e reexecutar só queima minutos.

**Reverta** (`gh pr revert` ou `git revert` em branch nova) quando:

- o vermelho só apareceu depois do merge e o fix não sai em minutos;
- o problema é em produção e o deploy é automático (o revert é o freio).

Nunca force-push na `main`. Nunca reverta PR de outro agente sem avisar no mural.

## 5. Rotinas agendadas: o que cada vermelho costuma significar

| Workflow | Motivo na issue | Primeira hipótese |
| --- | --- | --- |
| `Qualidade contínua` | `qualidade-continua` | tipo, lint ou teste — leia o job `qualidade` |
| `Enterprise Compliance & Audit Reporting` | `security-compliance` | policy faltando (RLS, allowlist de edge) |
| `Migration ledger drift` | `migration-ledger-drift` | migration no repo fora do ledger — ver `docs/RUNBOOKS/MIGRATIONS.md` |
| `Schema baseline drift` | `schema-baseline-drift` | banco mudou sem migration correspondente |
| `Edge published drift` | `edge-published-drift` | função publicada diferente da do repo |
| `Monthly DB Audit` | `db-performance-audit` | índice ausente ou query lenta |
| `Inventário do estado real` | `inventario-estado-semanal` | credencial de leitura expirada |

## 6. Fechar

A issue **não** se fecha sozinha. Feche quando a rotina voltar verde — a próxima falha
comenta na issue fechada? Não: ela abre uma nova. Fechar cedo recria a issue, então confirme
o verde de uma execução completa antes.

## 7. Check obrigatório antes de qualquer mudança em `.github/workflows/`

```bash
actionlint .github/workflows/<arquivo>.yml
```

Workflow quebrado quebra a esteira inteira, inclusive a que avisaria da quebra.
