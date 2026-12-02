import { describe, expect, it } from 'vitest';
import { chamaHelper } from '../../scripts/lib/helper-chain.mjs';

/**
 * O gate `Contratos da automação local` exigia que o chamador citasse o nome do
 * arquivo do helper. Isso funciona em JS, onde o import carrega a extensão, e
 * era impossível de satisfazer em Python, onde `from evidencia import gravar`
 * nunca escreve `evidencia.py`.
 */
describe('chamaHelper — encadeamento de helper', () => {
  const PY = 'scripts/qa/evidencia.py';
  const CALLER_PY = 'scripts/qa/simular-rls-cruzada-sicoob.py';
  const MJS = 'scripts/lib/pid-lock.mjs';
  const CALLER_MJS = 'scripts/autofix/run.mjs';

  it('aceita as formas reais de import de Python', () => {
    for (const texto of [
      'from evidencia import gravar as gravar_evidencia',
      'from .evidencia import gravar',
      'import evidencia',
      'import evidencia.gravar',
    ]) {
      expect(chamaHelper(texto, CALLER_PY, PY), texto).toBe(true);
    }
  });

  it('não afrouxa: menção solta ao nome do módulo não conta', () => {
    expect(chamaHelper('o script grava evidencia no disco', CALLER_PY, PY)).toBe(false);
  });

  it('não confunde módulo de nome parecido', () => {
    expect(chamaHelper('from evidencias import gravar', CALLER_PY, PY)).toBe(false);
  });

  it('mantém o comportamento antigo quando o nome do arquivo aparece', () => {
    expect(chamaHelper('# ver evidencia.py', CALLER_PY, PY)).toBe(true);
  });

  it('não muda nada para JS: segue exigindo a extensão no import', () => {
    expect(chamaHelper("import x from '../lib/pid-lock.mjs'", CALLER_MJS, MJS)).toBe(true);
    expect(chamaHelper("import x from '../lib/pid-lock'", CALLER_MJS, MJS)).toBe(false);
  });

  it('a regra nova vale só quando os dois lados são .py', () => {
    expect(chamaHelper('from evidencia import gravar', 'scripts/a.mjs', PY)).toBe(false);
  });
});
