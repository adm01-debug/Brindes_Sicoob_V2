// Executado pelo node:test. Precisa de um PostgreSQL descartavel em SICOOB_TEST_DATABASE_URL;
// sem a variavel o caso e pulado, para nao exigir servidor de banco no runner padrao.
//
// Prova EXT-AUD10-06: o bucket `personalization-images` so aceita upload do dono,
// em pasta funcional, com extensao de imagem. A pasta `verified/` - que carrega a
// semantica de "passou pelo scanner" - fica reservada ao service_role.
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const databaseUrl = process.env.SICOOB_TEST_DATABASE_URL;
const MIGRATION = resolve(
  import.meta.dirname,
  "../../supabase/migrations/20261218180000_aud10_06_storage_personalization_upload.sql",
);
const DONO = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const OUTRO = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const BUCKET = "personalization-images";

async function comBancoDescartavel(executar) {
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query(`
      CREATE SCHEMA IF NOT EXISTS auth;
      CREATE SCHEMA IF NOT EXISTS storage;
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
      END
      $$;
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
        SELECT NULLIF(current_setting('test.uid', true), '')::uuid
      $$;

      -- Helpers do storage-api reproduzidos com a mesma semantica.
      CREATE OR REPLACE FUNCTION storage.foldername(name text) RETURNS text[]
        LANGUAGE sql IMMUTABLE AS $$
          SELECT (string_to_array($1, '/'))[1:array_length(string_to_array($1, '/'), 1) - 1]
        $$;
      CREATE OR REPLACE FUNCTION storage.filename(name text) RETURNS text
        LANGUAGE sql IMMUTABLE AS $$
          SELECT (string_to_array($1, '/'))[array_length(string_to_array($1, '/'), 1)]
        $$;
      CREATE OR REPLACE FUNCTION storage.extension(name text) RETURNS text
        LANGUAGE sql IMMUTABLE AS $$
          SELECT CASE WHEN position('.' in storage.filename($1)) > 0
                      THEN lower(split_part(storage.filename($1), '.', 2)) END
        $$;

      CREATE TABLE IF NOT EXISTS storage.objects (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        bucket_id text,
        name text,
        owner uuid,
        created_at timestamptz DEFAULT now()
      );
      ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
      GRANT INSERT, SELECT ON storage.objects TO authenticated;
      GRANT SELECT ON storage.objects TO service_role;
      GRANT USAGE ON SCHEMA storage, auth TO authenticated, service_role;
      GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated, service_role;
      GRANT EXECUTE ON FUNCTION storage.foldername(text), storage.filename(text), storage.extension(text) TO authenticated, service_role;

      DELETE FROM storage.objects;

      -- Estado de producao: as duas policies de INSERT permissivas.
      DROP POLICY IF EXISTS "Authenticated users can upload personalization images" ON storage.objects;
      CREATE POLICY "Authenticated users can upload personalization images" ON storage.objects
        FOR INSERT TO authenticated
        WITH CHECK (bucket_id = '${BUCKET}');

      DROP POLICY IF EXISTS "Users can upload own personalization images" ON storage.objects;
      CREATE POLICY "Users can upload own personalization images" ON storage.objects
        FOR INSERT TO authenticated
        WITH CHECK (bucket_id = '${BUCKET}'
                    AND split_part(name, '/', 1) = (SELECT auth.uid())::text);
    `);
    const migration = await readFile(MIGRATION, "utf8");
    await client.query(migration);
    await executar(client);
  } finally {
    await client.end();
  }
}

async function comoUsuario(client, sql, params = []) {
  await client.query("SET ROLE authenticated");
  await client.query("SELECT set_config('test.uid', $1, false)", [DONO]);
  try {
    return await client.query(sql, params);
  } finally {
    await client.query("RESET ROLE").catch(() => {});
  }
}

async function enviar(client, name, owner = DONO, bucket = BUCKET) {
  return comoUsuario(
    client,
    "INSERT INTO storage.objects (bucket_id, name, owner) VALUES ($1,$2,$3)",
    [bucket, name, owner],
  );
}

test("upload do dono em pasta funcional e imagem continua passando", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    for (const caminho of [
      "products/1699999999-abc.jpg",
      "products/123/1699999999-abc.png",
      "groups/456/1699999999-abc.webp",
      "products/1699999999-abc.JPEG",
    ]) {
      await enviar(client, caminho);
    }
    const { rows } = await client.query("SELECT count(*)::int AS total FROM storage.objects");
    assert.equal(rows[0].total, 4);
  });
});

test("pasta verified, arquivo nao-imagem e caminho sem pasta sao recusados", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await assert.rejects(() => enviar(client, "verified/products/arte.jpg"), (e) => e.code === "42501");
    await assert.rejects(() => enviar(client, "products/pagina.html"), (e) => e.code === "42501");
    await assert.rejects(() => enviar(client, "products/script.svg"), (e) => e.code === "42501");
    await assert.rejects(() => enviar(client, "sem-pasta.jpg"), (e) => e.code === "42501");
  });
});

test("arquivo de outro dono e outro bucket sao recusados", async (t) => {
  if (!databaseUrl) return t.skip("SICOOB_TEST_DATABASE_URL ausente");
  await comBancoDescartavel(async (client) => {
    await assert.rejects(() => enviar(client, "products/foto.jpg", OUTRO), (e) => e.code === "42501");
    await assert.rejects(() => enviar(client, "products/foto.jpg", DONO, "outro-bucket"), (e) => e.code === "42501");
    const { rows } = await client.query("SELECT count(*)::int AS total FROM storage.objects");
    assert.equal(rows[0].total, 0);
  });
});