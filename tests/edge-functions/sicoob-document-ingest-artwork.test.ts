import { describe, expect, it } from 'vitest';
import {
  DocumentInspectionError,
  inspectDocumentBytes,
} from '../../supabase/functions/sicoob-document-ingest/inspection';

const encoder = new TextEncoder();
const pdfValido = encoder.encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF');
const pdfComJs = encoder.encode('%PDF-1.7\n1 0 obj\n<< /OpenAction 2 0 R >>\n%%EOF');
const pngValido = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44,
]);
const textoPuro = encoder.encode('<html>nao e imagem</html>');

describe('inspecao de arte na quarentena (SIC-072)', () => {
  it('aceita PDF limpo na finalidade artwork_pdf', () => {
    expect(inspectDocumentBytes(pdfValido, 'artwork_pdf')).toEqual({
      mime: 'application/pdf',
      extension: 'pdf',
    });
  });

  it('recusa PDF com conteudo ativo antes de escanear', () => {
    expect(() => inspectDocumentBytes(pdfComJs, 'artwork_pdf')).toThrow(DocumentInspectionError);
  });

  it('aceita imagem na finalidade artwork e recusa disfarcada de imagem', () => {
    expect(inspectDocumentBytes(pngValido, 'artwork').mime).toBe('image/png');
    expect(() => inspectDocumentBytes(textoPuro, 'artwork')).toThrow(/Assinatura da imagem/);
  });

  it('recusa arquivo vazio em qualquer finalidade de arte', () => {
    expect(() => inspectDocumentBytes(new Uint8Array(), 'artwork_pdf')).toThrow(/vazio/i);
    expect(() => inspectDocumentBytes(new Uint8Array(), 'artwork')).toThrow(/vazio/i);
  });
});
