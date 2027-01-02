import { logger } from '@/lib/logger';
import type { CorClassificada } from '@/lib/paleta-cooperativa';
import { invokeExternalDb } from './bridge';

/**
 * Cadastro de cores do Gifts: `color_id` da variante → grupo e variação.
 * Se a leitura falhar, o mapa volta vazio e nenhuma cor é aprovada.
 */
export async function fetchCadastroDeCores(): Promise<Map<string, CorClassificada>> {
  try {
    const [variacoes, grupos] = await Promise.all([
      invokeExternalDb<{ id: string; slug: string; group_id: string }>({
        table: 'color_variations',
        operation: 'select',
        select: 'id, slug, group_id',
        filters: { is_active: true },
        limit: 500,
      }),
      invokeExternalDb<{ id: string; slug: string }>({
        table: 'color_groups',
        operation: 'select',
        select: 'id, slug',
        filters: { is_active: true },
        limit: 100,
      }),
    ]);
    const grupoPorId = new Map((grupos.records ?? []).map((grupo) => [grupo.id, grupo.slug]));
    return new Map(
      (variacoes.records ?? []).map((variacao) => [
        variacao.id,
        { variationSlug: variacao.slug, groupSlug: grupoPorId.get(variacao.group_id) },
      ]),
    );
  } catch (error) {
    logger.warn('Não foi possível ler o cadastro de cores:', error);
    return new Map();
  }
}
