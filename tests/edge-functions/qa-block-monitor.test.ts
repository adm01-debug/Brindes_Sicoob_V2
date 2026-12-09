import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  avaliarBlocos,
  blocosParaNotificar,
  LIMITE_ERROS_NA_JANELA,
  montarAviso,
  TELEMETRIA_OFFLINE_MS,
  type Medicoes,
} from '../../supabase/functions/qa-block-monitor/verificacoes';

const AGORA = Date.parse('2026-12-09T12:00:00.000Z');
const ha = (ms: number) => new Date(AGORA - ms).toISOString();

const SAUDAVEL: Medicoes = {
  erros: 0,
  violacoesRls: 0,
  ultimaTelemetriaEm: ha(60_000),
  agora: AGORA,
};

describe('qa-block-monitor — regras de bloqueio', () => {
  it('sem erro, sem RLS e com telemetria recente não há bloco', () => {
    expect(avaliarBlocos(SAUDAVEL)).toEqual([]);
  });

  it('erro abaixo do limite não bloqueia; no limite vira ERROR_SPIKE', () => {
    expect(avaliarBlocos({ ...SAUDAVEL, erros: LIMITE_ERROS_NA_JANELA - 1 })).toEqual([]);
    const blocos = avaliarBlocos({ ...SAUDAVEL, erros: LIMITE_ERROS_NA_JANELA });
    expect(blocos.map((b) => b.type)).toEqual(['ERROR_SPIKE']);
    expect(blocos[0]?.count).toBe(LIMITE_ERROS_NA_JANELA);
  });

  it('qualquer violação de RLS vira RLS_VIOLATION com a contagem', () => {
    const blocos = avaliarBlocos({ ...SAUDAVEL, violacoesRls: 1 });
    expect(blocos).toHaveLength(1);
    expect(blocos[0]).toMatchObject({ type: 'RLS_VIOLATION', count: 1 });
  });

  it('telemetria parada só bloqueia depois de 10 minutos', () => {
    expect(avaliarBlocos({ ...SAUDAVEL, ultimaTelemetriaEm: ha(TELEMETRIA_OFFLINE_MS) })).toEqual([]);
    const blocos = avaliarBlocos({ ...SAUDAVEL, ultimaTelemetriaEm: ha(TELEMETRIA_OFFLINE_MS + 1) });
    expect(blocos.map((b) => b.type)).toEqual(['TELEMETRY_OFFLINE']);
  });

  it('tabela de telemetria vazia conta como telemetria parada', () => {
    expect(avaliarBlocos({ ...SAUDAVEL, ultimaTelemetriaEm: null }).map((b) => b.type)).toEqual([
      'TELEMETRY_OFFLINE',
    ]);
  });

  it('o caso real de produção (última linha em 04/12) acusa TELEMETRY_OFFLINE', () => {
    const blocos = avaliarBlocos({ ...SAUDAVEL, ultimaTelemetriaEm: '2026-12-04T20:47:51.945Z' });
    expect(blocos.map((b) => b.type)).toEqual(['TELEMETRY_OFFLINE']);
  });

  it('vários problemas ao mesmo tempo geram um bloco de cada tipo', () => {
    const blocos = avaliarBlocos({
      erros: 25,
      violacoesRls: 2,
      ultimaTelemetriaEm: ha(3_600_000),
      agora: AGORA,
    });
    expect(blocos.map((b) => b.type)).toEqual(['ERROR_SPIKE', 'RLS_VIOLATION', 'TELEMETRY_OFFLINE']);
  });
});

