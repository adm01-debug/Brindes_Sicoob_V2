/**
 * OrderSkeletonCard e OrderEmptyState existiam prontos e nenhuma tela os
 * montava: a lista de pedidos do Sicoob carregava com blocos cinza genericos e
 * o vazio nao oferecia saida. O contrato aqui e que a tela use os dois.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const origem = readFileSync(
  join(process.cwd(), 'src/pages/sicoob/orders/OrdersPage.tsx'),
  'utf8',
);

describe('estados de carregamento e vazio na lista de pedidos', () => {
  it('importa os dois componentes', () => {
    expect(origem).toContain('import { OrderEmptyState } from "@/components/orders/OrderEmptyState";');
    expect(origem).toContain('import { OrderSkeletonCard } from "@/components/orders/OrderSkeletonCard";');
  });

  it('usa o skeleton no carregamento e o estado vazio com acao de limpar filtros', () => {
    expect(origem).toMatch(/<OrderSkeletonCard key=\{index\} \/>/);
    expect(origem).toMatch(/<OrderEmptyState[\s\S]{0,400}filters\.clear\(\)/);
  });

  it('nao voltou ao bloco cinza generico', () => {
    expect(origem).not.toContain('className="h-32 animate-pulse bg-muted"');
  });
});
