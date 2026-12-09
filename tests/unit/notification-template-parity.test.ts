/**
 * Modelos de notificação: a tela (`src/lib/notification-template-render.ts`) e a
 * edge (`supabase/functions/_shared/notification-template.ts`) têm cópias das
 * mesmas funções puras. Os mesmos casos rodam nas duas; se divergirem, falha.
 */
import { describe, expect, it } from 'vitest';
import * as edge from '../../supabase/functions/_shared/notification-template';
import * as tela from '../../src/lib/notification-template-render';

const EVENTO = tela.EVENTOS_NOTIFICACAO[0]!;
const PERMITIDAS = EVENTO.variaveis.map((v) => v.nome);
const VALORES = { numero_orcamento: 'ORC-1', cliente: 'Coop A' };

describe.each([
  ['edge', edge],
  ['tela', tela],
] as const)('render e validação (%s)', (_nome, lib) => {
  it('substitui variáveis declaradas, com ou sem espaços nas chaves', () => {
    expect(lib.renderizarTexto('Orc {{numero_orcamento}} / {{ cliente }}', PERMITIDAS, VALORES, 500)).toBe(
      'Orc ORC-1 / Coop A',
    );
  });

  it('variável desconhecida ou sem valor invalida o texto inteiro (cai no padrão)', () => {
    expect(lib.renderizarTexto('Oi {{outra}}', PERMITIDAS, VALORES, 500)).toBeNull();
    expect(lib.renderizarTexto('Oi {{cliente}}', PERMITIDAS, { numero_orcamento: 'x' }, 500)).toBeNull();
    expect(lib.renderizarTexto('Oi {{cliente}}', PERMITIDAS, { cliente: null }, 500)).toBeNull();
  });

  it('chave solta ou mal formada invalida o texto', () => {
    expect(lib.renderizarTexto('Oi {{cliente', PERMITIDAS, VALORES, 500)).toBeNull();
    expect(lib.renderizarTexto('Oi cliente}}', PERMITIDAS, VALORES, 500)).toBeNull();
  });

  it('o valor entra como texto: "{{...}}" dentro do valor não é expandido de novo', () => {
    expect(lib.renderizarTexto('Oi {{cliente}}', PERMITIDAS, { cliente: '{{numero_orcamento}}' }, 500)).toBe(
      'Oi {{numero_orcamento}}',
    );
  });

  it('trunca no limite e não devolve texto vazio', () => {
    expect(lib.renderizarTexto('{{cliente}}', PERMITIDAS, { cliente: 'x'.repeat(900) }, 500)).toHaveLength(500);
    expect(lib.renderizarTexto('{{cliente}}', PERMITIDAS, { cliente: '   ' }, 500)).toBeNull();
  });

  it('não escapa HTML (o e-mail escapa na montagem do HTML)', () => {
    expect(lib.renderizarTexto('{{cliente}}', PERMITIDAS, { cliente: 'A & <b>' }, 500)).toBe('A & <b>');
  });

  it('valida: obrigatório, tamanho, chave solta e variável desconhecida', () => {
    expect(lib.validarTexto('', PERMITIDAS, 500, 'Título')).toEqual(['Título é obrigatório']);
    expect(lib.validarTexto('x'.repeat(501), PERMITIDAS, 500, 'Título')).toEqual(['Título passa de 500 caracteres']);
    expect(lib.validarTexto('{{ x', PERMITIDAS, 500, 'Título')[0]).toMatch(/fora do formato/);
    expect(lib.validarTexto('{{segredo}}', PERMITIDAS, 500, 'Título')).toEqual([
      'Título usa a variável desconhecida {{segredo}}',
    ]);
    expect(lib.validarTexto('Oi {{cliente}}', PERMITIDAS, 500, 'Título')).toEqual([]);
  });

  it('lista variáveis sem repetir', () => {
    expect(lib.variaveisDoTexto('{{cliente}} {{ numero_orcamento }} {{cliente}}')).toEqual(['cliente', 'numero_orcamento']);
  });

  it('o texto padrão renderiza com os valores e usa "?" quando falta valor', () => {
    expect(lib.textoPadrao(EVENTO, VALORES)).toEqual({
      title: 'Orçamento ORC-1 sem visualização',
      message: 'Cliente Coop A ainda não abriu o link. Considere enviar follow-up.',
    });
    expect(lib.textoPadrao(EVENTO, {}).title).toBe('Orçamento ? sem visualização');
  });
});

describe('paridade tela x edge', () => {
  it('o catálogo de eventos e os limites são idênticos', () => {
    expect(edge.EVENTOS_NOTIFICACAO).toEqual(tela.EVENTOS_NOTIFICACAO);
    expect(edge.LIMITE_TITULO).toBe(tela.LIMITE_TITULO);
    expect(edge.LIMITE_MENSAGEM).toBe(tela.LIMITE_MENSAGEM);
  });

  it('o texto padrão de cada evento usa só variáveis que o próprio evento declara', () => {
    for (const evento of edge.EVENTOS_NOTIFICACAO) {
      const nomes = evento.variaveis.map((v) => v.nome);
      expect(edge.validarTexto(evento.padrao.title, nomes, edge.LIMITE_TITULO, 'Título')).toEqual([]);
      expect(edge.validarTexto(evento.padrao.message, nomes, edge.LIMITE_MENSAGEM, 'Mensagem')).toEqual([]);
    }
  });
});
