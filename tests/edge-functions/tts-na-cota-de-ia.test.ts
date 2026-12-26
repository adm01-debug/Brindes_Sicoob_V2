/**
 * ADM-30 — a síntese de voz passa pela cota de IA.
 *
 * A ElevenLabs cobra por caractere. `elevenlabs-tts` era o único gerador de
 * custo fora do funil: qualquer usuário autenticado sintetizava até 5.000
 * caracteres por requisição sem limite de mês e sem registro em
 * `ai_usage_logs`. Os testes travam a ordem (reserva ANTES de gastar) e o
 * registro do consumo real, porque inverter a ordem volta a deixar a conta
 * aberta sem ninguém notar.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '../..');
const edge = readFileSync(resolve(ROOT, 'supabase/functions/elevenlabs-tts/index.ts'), 'utf8');

describe('elevenlabs-tts — cota e registro de consumo', () => {
  it('importa a reserva atômica e o registro do funil de IA', () => {
    expect(edge).toContain("from '../_shared/ai-usage.ts'");
    expect(edge).toContain('acquireAiQuota');
    expect(edge).toContain('logAiUsage');
  });

  it('reserva a cota ANTES de chamar a ElevenLabs', () => {
    // Regressão: reservar depois de sintetizar não impede gasto nenhum.
    const reserva = edge.indexOf('acquireAiQuota(');
    const chamada = edge.indexOf("fetchWithBreaker(\n      \"elevenlabs\"");
    expect(reserva).toBeGreaterThan(-1);
    expect(chamada).toBeGreaterThan(-1);
    expect(reserva).toBeLessThan(chamada);
  });

  it('cota esgotada responde 429 em vez de sintetizar', () => {
    expect(edge).toMatch(/QuotaExceededError[\s\S]{0,400}?status: 429/);
  });

  it('registra o consumo real em caracteres, que é como a ElevenLabs cobra', () => {
    expect(edge).toContain('input_chars: text.length');
    expect(edge).toContain("functionName: 'elevenlabs-tts'");
  });

  it('registra a falha do provedor, para a reserva ser auditável', () => {
    expect(edge).toMatch(/status: 'error'[\s\S]{0,200}?elevenlabs_\$\{response\.status\}/);
  });
});