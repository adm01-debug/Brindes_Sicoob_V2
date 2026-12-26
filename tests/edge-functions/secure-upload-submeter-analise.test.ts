/**
 * EDG-34 — upload sem varredura e arquivo novo não podem passar como limpos.
 *
 * O `secure-upload` só consultava o hash na base do VirusTotal. Peça de arte é
 * sempre arquivo novo (404) e, sem a chave, o bloco inteiro era pulado: nos dois
 * casos o arquivo ia para o bucket `verified` sem uma única checagem. Os testes
 * travam a ordem e o caminho de falha, porque voltar ao comportamento antigo não
 * quebra nada visível — só deixa de proteger.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '../..');
const edge = readFileSync(resolve(ROOT, 'supabase/functions/secure-upload/index.ts'), 'utf8');

describe('secure-upload — varredura obrigatória', () => {
  it('recusa o upload quando o scanner não está configurado', () => {
    // A primeira ocorrência é o retorno do helper; a guarda do handler é a que recusa.
    const semChave = edge.indexOf('security_check_unavailable');
    expect(semChave).toBeGreaterThan(-1);
    expect(edge.slice(semChave - 400, semChave)).toContain('if (!vtApiKey) {');

    const guarda = edge.lastIndexOf('if (!vtApiKey) {', semChave);
    const bloco = edge.slice(guarda, semChave + 900);
    expect(bloco).toContain('security_check_unavailable');
    expect(bloco).toContain('403');
    expect(bloco).toContain('upload recusado');
  });

  it('arquivo novo no VirusTotal é submetido para análise, não liberado', () => {
    const novo = edge.indexOf('vtRes.status === 404');
    expect(novo).toBeGreaterThan(-1);

    const bloco = edge.slice(novo, novo + 600);
    expect(bloco).toContain('submeterParaAnalise(vtApiKey');
    expect(bloco).toContain('analise_pendente');
    // A frase anterior liberava o upload sem análise.
    expect(bloco).not.toContain('Permitido upload inicial');
  });

  it('a submissão usa o endpoint de upload do VirusTotal e o segredo no cabeçalho', () => {
    const inicio = edge.indexOf('export async function submeterParaAnalise');
    expect(inicio).toBeGreaterThan(-1);

    const funcao = edge.slice(inicio, edge.indexOf('// Buckets que aceitam upload verificado'));
    expect(funcao).toContain('https://www.virustotal.com/api/v3/files');
    expect(funcao).toContain('"x-apikey": vtApiKey');
    expect(funcao).toContain('form.append("file"');
    expect(funcao).toContain('analysis_id');
  });

  it('a checagem de hash acontece ANTES de gravar no bucket', () => {
    const consulta = edge.indexOf('api/v3/files/${hashHex}');
    const upload = edge.indexOf('.upload(fileName, fileBuffer');
    expect(consulta).toBeGreaterThan(-1);
    expect(upload).toBeGreaterThan(-1);
    expect(consulta).toBeLessThan(upload);
  });
});