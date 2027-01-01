import { describe, expect, it } from 'vitest';
import { validarCommit } from '../../scripts/validate-commit-msg.mjs';

describe('PLC-13 — convenção de commits', () => {
  it('aceita tipo com e sem escopo', () => {
    expect(validarCommit('fix(rbac): registra a rota de frete na matriz').ok).toBe(true);
    expect(validarCommit('feat: caixa de saida do orcamento offline').ok).toBe(true);
    expect(validarCommit('docs(pendencias): fecha a ficha QA-29').ok).toBe(true);
  });

  it('aceita exclamação de breaking change', () => {
    expect(validarCommit('feat(api)!: remove o campo legado de bitrix').ok).toBe(true);
  });

  it('recusa assunto sem prefixo, sem descrição ou com tipo desconhecido', () => {
    expect(validarCommit('Arrumando coisa').ok).toBe(false);
    expect(validarCommit('fix: curto').ok).toBe(false);
    expect(validarCommit('update: algo aqui que nao e tipo').ok).toBe(false);
    expect(validarCommit('').ok).toBe(false);
  });

  it('isenta merge e revert de release', () => {
    expect(validarCommit("Merge branch 'main' into copilot/x").ok).toBe(true);
    expect(validarCommit('Revert "fix: quebrou o build"').ok).toBe(true);
  });

  it('ignora linhas de comentário do editor', () => {
    expect(validarCommit('# comentario\n\nfix: corrige o calculo de frete\n').ok).toBe(true);
  });
});
