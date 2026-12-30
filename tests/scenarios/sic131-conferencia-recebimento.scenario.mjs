// Executado pelo node:test. Precisa de um PostgreSQL descartável em SICOOB_TEST_DATABASE_URL;
// sem a variável o caso é pulado, para não exigir servidor de banco no runner padrão.
//
// Prova SIC-131: a conferência do pedido avulso grava recebido/avariado/faltante por
// item, abre ocorrência na divergência, não passa da quantidade pedida, não reaproveita
// comprovante e só é escrita pela RPC.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const databaseUrl = process.env.SICOOB_TEST_DATABASE_URL;
const MIGRATIONS = [
  '../../supabase/migrations/20261210120000_plb27_ocorrencias_de_pedido.sql',
  '../../supabase/migrations/20261226131000_sic131_conferencia_recebimento_pedido_avulso.sql',
].map((rel) => resolve(import.meta.dirname, rel));

const PA = '11111111-1111-1111-1111-111111111111';
const FORA = '99999999-9999-9999-9999-999999999999';
const ORDER = '22222222-2222-2222-2222-222222222222';
const ITEM = '33333333-3333-3333-3333-333333333333';
const DOC_1 = '44444444-4444-4444-4444-444444444444';
const DOC_2 = '55555555-5555-5555-5555-555555555555';
const DOC_3 = '88888888-0000-0000-0000-000000000003';
// Alvos que as guardas da RPC precisam recusar, cada um com comprovante válido.
const EM_PRODUCAO = {
  pedido: '66666666-0000-0000-0000-000000000001',
  item: '66666666-0000-0000-0000-000000000002',
  documento: '66666666-0000-0000-0000-000000000003',
};
const CONSOLIDADO = {
  pedido: '77777777-0000-0000-0000-000000000001',
  item: '77777777-0000-0000-0000-000000000002',
  documento: '77777777-0000-0000-0000-000000000003',
};
const IRMAO = {
  pedido: '88888888-0000-0000-0000-000000000001',
  item: '88888888-0000-0000-0000-000000000002',
  documento: '88888888-0000-0000-0000-000000000003',
};

