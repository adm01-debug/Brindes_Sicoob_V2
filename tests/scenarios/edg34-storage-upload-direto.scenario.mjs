// Executado pelo node:test. Precisa de um PostgreSQL descartavel em SICOOB_TEST_DATABASE_URL;
// sem a variavel o caso e pulado.
//
// Prova EDG-34: depois da migration, o caminho direto do storage so aceita imagem raster,
// nunca em `verified/`, e os fluxos em uso continuam passando. As funcoes de storage e as
// policies de partida sao as medidas em producao em 26/12/2026.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const databaseUrl = process.env.SICOOB_TEST_DATABASE_URL;
const MIGRATION = resolve(
  import.meta.dirname,
  '../../supabase/migrations/20261226132000_edg34_upload_direto_no_storage_so_imagem.sql',
);
const DONO = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const OUTRO = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const PI = 'personalization-images';
const ART = 'mockup-art-files';
const SEC = 'personalization-images-secondary';

const PRODUCAO = `
  CREATE SCHEMA IF NOT EXISTS auth;
  CREATE SCHEMA IF NOT EXISTS storage;
  DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  END $$;
  CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
    SELECT NULLIF(current_setting('test.uid', true), '')::uuid
  $$;
  CREATE OR REPLACE FUNCTION storage.extension(name text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
    SELECT reverse(split_part(reverse((string_to_array(name, '/'))[array_length(string_to_array(name, '/'), 1)]), '.', 1))
  $$;
  CREATE OR REPLACE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$
    SELECT (string_to_array(name, '/'))[1 : array_length(string_to_array(name, '/'), 1) - 1]
  $$;
  CREATE TABLE storage.objects (bucket_id text, name text, owner uuid);
  ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
  GRANT SELECT, INSERT, UPDATE ON storage.objects TO authenticated;
  GRANT USAGE ON SCHEMA storage, auth TO authenticated;

  CREATE POLICY "leitura de teste" ON storage.objects FOR SELECT TO authenticated USING (true);
  CREATE POLICY "Acesso de inserção para usuários autenticados em personalization-images" ON storage.objects
    FOR INSERT TO authenticated WITH CHECK (bucket_id = '${PI}');
  CREATE POLICY "Users can upload own personalization images" ON storage.objects
    FOR INSERT TO authenticated WITH CHECK (bucket_id = '${PI}' AND owner = (SELECT auth.uid())
      AND (storage.foldername(name))[1] IS NOT NULL AND (storage.foldername(name))[1] <> 'verified'
      AND storage.extension(name) = ANY (ARRAY['jpg','jpeg','png','webp','gif','avif','heic','bmp']));
  CREATE POLICY "Authenticated users can update own personalization images" ON storage.objects
    FOR UPDATE TO authenticated USING (bucket_id = '${PI}' AND owner = auth.uid())
    WITH CHECK (bucket_id = '${PI}' AND owner = auth.uid());
  CREATE POLICY "Users can upload their own art files" ON storage.objects
    FOR INSERT TO authenticated WITH CHECK (bucket_id = '${ART}' AND (storage.foldername(name))[1] = auth.uid()::text);
  CREATE POLICY "Users upload own art files to storage" ON storage.objects
    FOR INSERT TO public WITH CHECK (bucket_id = '${ART}' AND auth.uid()::text = (storage.foldername(name))[1]);
  CREATE POLICY "Users update own art files in storage" ON storage.objects
    FOR UPDATE TO public USING (bucket_id = '${ART}' AND auth.uid()::text = (storage.foldername(name))[1]);
  CREATE POLICY "Authenticated upload personalization secondary" ON storage.objects
    FOR INSERT TO authenticated WITH CHECK (bucket_id = '${SEC}');
`;

async function comBanco(executar, antes = '') {
  const { default: pg } = await import('pg');
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query(
      'DROP SCHEMA IF EXISTS storage CASCADE; DROP SCHEMA IF EXISTS auth CASCADE;',
    );
    await client.query(PRODUCAO + antes);
    await executar(client, await readFile(MIGRATION, 'utf8'));
  } finally {
    await client.end();
  }
}

async function comoUsuario(client, sql, params) {
  await client.query("SELECT set_config('test.uid', $1, false)", [DONO]);
  await client.query('SET ROLE authenticated');
  try {
    return await client.query(sql, params);
  } finally {
    await client.query('RESET ROLE');
  }
}

