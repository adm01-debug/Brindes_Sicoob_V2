/**
 * Recuperado da triagem dos arquivos criados por PRs fechadas sem merge
 * (`tests/pages/QuoteBuilderPage.behavior.test.tsx`, PR #112, P1).
 *
 * Em orcamento sem permissao de edicao, as colunas de cliente e de itens eram
 * travadas so por CSS (`pointer-events-none grayscale opacity-80`). Isso barra
 * o mouse e NAO barra o teclado: o Tab alcancava cliente, contato, condicoes
 * comerciais, etiquetas e o botao "Produto", e o vendedor digitava num
 * formulario que a tela dizia estar travado.
 *
 * A outra metade daquela ficha — o rascunho que guardava 8 dos 22 campos — ja
 * esta na `main` (`montarRascunhoDoOrcamento` e `restoreQuoteDraft` fazem o
 * roundtrip completo), entao nao e refeita aqui.
 */
import '@testing-library/jest-dom/vitest';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ReadOnlyFieldset } from '@/pages/QuoteBuilderPage';

function Campos() {
  return (
    <>
      <input aria-label="cliente" defaultValue="" />
      <select aria-label="condicao de pagamento">
        <option>30 dias</option>
      </select>
      <button type="button">Produto</button>
    </>
  );
}

describe('QuoteBuilderPage — somente leitura alcanca o teclado', () => {
  it('desliga todo controle de formulario quando nao pode editar', () => {
    render(<ReadOnlyFieldset canEdit={false}><Campos /></ReadOnlyFieldset>);

    expect(screen.getByLabelText('cliente')).toBeDisabled();
    expect(screen.getByLabelText('condicao de pagamento')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Produto' })).toBeDisabled();
  });

  it('tira do caminho do Tab, nao so do clique', () => {
    render(<ReadOnlyFieldset canEdit={false}><Campos /></ReadOnlyFieldset>);

    const campo = screen.getByLabelText('cliente');
    campo.focus();
    // Controle desabilitado nao recebe foco: e exatamente isso que o
    // `pointer-events-none` sozinho nao garantia.
    expect(document.activeElement).not.toBe(campo);
  });

  it('nao atrapalha nada quando pode editar', () => {
    render(<ReadOnlyFieldset canEdit><Campos /></ReadOnlyFieldset>);

    const campo = screen.getByLabelText('cliente');
    expect(campo).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Produto' })).toBeEnabled();
    campo.focus();
    expect(document.activeElement).toBe(campo);
  });

  it('nao cria caixa propria: o layout das colunas fica igual', () => {
    const { container } = render(<ReadOnlyFieldset canEdit={false}><Campos /></ReadOnlyFieldset>);

    const fieldset = container.querySelector('fieldset');
    expect(fieldset).not.toBeNull();
    expect(fieldset).toHaveClass('contents');
  });
});
