/**
 * PLB-31 - o rodape do PDF dizia "Versao {status}" e apontava o QR para
 * `/verificar/<id>`, rota que nao existe (a pagina esta em `/verificacao`).
 * Documento comercial saia com selo "Documento Autentico" sem verificacao possivel.
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { publicRoutes } from '@/routes/config/public';

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const ler = (caminho: string) =>
  readFileSync(resolve(raiz, caminho), 'utf8').replace(/\r\n/g, '\n');

describe('PLB-31 - rastreabilidade da proposta em PDF', () => {
  it('a rota de verificacao aceita o id do documento', () => {
    const caminhos = publicRoutes.map((rota) => rota.path);
    expect(caminhos).toContain('/verificacao/:id');
  });

  it('o rodape aponta o QR para a rota que existe', () => {
    const fonte = ler('src/components/pdf/proposal/ProposalFooter.tsx');
    expect(fonte).toContain('/verificacao/${data.quoteId');
    expect(fonte).not.toContain('/verificar/${data.quoteId');
  });

  it('o rodape imprime o numero da versao, nao o status', () => {
    const fonte = ler('src/components/pdf/proposal/ProposalFooter.tsx');
    expect(fonte).toContain('data.version');
    expect(fonte).not.toContain("{data.status || 'DRAFT'}");
  });

  it('o dialogo entrega a versao ao template', () => {
    const fonte = ler('src/components/quotes/PdfGenerationDialog.tsx');
    expect(fonte).toContain('setVersion((current) => current + 1)');
  });

  it('o dialogo imprime a versao real do orcamento, nao um 1 fixo', () => {
    const fonte = ler('src/components/quotes/PdfGenerationDialog.tsx');
    expect(fonte).toContain('quoteVersion ?? proposalData?.version ?? 1');
    expect(fonte).not.toContain('useState(1)');
  });

  it('a proposta carrega id e versao do banco para o rodape', () => {
    const fonte = ler('src/pages/quote-view/useQuoteViewData.ts');
    expect(fonte).toContain('quoteId: asOptional(quote.id)');
    expect(fonte).toContain('version: typeof quote.version');
  });

  it('nao existe hash falso derivado do id', () => {
    const dialogo = ler('src/components/quotes/PdfGenerationDialog.tsx');
    expect(dialogo).not.toContain('idHash');
    const rodape = ler('src/components/pdf/proposal/ProposalFooter.tsx');
    expect(rodape).not.toContain('idHash');
    expect(rodape).not.toContain('Hash:');
  });

  it('o rodape nao afirma autenticidade que nao pode comprovar', () => {
    const rodape = ler('src/components/pdf/proposal/ProposalFooter.tsx');
    expect(rodape).not.toContain('Documento Autêntico');
    expect(rodape).not.toContain('Verificado em');
    expect(rodape).toContain('Consulte este documento em');
  });
});