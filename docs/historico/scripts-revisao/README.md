# Scripts de revisão históricos (arquivados em 13/12/2026)

Originalmente em `scripts/revisao/`. São **geradores e sondas manuais** das revisões de
setembro/2026 (`docs/execucao/revisao-plano-2026092*`): não são chamados por
workflow, `package.json`, hook ou teste da suíte — o levantamento de QA-52 confirmou
"sem chamador literal" para todos.

Foram movidos para cá pela mesma razão que `scripts/` deve conter só o que roda:
evitar que o diretório de automação pareça ter 18 gates ativos quando nenhum é
executado por ninguém.

**Nada foi apagado.** O conteúdo é idêntico ao de `scripts/revisao/` em 6d8d0f45f.
Se algum dia forem reativados, mover de volta e registrá-los em
`scripts/automation.config.json` com chamador real.

Referências atualizadas para o novo caminho: `docs/AUTOMACAO_LOCAL.md`,
`docs/qa/03-ACHADOS.md`, `docs/execucao/revisao-plano-20260928/matriz-150.md` e
`scripts/automation.config.json`.