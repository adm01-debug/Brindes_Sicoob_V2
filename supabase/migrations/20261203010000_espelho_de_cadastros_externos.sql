-- DAT-01 / DAT-02: espelho de cadastros que pertencem a outros sistemas.
--
-- Diretriz de arquitetura (dono, 03/12/2026): cada dado tem UM dono e os
-- demais guardam copia somente leitura. Ver docs/SINCRONIZACAO_ENTRE_SISTEMAS.md.
--
--   fornecedor, transportadora -> Singu V2   (pgxfvjmuubtbowutlide)
--   colaborador, cargo         -> Dep. Pessoal V3 (frjbfeamybqsejlvmqbl)
--
-- Por que espelhar em vez de ler direto:
--   * a leitura direta pela ponte (`crm-db-bridge`) depende da chave de servico
--     do Singu, que esta truncada em 10 caracteres (DAT-03). A tela cai em
--     dados vazios sem avisar o operador.
--   * a mesma leitura bate no sistema de origem a cada abertura de tela.
--   * com espelho, a origem fora do ar nao derruba o portal.
--
-- Regra do espelho: o Brindes NUNCA escreve na origem. Toda linha carrega
-- `source_id` (id do registro na origem), `synced_at` e `source_hash` para
-- detectar mudanca sem recalcular. Linha que sumiu da origem vira `ativo=false`
-- em vez de ser apagada, para nao quebrar pedido antigo que a referencia.

-- ---------------------------------------------------------------------------
-- 1. Execucoes de sincronizacao (auditoria e diagnostico)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sincronizacoes_execucoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fonte text NOT NULL CHECK (fonte IN ('singu', 'departamento_pessoal')),
  alvo text NOT NULL,
  iniciado_em timestamptz NOT NULL DEFAULT now(),
  finalizado_em timestamptz,
  status text NOT NULL DEFAULT 'em_andamento'
    CHECK (status IN ('em_andamento', 'sucesso', 'parcial', 'erro')),
  registros_lidos integer NOT NULL DEFAULT 0,
  registros_gravados integer NOT NULL DEFAULT 0,
  registros_desativados integer NOT NULL DEFAULT 0,
  erro text
);

COMMENT ON TABLE public.sincronizacoes_execucoes IS
'DAT-01/DAT-02: historico de cada rodada de espelhamento. Alvo e o nome da tabela de destino.';

CREATE INDEX IF NOT EXISTS idx_sincronizacoes_execucoes_recente
  ON public.sincronizacoes_execucoes (fonte, alvo, iniciado_em DESC);

