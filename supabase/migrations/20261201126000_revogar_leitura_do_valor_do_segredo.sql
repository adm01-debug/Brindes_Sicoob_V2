-- Revoga a leitura da coluna que guarda o valor do segredo.
--
-- public.integration_credentials.secret_value e texto comum (criada em
-- 20260423145604:5) e a policy de linha vigente libera a linha INTEIRA para
-- admin ou dev (20260429163441:26-33). RLS no Postgres decide linha, nao
-- coluna: quem passa na policy le tudo, inclusive o valor que a edge
-- secrets-manager toma o cuidado de nunca devolver
-- (supabase/functions/secrets-manager/index.ts:165-167 seleciona apenas
-- secret_name, masked_suffix, length, updated_at, updated_by).
--
-- Efeito: com token de usuario (role authenticated) passa a ser impossivel ler
-- secret_value ou gravar nessa coluna por PostgREST. Nada de service_role nem
-- do dono da tabela e revogado, porque:
--   * todos os leitores reais usam service_role, que ignora privilegio de
--     coluna: secrets-manager/index.ts:166,322,343,403,
--     _shared/credentials.ts:394-403 (getInternalServiceClient),
--     connection-tester/index.ts:71, github-credentials-test/index.ts;
--   * nenhum arquivo de src/ le a tabela por PostgREST
--     (grep "from('integration_credentials')" em src/ nao devolve nada);
--   * o gatilho que calcula length e masked_suffix a partir do valor
--     (20260423145604:46-60) e SECURITY DEFINER e roda como dono da tabela.
--
-- Esta migration NAO mexe nas policies de linha (projeto separado) e NAO move
-- o valor para o Vault (exige migracao de dado e decisao do dono).

DO $preflight$
BEGIN
  IF to_regclass('public.integration_credentials') IS NULL THEN
    RAISE EXCEPTION 'public.integration_credentials nao existe; revogacao cancelada.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'integration_credentials'
      AND column_name = 'secret_value'
  ) THEN
    RAISE EXCEPTION 'Coluna secret_value nao encontrada; revogacao cancelada.';
  END IF;

  -- As colunas liberadas abaixo precisam existir, senao o GRANT falha no meio.
  IF (
    SELECT count(*)
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'integration_credentials'
      AND column_name IN (
        'id', 'secret_name', 'masked_suffix', 'length',
        'notes', 'updated_by', 'created_at', 'updated_at'
      )
  ) <> 8 THEN
    RAISE EXCEPTION 'Conjunto de colunas publicas divergente; revogacao cancelada.';
  END IF;
END;
$preflight$;

-- Privilegio de coluna so vale depois de tirar o privilegio de tabela: um
-- REVOKE ... (coluna) nao anula um GRANT feito na tabela inteira (conferido em
-- PostgreSQL 16.15, cluster descartavel). Por isso a ordem e revogar na tabela
-- e devolver apenas as colunas sem segredo.
REVOKE SELECT, INSERT, UPDATE ON public.integration_credentials FROM authenticated;
REVOKE SELECT, INSERT, UPDATE ON public.integration_credentials FROM anon;

GRANT SELECT (
  id,
  secret_name,
  masked_suffix,
  length,
  notes,
  updated_by,
  created_at,
  updated_at
) ON public.integration_credentials TO authenticated;

-- Metadado continua editavel por quem passa na policy de linha; o valor, nao.
-- INSERT nao e devolvido: secret_value e NOT NULL sem default, logo inserir sem
-- a coluna do valor nunca funcionaria — cadastrar credencial e so pela edge,
-- que usa service_role e grava a auditoria.
GRANT UPDATE (
  secret_name,
  masked_suffix,
  length,
  notes,
  updated_by,
  updated_at
) ON public.integration_credentials TO authenticated;

DO $contract$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.column_privileges
    WHERE table_schema = 'public'
      AND table_name = 'integration_credentials'
      AND column_name = 'secret_value'
      AND grantee IN ('authenticated', 'anon')
      AND privilege_type IN ('SELECT', 'INSERT', 'UPDATE')
  ) THEN
    RAISE EXCEPTION 'Contrato invalido: authenticated/anon ainda alcancam secret_value.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.column_privileges
    WHERE table_schema = 'public'
      AND table_name = 'integration_credentials'
      AND column_name = 'secret_name'
      AND grantee = 'authenticated'
      AND privilege_type = 'SELECT'
  ) THEN
    RAISE EXCEPTION 'Contrato invalido: authenticated perdeu a leitura de secret_name.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.column_privileges
    WHERE table_schema = 'public'
      AND table_name = 'integration_credentials'
      AND column_name = 'notes'
      AND grantee = 'authenticated'
      AND privilege_type = 'UPDATE'
  ) THEN
    RAISE EXCEPTION 'Contrato invalido: authenticated perdeu a escrita dos metadados.';
  END IF;
END;
$contract$;