const enviar = (client, bucket, name, owner = DONO) =>
  comoUsuario(client, 'INSERT INTO storage.objects VALUES ($1,$2,$3)', [bucket, name, owner]);
const renomear = (client, de, para) =>
  comoUsuario(client, 'UPDATE storage.objects SET name = $2 WHERE name = $1', [de, para]);
const negado = (promessa) => assert.rejects(promessa, (e) => e.code === '42501');

test('fluxos diretos em uso continuam passando', async (t) => {
  if (!databaseUrl) return t.skip('SICOOB_TEST_DATABASE_URL ausente');
  await comBanco(async (client, migration) => {
    await client.query(migration);
    await client.query(migration); // idempotente
    await enviar(client, PI, 'products/1699999999-abc.JPG');
    await enviar(client, PI, 'products/1699999999-abc.jfif');
    await enviar(client, PI, 'pilots/pedido-1/0.8347213.png');
    await enviar(client, ART, `${DONO}/logos/1699999999-SKU-silk.png`);
    await enviar(client, ART, `${DONO}/logos/1699999999-SKU-silk.jpeg`);
    await enviar(client, ART, `${DONO}/mockup-layouts/layout-1.jpg`);
    await renomear(
      client,
      `${DONO}/mockup-layouts/layout-1.jpg`,
      `${DONO}/mockup-layouts/layout-2.jpg`,
    );
  });
});

test('arquivo nao-imagem, verified/ e pasta alheia sao recusados no direto', async (t) => {
  if (!databaseUrl) return t.skip('SICOOB_TEST_DATABASE_URL ausente');
  await comBanco(async (client, migration) => {
    await enviar(client, PI, 'products/virus.exe'); // o furo, antes da migration
    await client.query('TRUNCATE storage.objects');
    await client.query(migration);
    await negado(enviar(client, PI, 'products/virus.exe'));
    await negado(enviar(client, PI, 'verified/uploads/arte.png'));
    await negado(enviar(client, PI, 'products/pagina.svg'));
    await negado(enviar(client, ART, `${DONO}/mockup-art/logo.ai`));
    await negado(enviar(client, ART, `${DONO}/verified/mockup-art/logo.png`));
    await negado(enviar(client, ART, `${OUTRO}/logos/logo.png`));
    await negado(enviar(client, SEC, 'qualquer/coisa.png'));
    await enviar(client, PI, 'products/ok.png');
    await negado(renomear(client, 'products/ok.png', 'verified/uploads/ok.png'));
    await negado(renomear(client, 'products/ok.png', 'products/ok.exe'));
    await enviar(client, ART, `${DONO}/logos/ok.png`);
    await negado(renomear(client, `${DONO}/logos/ok.png`, `${DONO}/verified/mockup-art/ok.png`));
    await negado(renomear(client, `${DONO}/logos/ok.png`, `${DONO}/logos/ok.cdr`));
    // Arquivo gravado pela edge (service_role) nao pode ser sobrescrito pelo dono.
    const varrido = `${DONO}/verified/mockup-art/arte.png`;
    await client.query('INSERT INTO storage.objects VALUES ($1,$2,NULL)', [ART, varrido]);
    await negado(renomear(client, varrido, varrido));
  });
});

test('policy de escrita desconhecida sem filtro aborta a aplicacao', async (t) => {
  if (!databaseUrl) return t.skip('SICOOB_TEST_DATABASE_URL ausente');
  await comBanco(async (client, migration) => {
    await assert.rejects(client.query(migration), /EDG-34.*sobra aberta/);
  }, `CREATE POLICY "sobra aberta" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = '${ART}');`);
});

test('o bloco Down devolve exatamente as policies anteriores', async (t) => {
  if (!databaseUrl) return t.skip('SICOOB_TEST_DATABASE_URL ausente');
  await comBanco(async (client, migration) => {
    const policies = async () =>
      (
        await client.query(
          `SELECT policyname, roles::text, cmd, qual, with_check FROM pg_policies
            WHERE schemaname = 'storage' AND tablename = 'objects' ORDER BY policyname`,
        )
      ).rows;
    const antes = await policies();
    const down = migration
      .split('-- Down (reversao)')[1]
      .split('\n')
      .filter((linha) => linha.startsWith('--   '))
      .map((linha) => linha.slice(5))
      .join('\n');
    await client.query(migration);
    await client.query(down);
    assert.deepEqual(await policies(), antes);
  });
});
