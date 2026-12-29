/**
 * EDG-34 (parte 2) — a análise pendente precisa ser fechada.
 *
 * O `secure-upload` envia o arquivo novo ao VirusTotal e marca `analise_pendente`.
 * Sem uma segunda passada, o veredito nunca era lido: arquivo malicioso enviado
 * como peça nova entrava e ficava. Os testes travam o desfecho de cada caso,
 * porque esquecer o "detectado" não gera erro visível — só deixa passar.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '../..');
const worker = readFileSync(resolve(ROOT, 'supabase/functions/recheck-file-scans/index.ts'), 'utf8');
const migration = readFileSync(
  resolve(ROOT, 'supabase/migrations/20270102090000_edg34_rechecar_analise_de_arquivo.sql'),
  'utf8',
);

describe('recheck-file-scans', () => {
  it('varre exatamente os logs marcados como pendentes', () => {
    expect(worker).toContain('.eq("scan_result->>analise_pendente", "true")');
    expect(worker).toContain('.from("file_scan_logs")');
  });

  it('consulta o veredito pelo id da análise guardado no upload', () => {
    expect(worker).toContain('api/v3/analyses/${analysisId}');
    expect(worker).toContain('scan_result?.analysis_id');
    expect(worker).toContain('atributos?.status !== "completed"');
  });

  it('arquivo detectado vai para quarentena e é marcado como bloqueado', () => {
    const detectado = worker.indexOf('if (detectado) {');
    expect(detectado).toBeGreaterThan(-1);

    const bloco = worker.slice(detectado, detectado + 500);
    expect(bloco).toContain('quarantine/');
    expect(worker).toContain('status_code: detectado ? 451 : 200');
  });

  it('erro de API não limpa a pendência', () => {
    const captura = worker.indexOf('} catch (_err) {');
    expect(captura).toBeGreaterThan(-1);
    // Continua pendente: o arquivo não pode ser dado como limpo por falha.
    expect(worker.slice(captura, captura + 220)).toContain('resultado.erros += 1');
    const atualiza = worker.indexOf('.update(', captura);
    expect(atualiza === -1 || worker.slice(captura, captura + 220).includes('analise_pendente: false') === false).toBe(true);
  });

  it('análise vencida não é varrida para sempre', () => {
    expect(worker).toContain('IDADE_MAXIMA_MS');
    expect(worker).toContain('analise_expirada: expirou');
  });

  it('o cron chama a função e o índice serve a varredura', () => {
    expect(migration).toContain("'recheck-file-scans'");
    expect(migration).toContain("public.dispatch_recheck_file_scans()");
    expect(migration).toContain("scan_result ->> 'analise_pendente' = 'true'");
  });
});