describe('qa-block-monitor — avisos', () => {
  const todos = avaliarBlocos({ erros: 25, violacoesRls: 2, ultimaTelemetriaEm: null, agora: AGORA });

  it('ERROR_SPIKE nunca gera aviso (o error-monitor já avisa)', () => {
    expect(blocosParaNotificar(todos, new Set()).map((b) => b.type)).toEqual([
      'RLS_VIOLATION',
      'TELEMETRY_OFFLINE',
    ]);
  });

  it('TELEMETRY_OFFLINE não repete dentro da janela de dedupe', () => {
    const avisar = blocosParaNotificar(todos, new Set(['TELEMETRY_OFFLINE']));
    expect(avisar.map((b) => b.type)).toEqual(['RLS_VIOLATION']);
  });

  it('RLS_VIOLATION avisa sempre, mesmo já avisado na última hora', () => {
    const avisar = blocosParaNotificar(todos, new Set(['RLS_VIOLATION', 'TELEMETRY_OFFLINE']));
    expect(avisar.map((b) => b.type)).toEqual(['RLS_VIOLATION']);
  });

  it('o texto do aviso traz só tipo e contagem, sem dado de cliente', () => {
    const aviso = montarAviso({ type: 'RLS_VIOLATION', count: 3, message: 'x' });
    expect(aviso).toMatchObject({ category: 'security', type: 'error' });
    expect(aviso.message).toContain('3 violações');
    expect(montarAviso({ type: 'TELEMETRY_OFFLINE', message: 'x' }).category).toBe('system');
  });
});

describe('qa-block-monitor — contrato do handler', () => {
  const edge = readFileSync(resolve(process.cwd(), 'supabase/functions/qa-block-monitor/index.ts'), 'utf8');
  const regras = readFileSync(
    resolve(process.cwd(), 'supabase/functions/qa-block-monitor/verificacoes.ts'),
    'utf8',
  );

  it('não filtra severity = critical (valor que nenhuma escrita produz)', () => {
    expect(edge).not.toMatch(/\.eq\(\s*['"]severity['"],\s*['"]critical['"]/);
    expect(regras).not.toMatch(/['"]critical['"]/);
    expect(edge).toContain('.eq("severity", "error")');
  });

  it('cron entra por credencial interna e humano exige papel dev', () => {
    expect(edge).toContain('requireInternalService(req)');
    expect(edge).toMatch(/authorize\(req,\s*\{\s*requireRole:\s*"dev",\s*enforceServerSide:\s*true\s*\}\)/);
    // a credencial interna é checada antes da autorização por JWT
    expect(edge.indexOf('requireInternalService(req)')).toBeLessThan(edge.indexOf('authorize(req'));
  });

  it('persiste cada verificação e só avisa no cron', () => {
    expect(edge).toContain('.from("qa_block_monitor_runs")');
    expect(edge).toContain('trigger === "cron"');
  });

  it('falha de leitura ou gravação vira 500, nunca "sem bloqueios"', () => {
    expect(edge).toContain('telemetry_query_failed');
    expect(edge).toContain('run_insert_failed');
    expect(edge).toMatch(/status:\s*500/);
  });
});

describe('qa-block-monitor — migration da tabela de histórico', () => {
  const sql = readFileSync(
    resolve(process.cwd(), 'supabase/migrations/20261209110000_qa_block_monitor_runs.sql'),
    'utf8',
  );

  it('liga RLS, nega anon e deixa a escrita só para service_role', () => {
    expect(sql).toContain('ENABLE ROW LEVEL SECURITY');
    expect(sql).toContain('FROM anon');
    expect(sql).toContain('GRANT SELECT ON TABLE public.qa_block_monitor_runs TO authenticated');
    expect(sql).toContain('GRANT ALL ON TABLE public.qa_block_monitor_runs TO service_role');
    expect(sql).not.toMatch(/FOR\s+(INSERT|UPDATE|DELETE|ALL)/i);
  });

  it('leitura pelo helper semântico, nunca has_role cru', () => {
    expect(sql).toContain('USING (public.can_view_telemetry(auth.uid()))');
    expect(sql).not.toMatch(/has_role\s*\(/i);
  });

  it('não agenda cron (publicar e agendar é decisão do dono)', () => {
    expect(sql).not.toMatch(/cron\.schedule/i);
    expect(sql).not.toMatch(/CONCURRENTLY/i);
  });
});
