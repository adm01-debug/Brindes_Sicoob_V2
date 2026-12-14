import { describe, expect, it } from 'vitest';
import { buildKitTemplatePayload } from '@/pages/admin/KitTemplatesAdminPage';

const base = {
  name: 'Kit Boas-vindas',
  description: '',
  category: '',
  color: '#3B82F6',
  icon: 'Gift',
  tag: '',
  total_price: 0,
  is_active: false,
};

describe('buildKitTemplatePayload', () => {
  it('omite itens e personalização ao editar um template existente', () => {
    const payload = buildKitTemplatePayload({ ...base, id: 'kit-1', total_price: 149.9 });

    expect(payload).not.toHaveProperty('items_data');
    expect(payload).not.toHaveProperty('personalization_data');
    expect(payload).toMatchObject({
      id: 'kit-1',
      name: 'Kit Boas-vindas',
      description: null,
      category: 'Geral',
      tag: null,
      total_price: 149.9,
      is_active: false,
    });
  });

  it('cria o template com itens e personalização vazios', () => {
    const payload = buildKitTemplatePayload({ ...base });

    expect(payload.id).toBeUndefined();
    expect(payload.items_data).toEqual([]);
    expect(payload.personalization_data).toEqual({});
  });
});
