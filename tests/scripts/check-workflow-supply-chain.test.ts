import { describe, it, expect } from 'vitest';
import { auditarWorkflow } from '../../scripts/check-workflow-supply-chain.mjs';

const ids = (yml: string) => auditarWorkflow('x.yml', yml).map((v) => v.rule);
const BASE = 'on: push\npermissions:\n  contents: read\njobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n';
const SHA = 'a'.repeat(40);

describe('QA-35 — guarda de cadeia de suprimentos', () => {
  it('recusa action presa a tag móvel', () => {
    expect(ids(BASE + '      - uses: acme/deploy@v1\n')).toContain('action-sem-sha');
  });

  it('aceita action presa a SHA de 40 hex', () => {
    expect(ids(BASE + `      - uses: acme/deploy@${SHA}\n`)).not.toContain('action-sem-sha');
  });

  it('aceita chamada de workflow local', () => {
    expect(ids(BASE + '    uses: ./.github/workflows/outro.yml\n')).not.toContain('action-sem-sha');
  });

  it('aceita docker://', () => {
    expect(ids(BASE + '      - uses: docker://alpine:3.20\n')).not.toContain('action-sem-sha');
  });

  it('exige bloco permissions', () => {
    expect(ids('on: push\njobs:\n  a:\n    runs-on: ubuntu-latest\n')).toContain('permissions-ausente');
  });

  it('recusa write-all', () => {
    expect(ids('on: push\npermissions: write-all\njobs:\n')).toContain('permissao-escrita-ampla');
  });

  it('recusa pull_request_target', () => {
    expect(ids('on:\n  pull_request_target:\npermissions:\n  contents: read\n')).toContain('pull-request-target');
  });

  it('exige persist-credentials: false quando o job usa segredo', () => {
    const yml =
      BASE +
      `      - uses: actions/checkout@${SHA}\n` +
      '      - run: echo ${{ secrets.TOKEN }}\n';
    expect(ids(yml)).toContain('checkout-de-pr-com-segredo');
  });

  it('aceita o checkout quando persist-credentials: false está presente', () => {
    const yml =
      BASE +
      `      - uses: actions/checkout@${SHA}\n` +
      '        with:\n          persist-credentials: false\n' +
      '      - run: echo ${{ secrets.TOKEN }}\n';
    expect(ids(yml)).not.toContain('checkout-de-pr-com-segredo');
  });

  it('não exige persist-credentials em job sem segredo', () => {
    // e2e.yml tem 4 checkouts e só 1 job com segredo: marcar o arquivo inteiro
    // daria falso positivo e ensinaria a ignorar o gate.
    expect(ids(BASE + `      - uses: actions/checkout@${SHA}\n`)).not.toContain('checkout-de-pr-com-segredo');
  });

  it('respeita a allowlist por linha', () => {
    expect(ids('on: push\npermissions: write-all # supply-chain-allow: repo espelho\njobs:\n')).not.toContain(
      'permissao-escrita-ampla',
    );
  });
});