-- ---------------------------------------------------------------------------
-- 2. Fornecedores espelhados do Singu V2
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.espelho_fornecedores (
  source_id uuid PRIMARY KEY,
  company_id uuid NOT NULL,
  supplier_id uuid,
  razao_social text,
  nome_fantasia text,
  nome_crm text,
  cnpj text,
  inscricao_estadual text,
  website text,
  status text,
  logo_url text,
  categoria text,
  tipo_fornecedor text,
  produtos text[],
  servicos text[],
  perfil_preco text,
  prazo_entrega_medio numeric,
  pedido_minimo numeric,
  forma_pagamento text,
  prazo_pagamento text,
  api_url text,
  tem_integracao boolean,
  homologado boolean,
  ativo boolean NOT NULL DEFAULT true,
  source_hash text,
  synced_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.espelho_fornecedores IS
'DAT-01: copia somente leitura de Singu V2 companies(is_supplier) + suppliers. Dono continua sendo o Singu.';

CREATE INDEX IF NOT EXISTS idx_espelho_fornecedores_ativo
  ON public.espelho_fornecedores (ativo, razao_social);
CREATE INDEX IF NOT EXISTS idx_espelho_fornecedores_cnpj
  ON public.espelho_fornecedores (cnpj);

-- ---------------------------------------------------------------------------
-- 3. Transportadoras espelhadas do Singu V2
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.espelho_transportadoras (
  source_id uuid PRIMARY KEY,
  company_id uuid NOT NULL,
  carrier_id uuid,
  razao_social text,
  nome_fantasia text,
  nome_crm text,
  cnpj text,
  website text,
  status text,
  logo_url text,
  tipo_transporte text,
  estados_atendidos text[],
  cidades_atendidas text[],
  prazo_por_trecho jsonb,
  tipo_frete text,
  tabela_frete jsonb,
  transportadora_validada boolean,
  homologado boolean,
  score_geral numeric,
  ativo boolean NOT NULL DEFAULT true,
  source_hash text,
  synced_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.espelho_transportadoras IS
'DAT-01: copia somente leitura de Singu V2 companies(is_carrier) + carriers. Alimenta a estimativa de frete.';

CREATE INDEX IF NOT EXISTS idx_espelho_transportadoras_ativo
  ON public.espelho_transportadoras (ativo, razao_social);
CREATE INDEX IF NOT EXISTS idx_espelho_transportadoras_uf
  ON public.espelho_transportadoras USING gin (estados_atendidos);

-- ---------------------------------------------------------------------------
-- 4. Colaboradores espelhados do Departamento Pessoal V3
--
-- LGPD: so o minimo para identificar a pessoa e o cargo na tela de usuarios
-- (nome, e-mail corporativo, matricula, cargo, departamento). CPF, salario,
-- dados bancarios e afastamentos NAO sao copiados.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.espelho_colaboradores (
  source_id uuid PRIMARY KEY,
  nome_completo text,
  email_corporativo text,
  matricula text,
  cargo_nome text,
  departamento_nome text,
  status text,
  data_admissao date,
  ativo boolean NOT NULL DEFAULT true,
  source_hash text,
  synced_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.espelho_colaboradores IS
'DAT-02: copia somente leitura de Dep. Pessoal V3 colaboradores + cargos + departamentos. Sem dado sensivel (LGPD).';

CREATE INDEX IF NOT EXISTS idx_espelho_colaboradores_email
  ON public.espelho_colaboradores (lower(email_corporativo));
CREATE INDEX IF NOT EXISTS idx_espelho_colaboradores_cargo
  ON public.espelho_colaboradores (cargo_nome, departamento_nome);

-- ---------------------------------------------------------------------------
-- 5. RLS: leitura para quem esta logado no portal; escrita so por service_role
--    (as rotinas de sincronizacao rodam com a chave de servico).
-- ---------------------------------------------------------------------------
ALTER TABLE public.sincronizacoes_execucoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.espelho_fornecedores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.espelho_transportadoras ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.espelho_colaboradores ENABLE ROW LEVEL SECURITY;

DO $politicas$
DECLARE
  v_tabela text;
BEGIN
  FOREACH v_tabela IN ARRAY ARRAY[
    'sincronizacoes_execucoes',
    'espelho_fornecedores',
    'espelho_transportadoras',
    'espelho_colaboradores'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'leitura_autenticada', v_tabela);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (true)',
      'leitura_autenticada', v_tabela
    );
  END LOOP;
END
$politicas$;

GRANT SELECT ON public.sincronizacoes_execucoes TO authenticated;
GRANT SELECT ON public.espelho_fornecedores TO authenticated;
GRANT SELECT ON public.espelho_transportadoras TO authenticated;
GRANT SELECT ON public.espelho_colaboradores TO authenticated;

GRANT ALL ON public.sincronizacoes_execucoes TO service_role;
GRANT ALL ON public.espelho_fornecedores TO service_role;
GRANT ALL ON public.espelho_transportadoras TO service_role;
GRANT ALL ON public.espelho_colaboradores TO service_role;

REVOKE ALL ON public.sincronizacoes_execucoes FROM anon;
REVOKE ALL ON public.espelho_fornecedores FROM anon;
REVOKE ALL ON public.espelho_transportadoras FROM anon;
REVOKE ALL ON public.espelho_colaboradores FROM anon;

-- ---------------------------------------------------------------------------
-- 6. Agendamento: dispara a edge `sincronizar-cadastros-externos`, que le da
--    origem e faz o upsert no espelho. Segredo lido do Vault a cada execucao.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.dispatch_sincronizacao_cadastros()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, vault, net
AS $function$
DECLARE
  v_project_url text;
  v_internal_secret text;
  v_enfileiradas integer := 0;
BEGIN
  SELECT decrypted_secret INTO v_project_url
  FROM vault.decrypted_secrets
  WHERE name = 'sicoob_project_url'
  ORDER BY updated_at DESC
  LIMIT 1;

  SELECT decrypted_secret INTO v_internal_secret
  FROM vault.decrypted_secrets
  WHERE name = 'sicoob_internal_function_secret'
  ORDER BY updated_at DESC
  LIMIT 1;

  v_project_url := rtrim(COALESCE(v_project_url, ''), '/');
  IF v_project_url !~ '^https://[a-z0-9-]+[.]supabase[.]co$'
     OR length(COALESCE(v_internal_secret, '')) NOT BETWEEN 32 AND 512 THEN
    RAISE WARNING 'Sincronizacao de cadastros nao configurada no Vault';
    RETURN 0;
  END IF;

  PERFORM net.http_post(
    url := v_project_url || '/functions/v1/sincronizar-cadastros-externos',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-sicoob-internal-secret', v_internal_secret
    ),
    body := jsonb_build_object('trigger', 'cron'),
    timeout_milliseconds := 120000
  );

  v_enfileiradas := v_enfileiradas + 1;
  RETURN v_enfileiradas;
END
$function$;

REVOKE ALL ON FUNCTION public.dispatch_sincronizacao_cadastros() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.dispatch_sincronizacao_cadastros() FROM anon;
REVOKE ALL ON FUNCTION public.dispatch_sincronizacao_cadastros() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_sincronizacao_cadastros() TO service_role;

COMMENT ON FUNCTION public.dispatch_sincronizacao_cadastros() IS
'DAT-01/DAT-02: dispara a edge que espelha Singu V2 e Dep. Pessoal V3; le URL e segredo do Vault a cada execucao.';

DO $desagenda$
BEGIN
  PERFORM cron.unschedule(jobid)
  FROM cron.job
  WHERE jobname = 'sicoob-sincroniza-cadastros';
END
$desagenda$;

SELECT cron.schedule(
  'sicoob-sincroniza-cadastros',
  '20 4 * * *',
  'SELECT public.dispatch_sincronizacao_cadastros()'
);
