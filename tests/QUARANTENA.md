# Quarentena de testes instáveis

Teste que falha de forma intermitente ("flaky") não pode ser simplesmente desligado — ele
fica desligado para sempre e a cobertura que ele vigiava desaparece em silêncio. A
quarentena existe para isso ser um **prazo**, não uma cova.

## Como colocar um teste em quarentena

1. Marque o teste no código, na linha imediatamente acima do `it.skip` / `test.skip` /
   `describe.skip`:

   ```ts
   // quarantena: <motivo em uma linha> | dono: <quem responde> | prazo: AAAA-MM-DD
   it.skip('...', () => { ... });
   ```

2. Acrescente a mesma informação na tabela abaixo.

Os dois lados são conferidos por `scripts/check-test-quarantine.mjs` (roda no `ci.yml`).
Ele falha quando:

- existe skip sem marcador (`skip-sem-quarentena`);
- o marcador existe mas não há linha na tabela (`quarentena-fora-do-registro`);
- a linha da tabela não tem skip correspondente (`registro-obsoleto`);
- o prazo passou (`quarentena-vencida`).

Vencido o prazo, a única saída é **consertar o teste** ou **renovar com justificativa escrita**
na linha do motivo. Não existe "desligar e esquecer".

## Registro

| Arquivo | Dono | Prazo | Motivo |
|---|---|---|---|