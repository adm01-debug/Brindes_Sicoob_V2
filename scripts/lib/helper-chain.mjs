/**
 * O chamador referencia o helper?
 *
 * Em JS/TS o import carrega a extensão (`from '../lib/pid-lock.mjs'`), então
 * procurar o nome do arquivo basta. Em Python não: `from evidencia import
 * gravar` nunca escreve `evidencia.py`, e a checagem por nome de arquivo ficava
 * impossível de satisfazer — um helper `.py` só passava se alguém escrevesse o
 * nome do arquivo num comentário, o que não documenta nada.
 *
 * Para caller `.py` com helper `.py`, aceita também a forma real de import do
 * módulo, e só ela: menção solta ao nome não conta, e módulo de nome parecido
 * não passa. Para qualquer outra combinação o comportamento é o de antes.
 */
export function chamaHelper(textoDoCaller, caller, helperGlob) {
  const arquivo = helperGlob.split('/').at(-1);
  if (textoDoCaller.includes(arquivo)) return true;
  if (!caller.endsWith('.py') || !arquivo.endsWith('.py')) return false;
  const modulo = arquivo.slice(0, -'.py'.length).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(
    `^[ \\t]*(?:from[ \\t]+\\.*${modulo}[ \\t]+import[ \\t]|import[ \\t]+${modulo}(?:[ \\t]|$|\\.))`,
    'm',
  ).test(textoDoCaller);
}
