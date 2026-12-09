import { describe, expect, it } from 'vitest';
import {
  DESTINO_FORM_INICIAL,
  PREFIXO_SECRET_REF,
  descreverTentativas,
  destinoSchema,
  gerarSecretRef,
  mascararUrl,
  rotuloDeStatus,
} from '@/lib/notification-webhooks';

const valido = { ...DESTINO_FORM_INICIAL, name: 'CRM', system: 'CRM', url: 'https://crm.exemplo.com/hook?token=abc', events: ['quote.created'] };

describe('destinoSchema', () => {
  it('aceita um destino válido e normaliza o sistema para minúsculas', () => {
    const r = destinoSchema.safeParse(valido);
    expect(r.success).toBe(true);
    expect(r.success && r.data.system).toBe('crm');
  });

  it.each([
    ['http', 'http://crm.exemplo.com/hook'],
    ['sem esquema', 'crm.exemplo.com'],
    ['localhost', 'https://localhost/hook'],
    ['IPv4', 'https://10.0.0.5/hook'],
    ['IPv6', 'https://[::1]/hook'],
    ['com espaço', 'https://crm.exemplo.com/a b'],
    ['grande demais', 'https://crm.exemplo.com/' + 'a'.repeat(2100)],
  ])('recusa URL %s', (_n, url) => {
    expect(destinoSchema.safeParse({ ...valido, url }).success).toBe(false);
  });

  it('exige ao menos um evento, nome e sistema válidos', () => {
    expect(destinoSchema.safeParse({ ...valido, events: [] }).success).toBe(false);
    expect(destinoSchema.safeParse({ ...valido, name: '  ' }).success).toBe(false);
    expect(destinoSchema.safeParse({ ...valido, system: 'com espaço' }).success).toBe(false);
  });

  it('respeita as faixas do banco: repetições 0..10 e espera 10..3600 s', () => {
    expect(destinoSchema.safeParse({ ...valido, max_retries: 11 }).success).toBe(false);
    expect(destinoSchema.safeParse({ ...valido, max_retries: -1 }).success).toBe(false);
    expect(destinoSchema.safeParse({ ...valido, retry_delay_seconds: 9 }).success).toBe(false);
    expect(destinoSchema.safeParse({ ...valido, retry_delay_seconds: 3601 }).success).toBe(false);
    expect(destinoSchema.safeParse({ ...valido, max_retries: 0, retry_delay_seconds: 10 }).success).toBe(true);
    expect(destinoSchema.safeParse({ ...valido, max_retries: 1.5 }).success).toBe(false);
  });
});

describe('gerarSecretRef', () => {
  it('usa o prefixo aceito pela allowlist e o formato exigido pelo CHECK do banco', () => {
    const ref = gerarSecretRef();
    expect(ref.startsWith(PREFIXO_SECRET_REF)).toBe(true);
    expect(ref).toMatch(/^OUTBOUND_WEBHOOK_SECRET_[A-Z0-9_]{1,40}$/);
    expect(gerarSecretRef()).not.toBe(ref);
  });
});

describe('mascararUrl', () => {
  it('esconde caminho e query, que costumam carregar token', () => {
    expect(mascararUrl('https://hooks.exemplo.com/services/T000/B000/XXXX?k=1')).toBe('https://hooks.exemplo.com/…');
    expect(mascararUrl('lixo')).toBe('URL inválida');
  });
});

describe('descreverTentativas', () => {
  it('reflete o que a edge aplica (espera ≤ 15 s, orçamento de 45 s)', () => {
    expect(descreverTentativas(3, 10)).toBe('1 tentativa + até 3 repetições, 10 s entre elas');
    expect(descreverTentativas(10, 60)).toBe('1 tentativa + até 3 repetições, 15 s entre elas');
    expect(descreverTentativas(1, 10)).toBe('1 tentativa + até 1 repetição, 10 s entre elas');
    expect(descreverTentativas(0, 60)).toBe('1 tentativa, sem repetição');
  });
});

describe('rotuloDeStatus', () => {
  it('mostra HTTP quando há status e "Sem resposta" quando a rede falhou', () => {
    expect(rotuloDeStatus(200, true)).toBe('HTTP 200');
    expect(rotuloDeStatus(null, false)).toBe('Sem resposta');
  });
});
