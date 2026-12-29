-- PLC-20 — Painel de divida tecnica com tendencia semanal.
--
-- O repo ja mede divida em varios lugares (baseline de tipagem, baseline de
-- eslint, cobertura, migrations pendentes, edges inertes), mas cada medicao
-- vive num arquivo ou num check de CI e ninguem ve a serie historica. Este
-- painel guarda a fotografia semanal de cada metrica para responder a pergunta
-- que o negocio faz: "a qualidade esta melhorando ou piorando?".

CREATE TABLE IF NOT EXISTS public.sicoob_technical_debt_snapshots (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    -- Segunda-feira da semana medida, em UTC. UNIQUE impede duas fotos na
    -- mesma semana e torna o registro idempotente (upsert por semana).
    semana date NOT NULL,
    metrica text NOT NULL CHECK (metrica IN (
      'erros_typecheck','warnings_eslint','cobertura_percentual',
      'migrations_pendentes','edges_inertes','fichas_nao_iniciadas'
    )),
    valor numeric NOT NULL,
    -- Meta por metrica, para o painel mostrar longe/perto sem inventar numero.
    meta numeric,
    origem text NOT NULL DEFAULT 'manual' CHECK (origem IN ('manual','ci','inventario')),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (semana, metrica)
);

CREATE INDEX IF NOT EXISTS idx_sicoob_technical_debt_semana
  ON public.sicoob_technical_debt_snapshots (semana DESC, metrica);

ALTER TABLE public.sicoob_technical_debt_snapshots ENABLE ROW LEVEL SECURITY;

-- Leitura: administrador e gerente veem a qualidade do sistema.
DROP POLICY IF EXISTS "Divida tecnica visivel para admin e gerente"
  ON public.sicoob_technical_debt_snapshots;
CREATE POLICY "Divida tecnica visivel para admin e gerente"
  ON public.sicoob_technical_debt_snapshots FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager'));

-- Escrita: apenas admin, e apenas pela UI/CI com sessao de admin. O service_role
-- (worker de inventario) ignora RLS.
DROP POLICY IF EXISTS "Somente admin registra foto de divida"
  ON public.sicoob_technical_debt_snapshots;
CREATE POLICY "Somente admin registra foto de divida"
  ON public.sicoob_technical_debt_snapshots FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Somente admin corrige foto de divida"
  ON public.sicoob_technical_debt_snapshots;
CREATE POLICY "Somente admin corrige foto de divida"
  ON public.sicoob_technical_debt_snapshots FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

GRANT SELECT, INSERT, UPDATE ON public.sicoob_technical_debt_snapshots TO authenticated;
GRANT ALL ON public.sicoob_technical_debt_snapshots TO service_role;

COMMENT ON TABLE public.sicoob_technical_debt_snapshots IS
  'PLC-20: fotografia semanal das metricas de divida tecnica, para tendencia.';
