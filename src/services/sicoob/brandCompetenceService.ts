import { supabase } from '@/integrations/supabase/client';

export interface BrandCompetence {
  id: string;
  user_id: string;
  cooperative_id: string | null;
  granted_by: string;
  granted_at: string;
  revoked_at: string | null;
  revoked_by: string | null;
  revocation_reason: string | null;
}

export interface PendingBrandArtwork {
  artwork_id: string;
  order_id: string;
  order_number: string;
  cooperative_id: string | null;
  cooperative_name: string | null;
  version: number;
  file_path: string;
  created_by: string;
  created_at: string;
}

// A migration de `sicoob_brand_competences` e das RPCs de competencia de marca
// (PLB-19/SIC-071) ainda nao foi aplicada ao banco em producao (depende do
// dono, regra 8), entao os tipos gerados do Supabase (`types.ts`) nao
// conhecem essas tabelas/funcoes. Mesmo padrao do `campaignService.ts`
// (PLB-13): uma fachada tipada local, em vez de `as any` espalhado.
type DbResult<T> = Promise<{ data: T | null; error: { message: string } | null }>;

interface BrandCompetenceSelectChain {
  order(column: string, options?: { ascending?: boolean }): DbResult<BrandCompetence[]>;
  eq(column: string, value: string | null): {
    order(column: string, options?: { ascending?: boolean }): DbResult<BrandCompetence[]>;
  };
  is(column: string, value: null): {
    order(column: string, options?: { ascending?: boolean }): DbResult<BrandCompetence[]>;
  };
}

interface BrandCompetenceDb {
  from(table: 'sicoob_brand_competences'): {
    select(columns?: string): BrandCompetenceSelectChain;
  };
  rpc(fn: 'grant_sicoob_brand_competence', args: { p_user_id: string; p_cooperative_id: string | null }): DbResult<string>;
  rpc(fn: 'revoke_sicoob_brand_competence', args: { p_id: string; p_reason: string }): DbResult<null>;
  rpc(fn: 'list_sicoob_pending_artworks_for_brand_actor', args?: Record<string, never>): DbResult<PendingBrandArtwork[]>;
}

const db = supabase as unknown as BrandCompetenceDb;

const COMPETENCE_COLUMNS =
  'id, user_id, cooperative_id, granted_by, granted_at, revoked_at, revoked_by, revocation_reason';

export const brandCompetenceService = {
  /** Lista as competências de marca ativas (ou todas, incluindo revogadas, se `includeRevoked`). */
  async list(includeRevoked = false): Promise<BrandCompetence[]> {
    const query = db.from('sicoob_brand_competences').select(COMPETENCE_COLUMNS);
    const { data, error } = includeRevoked
      ? await query.order('granted_at', { ascending: false })
      : await query.is('revoked_at', null).order('granted_at', { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  },

  async grant(userId: string, cooperativeId: string | null): Promise<string> {
    const { data, error } = await db.rpc('grant_sicoob_brand_competence', {
      p_user_id: userId,
      p_cooperative_id: cooperativeId,
    });
    if (error) throw new Error(error.message);
    if (!data) throw new Error('Concessão de competência não retornou identificador.');
    return data;
  },

  async revoke(id: string, reason: string): Promise<void> {
    const { error } = await db.rpc('revoke_sicoob_brand_competence', { p_id: id, p_reason: reason });
    if (error) throw new Error(error.message);
  },

  /** Fila de artes pendentes escopada pela competência de marca do ator autenticado. */
  async listPendingArtworkQueue(): Promise<PendingBrandArtwork[]> {
    const { data, error } = await db.rpc('list_sicoob_pending_artworks_for_brand_actor');
    if (error) throw new Error(error.message);
    return data ?? [];
  },
};