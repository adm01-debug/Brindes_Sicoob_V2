import type { DocumentPurpose } from './inspection.ts';

export interface ScannerVerdict {
  clean: true;
  engine: string;
  signatureVersion: string | null;
}

export class ScannerGateError extends Error {
  // `rejected`: o scanner deu parecer e reprovou. Um 422 sem isso é resposta
  // sem parecer conclusivo: bloqueia igual, mas o arquivo não conta como analisado.
  constructor(message: string, readonly status: 422 | 503, readonly rejected = false) {
    super(message);
  }
}

export async function requireCleanScannerVerdict(input: {
  bytes: Uint8Array;
  mime: string;
  // `generic_upload` é o upload comum da `secure-upload` (EDG-34).
  purpose: DocumentPurpose | 'generic_upload';
  sha256: string;
  url?: string;
  token?: string;
  fetcher?: typeof fetch;
}): Promise<ScannerVerdict> {
  if (!input.url || !input.token) {
    throw new ScannerGateError('Scanner antimalware obrigatório não configurado.', 503);
  }

  let response: Response;
  try {
    response = await (input.fetcher ?? fetch)(input.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${input.token}`,
        'Content-Type': input.mime,
        'X-Document-SHA256': input.sha256,
        'X-Document-Purpose': input.purpose,
      },
      body: Uint8Array.from(input.bytes).buffer,
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new ScannerGateError('Scanner antimalware indisponível; envio interrompido.', 503);
  }
  if (!response.ok) throw new ScannerGateError('Scanner antimalware não concluiu a análise.', 503);

  let verdict: Record<string, unknown>;
  try {
    verdict = await response.json() as Record<string, unknown>;
  } catch {
    throw new ScannerGateError('Scanner antimalware devolveu um parecer inválido.', 503);
  }
  if (verdict?.clean !== true || typeof verdict.engine !== 'string' || verdict.engine.trim() === '') {
    throw new ScannerGateError(
      'Arquivo reprovado ou sem parecer conclusivo do scanner.',
      422,
      verdict?.clean === false,
    );
  }
  return {
    clean: true,
    engine: verdict.engine,
    signatureVersion: typeof verdict.signatureVersion === 'string' ? verdict.signatureVersion : null,
  };
}
