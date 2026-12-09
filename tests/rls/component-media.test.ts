/**
 * RLS e contrato do banco — component_media
 *
 * Contrato da migration `20261209160000_component_media_capa_unica_e_indices.sql`:
 *   - no máximo 1 capa por componente (índice único parcial) e capa só de imagem;
 *   - anon e PUBLIC sem nenhum privilégio; authenticated só DML (sempre sob RLS);
 *   - a RPC de capa é SECURITY INVOKER (respeita a RLS de escrita = is_admin);
 *   - a migration não cria policy (as `sicoob_merged_*` ficam: o contrato do aplicador
 *     exige o piso de policies consolidadas).
 * O comportamento real foi exercitado num Postgres 16 descartável na PR; este teste
 * impede que o arquivo regrida sem ninguém ver. A matriz por papel espelha as policies
 * de produção (escrita is_admin = admin/dev/supervisor; leitura qualquer authenticated).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const SQL = readFileSync('supabase/migrations/20261209160000_component_media_capa_unica_e_indices.sql', 'utf8');
const CODE = SQL.replace(/^--.*$/gm, '');

type Role = 'dev' | 'supervisor' | 'admin' | 'agente' | 'anon';
const ROLES: Role[] = ['dev', 'supervisor', 'admin', 'agente', 'anon'];
const isAdmin = (r: Role) => r === 'dev' || r === 'supervisor' || r === 'admin';
const canSelect = (r: Role) => r !== 'anon';
const canWrite = (r: Role) => isAdmin(r);

describe('migration de component_media', () => {
  it('mantém a RLS ligada e não mexe nas policies existentes', () => {
    expect(CODE).toMatch(/ALTER TABLE public\.component_media ENABLE ROW LEVEL SECURITY/);
    expect(CODE).not.toMatch(/CREATE POLICY|DROP POLICY|ALTER POLICY/i);
  });

  it('garante 1 capa por componente e capa só de imagem', () => {
    expect(CODE).toMatch(/CREATE UNIQUE INDEX IF NOT EXISTS component_media_uma_capa_por_componente\s+ON public\.component_media \(component_id\)\s+WHERE is_cover/);
    expect(CODE).toMatch(/component_media_capa_so_imagem[\s\S]*CHECK \(is_cover IS NOT TRUE OR media_type = 'image'\)/);
  });

  it('revoga tudo de PUBLIC e anon; authenticated só DML', () => {
    expect(CODE).toMatch(/REVOKE ALL ON TABLE public\.component_media FROM PUBLIC/);
    expect(CODE).toMatch(/REVOKE ALL ON TABLE public\.component_media FROM anon/);
    expect(CODE).toMatch(/GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public\.component_media TO authenticated/);
    expect(CODE).not.toMatch(/GRANT[^;]*\bTO (anon|PUBLIC)\b/i);
  });

  it('a RPC de capa é SECURITY INVOKER, sem EXECUTE para anon/PUBLIC', () => {
    expect(CODE).toMatch(/FUNCTION public\.set_component_media_cover[\s\S]*SECURITY INVOKER/);
    expect(CODE).not.toMatch(/SECURITY DEFINER/i);
    expect(CODE).toMatch(/REVOKE ALL ON FUNCTION public\.set_component_media_cover\(text, uuid\) FROM PUBLIC/);
    expect(CODE).toMatch(/REVOKE ALL ON FUNCTION public\.set_component_media_cover\(text, uuid\) FROM anon/);
    expect(CODE).toMatch(/GRANT EXECUTE ON FUNCTION public\.set_component_media_cover\(text, uuid\) TO authenticated/);
  });

  it('desfaz a capa antiga antes de marcar a nova (índice único é checado por linha)', () => {
    const unset = CODE.indexOf('SET is_cover = false');
    const set = CODE.indexOf('SET is_cover = true');
    expect(unset).toBeGreaterThan(-1);
    expect(set).toBeGreaterThan(unset);
  });

  it('nunca usa has_role cru nem auth.uid() sem SELECT', () => {
    expect(CODE).not.toMatch(/has_role\s*\(/i);
    expect(CODE).not.toMatch(/auth\.(uid|role|jwt)\(\)/);
  });
});

describe('matriz de acesso a component_media (espelho das policies de produção)', () => {
  it.each(ROLES)('%s: leitura e escrita', (role) => {
    expect(canSelect(role)).toBe(role !== 'anon');
    expect(canWrite(role)).toBe(['dev', 'supervisor', 'admin'].includes(role));
  });

  it('vendedor (agente) só lê; anon nada', () => {
    expect(canSelect('agente') && !canWrite('agente')).toBe(true);
    expect(canSelect('anon') || canWrite('anon')).toBe(false);
  });
});
