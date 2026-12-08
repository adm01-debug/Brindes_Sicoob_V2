# Runner self-hosted — **DESATIVADO, não reutilize**

Este diretório guarda o compose do runner self-hosted que rodava no VPS como
stack `github-runner` no Portainer. Ele **não é usado por nenhum workflow**:
`grep -rn "self-hosted" .github/workflows/` não retorna nada e todos os jobs
rodam em `ubuntu-latest` / `ubuntu-24.04`.

Ele fica versionado apenas como registro do que existiu. Antes de qualquer
reuso, leia o risco abaixo.

## Por que não pode voltar como está

`docker-compose.yml` monta `/var/run/docker.sock` do host e registra o runner
com `LABELS: self-hosted,linux,x64`. Neste repositório — que é **público** com
`allow_forking: true` — qualquer pessoa pode abrir uma PR de fork que altere um
workflow para `runs-on: self-hosted`. O job então executa código de terceiro no
VPS **com acesso ao socket do Docker**, o que equivale a root na máquina. A
aprovação obrigatória de workflow de primeiro contribuidor não cobre o segundo
contribuidor em diante, e `DISABLE_AUTO_UPDATE: "1"` ainda congela o runner na
versão instalada.

Nenhuma condição escrita dentro de `.github/workflows/` protege esse runner: o
autor da PR controla o arquivo de workflow do próprio fork.

Referências: `docs/qa/02-CENARIOS.md` (F-093), `docs/qa/03-ACHADOS.md`,
`docs/qa/04-PLANO.md` (B71). Lacuna: QA-54.

## Estado atual

- `cron`/CI: nenhum job aponta para `self-hosted`.
- Registro no GitHub: runners `vps-runner-*` ainda aparecem em
  Settings → Actions → Runners (auditoria de 29/11 viu 1 online, 2 offline).
- Stack `github-runner` no Portainer: precisa ser derrubada.

## O que fazer (dono, infra)

1. Settings → Actions → Runners: remover cada `vps-runner-*`.
2. Portainer → Stacks: remover a stack `github-runner`.
3. Se um runner for realmente necessário no futuro: usar repositório ou
   organização **privada**, runner efêmero (`--ephemeral`) por job, **sem** o
   bind de `/var/run/docker.sock`, e marcar "Require approval for all external
   contributors" em Settings → Actions → General.