async function preparar(client) {
  await client.query(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
    EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL;
    END $$;
    CREATE SCHEMA IF NOT EXISTS auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
      SELECT NULLIF(current_setting('test.uid', true), '')::uuid
    $$;
    CREATE TABLE public.sicoob_orders (id uuid PRIMARY KEY, status text NOT NULL, consolidation_id uuid);
    CREATE TABLE public.sicoob_order_items (
      id uuid PRIMARY KEY,
      order_id uuid NOT NULL REFERENCES public.sicoob_orders(id),
      product_name text NOT NULL,
      quantity integer NOT NULL
    );
    CREATE TABLE public.sicoob_document_registry (
      id uuid PRIMARY KEY, order_id uuid NOT NULL, purpose text NOT NULL, final_path text NOT NULL,
      status text NOT NULL, uploaded_by uuid NOT NULL,
      linked_at timestamptz, linked_entity text, linked_record_id uuid,
      CONSTRAINT sicoob_document_registry_linked_entity_check
        CHECK (linked_entity IS NULL OR linked_entity IN ('invoice','shipment','artwork'))
    );
    CREATE FUNCTION public.sicoob_actor_can_manage_fulfillment(p_actor_id uuid, p_order_id uuid)
      RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT p_actor_id = '${PA}'::uuid $$;
    CREATE FUNCTION public.sicoob_current_actor_can_read_order(p_order_id uuid)
      RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT auth.uid() = '${PA}'::uuid $$;
    GRANT USAGE ON SCHEMA public, auth TO authenticated;
  `);
  for (const migration of MIGRATIONS) await client.query(await readFile(migration, 'utf8'));
  await client.query(`
    INSERT INTO auth.users VALUES ('${PA}'), ('${FORA}');
    INSERT INTO public.sicoob_orders VALUES ('${ORDER}', 'in_transit', NULL);
    INSERT INTO public.sicoob_order_items VALUES ('${ITEM}', '${ORDER}', 'Caneca branca', 10);
    INSERT INTO public.sicoob_document_registry (id, order_id, purpose, final_path, status, uploaded_by) VALUES
      ('${DOC_1}', '${ORDER}', 'delivery_proof', '${ORDER}/delivery/a.png', 'clean', '${PA}'),
      ('${DOC_2}', '${ORDER}', 'delivery_proof', '${ORDER}/delivery/b.png', 'clean', '${PA}');
    INSERT INTO public.sicoob_orders VALUES
      ('${EM_PRODUCAO.pedido}', 'in_production', NULL),
      ('${CONSOLIDADO.pedido}', 'in_transit', gen_random_uuid());
    INSERT INTO public.sicoob_order_items VALUES
      ('${EM_PRODUCAO.item}', '${EM_PRODUCAO.pedido}', 'Caderno', 5),
      ('${CONSOLIDADO.item}', '${CONSOLIDADO.pedido}', 'Copo', 5);
    INSERT INTO public.sicoob_orders VALUES ('${IRMAO.pedido}', 'in_transit', NULL);
    INSERT INTO public.sicoob_order_items VALUES ('${IRMAO.item}', '${IRMAO.pedido}', 'Caneca branca', 10);
    INSERT INTO public.sicoob_document_registry (id, order_id, purpose, final_path, status, uploaded_by) VALUES
      ('${IRMAO.documento}', '${IRMAO.pedido}', 'delivery_proof', '${IRMAO.pedido}/delivery/e.png', 'clean', '${PA}');
    INSERT INTO public.sicoob_document_registry (id, order_id, purpose, final_path, status, uploaded_by) VALUES
      ('${EM_PRODUCAO.documento}', '${EM_PRODUCAO.pedido}', 'delivery_proof', '${EM_PRODUCAO.pedido}/delivery/c.png', 'clean', '${PA}'),
      ('${CONSOLIDADO.documento}', '${CONSOLIDADO.pedido}', 'delivery_proof', '${CONSOLIDADO.pedido}/delivery/d.png', 'clean', '${PA}');
  `);
}

async function como(client, uid, sql, params = []) {
  await client.query('SET ROLE authenticated');
  await client.query("SELECT set_config('test.uid', $1, false)", [uid]);
  try {
    return await client.query(sql, params);
  } finally {
    await client.query('RESET ROLE');
  }
}

const conferir = (client, uid, chave, documento, linha, observacao = null, pedido = ORDER) =>
  como(client, uid, 'SELECT public.sicoob_record_order_receipt($1, $2, $3, $4::jsonb, $5) AS id', [
    pedido,
    chave,
    documento,
    JSON.stringify([{ order_item_id: ITEM, ...linha }]),
    observacao,
  ]);

test('SIC-131: conferência por item do pedido avulso', { skip: !databaseUrl }, async () => {
  const { default: pg } = await import('pg');
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await preparar(client);
    const chave = 'aaaaaaaa-0000-0000-0000-000000000001';
    const linha = { received: 7, damaged: 1, missing: 1 };
    const nota = 'caixa amassada e uma unidade a menos';

    await assert.rejects(conferir(client, FORA, chave, DOC_1, linha, nota), { code: '42501' });
    await assert.rejects(conferir(client, PA, chave, DOC_1, linha), { code: '22023' });
    // A mensagem é conferida porque o comprovante inválido também devolve 23514.
    const recusar = (alvo, documento, itemId, erro) =>
      assert.rejects(
        conferir(client, PA, chave, documento, { order_item_id: itemId, received: 1 }, null, alvo),
        erro,
      );
    await recusar(EM_PRODUCAO.pedido, EM_PRODUCAO.documento, EM_PRODUCAO.item, {
      code: '23514',
      message: /depois do envio/,
    });
    await recusar(CONSOLIDADO.pedido, CONSOLIDADO.documento, CONSOLIDADO.item, {
      code: '23514',
      message: /lote consolidado/,
    });
    await recusar(ORDER, DOC_1, EM_PRODUCAO.item, { code: '22023', message: /nao pertence/ });

    const primeira = await conferir(client, PA, chave, DOC_1, linha, nota);
    const reenvio = await conferir(client, PA, chave, DOC_1, linha, nota);
    assert.equal(reenvio.rows[0].id, primeira.rows[0].id);

    const outra = 'aaaaaaaa-0000-0000-0000-000000000002';
    await assert.rejects(conferir(client, PA, outra, DOC_1, { received: 1 }), { code: '23514' });
    await assert.rejects(conferir(client, PA, outra, DOC_2, { received: 2 }), { code: '23514' });

    // O comprovante de um pedido nunca serve na conferencia de outro: o proprio
    // SELECT exige order_id = p_order_id, entao a conferencia cruzada morre na
    // guarda do arquivo, mesmo com o mesmo dono e a mesma chave de envio.
    const cruzado = (pedido, chave, documento, itemId) =>
      conferir(client, PA, chave, documento, { order_item_id: itemId, received: 1 }, null, pedido);
    await assert.rejects(cruzado(ORDER, 'aaaaaaaa-0000-0000-0000-00000000c001', DOC_3, ITEM), {
      code: '23514',
      message: /ja utilizado/,
    });
    await assert.rejects(cruzado(IRMAO.pedido, 'aaaaaaaa-0000-0000-0000-00000000c002', DOC_1, IRMAO.item), {
      code: '23514',
      message: /ja utilizado/,
    });
    // Reenvio com chave nova para o mesmo arquivo do pedido: nao herda o
    // comprovante, tem de falhar e nao pode trocar o dono do arquivo.
    await assert.rejects(conferir(client, PA, 'aaaaaaaa-0000-0000-0000-00000000c900', DOC_3, { received: 1 }), {
      code: '23514',
    });
    await conferir(client, PA, outra, DOC_2, { received: 1 });

    // O arquivo conferido continua ligado a primeira conferencia que o usou: a
    // recusa acima nao pode ter trocado o dono do registro de documentos.
    const dono = await client.query(
      "SELECT linked_record_id::text AS id FROM public.sicoob_document_registry WHERE id = $1",
      [DOC_1],
    );
    assert.equal(dono.rows[0].id, primeira.rows[0].id);
    const ocorrencias = await client.query(
      'SELECT categoria FROM public.sicoob_order_incidents WHERE order_item_id = $1 ORDER BY 1',
      [ITEM],
    );
    assert.deepEqual(
      ocorrencias.rows.map((row) => row.categoria),
      ['avaria', 'falta'],
    );

    const lido = await como(
      client,
      PA,
      'SELECT count(*)::int AS n FROM public.sicoob_order_receipts',
    );
    assert.equal(lido.rows[0].n, 2);
    const negado = await como(
      client,
      FORA,
      'SELECT count(*)::int AS n FROM public.sicoob_order_receipts',
    );
    assert.equal(negado.rows[0].n, 0);
    await assert.rejects(
      como(client, PA, 'UPDATE public.sicoob_order_receipt_items SET missing_quantity = 0'),
      { code: '42501' },
    );
  } finally {
    await client.end();
  }
});
