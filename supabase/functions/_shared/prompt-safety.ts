/** Escapa delimitadores e controles antes de anexar dados externos a um prompt. */
export function escapePromptDataBlock(value: string, maxLength = 30000): string {
  return value
    .slice(0, maxLength)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ");
}

/**
 * Escapa um campo que entra numa LINHA de um prompt estruturado (lista com um
 * item por linha, tabela, pares "chave: valor").
 *
 * `escapePromptDataBlock` preserva \n, \r e \t de propósito, porque existe
 * para blocos multilinha inteiros. Num prompt cuja estrutura é a própria quebra
 * de linha, preservar \n deixa o dado externo forjar linha nova — e com ela um
 * item inexistente ou uma instrução. Aqui o espaço em branco de controle é
 * colapsado em um espaço único antes do escape.
 */
export function escapePromptField(value: string, maxLength = 2000): string {
  return escapePromptDataBlock(value.replace(/[\t\r\n]+/g, " "), maxLength);
}
