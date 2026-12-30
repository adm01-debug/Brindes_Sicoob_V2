-- volta de 20261224160000_pla_t088_trilha_da_sobreposicao_de_competencia.sql
\set ON_ERROR_STOP on
BEGIN;

-- derruba a assinatura nova (6 args com motivo); a de 5 args nao existia antes desta migration
DO $volta$ BEGIN
  IF to_regprocedure('public.pa_budget_close_competence(uuid,int,int,boolean,boolean,text)') IS NOT NULL THEN
    DROP FUNCTION public.pa_budget_close_competence(uuid,int,int,boolean,boolean,text) CASCADE;
  END IF;
END $volta$;
-- devolve a assinatura de 5 args da plb43
CREATE OR REPLACE FUNCTION public.pa_budget_close_competence(
    p_pa_id uuid,
    p_ano int,
    p_mes int,
    p_fechar boolean DEFAULT true,
    p_ignorar_divergencias boolean DEFAULT false
)
RETURNS public.pa_budgets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_budget public.pa_budgets%ROWTYPE;
    v_bloqueios text;
BEGIN
    IF NOT public.is_admin((SELECT auth.uid())) THEN
        IF NOT (public.is_gestor_compras() AND public.user_can_access_pa(p_pa_id)) THEN
            RAISE EXCEPTION 'Apenas admin ou gestor de compras do PA pode fechar competência.';
        END IF;
    END IF;

    IF p_fechar AND NOT p_ignorar_divergencias THEN
        SELECT string_agg(format('%s (%s pedido(s), R$ %s)', b.motivo, b.pedidos, b.valor::text), '; ')
          INTO v_bloqueios
          FROM public.sicoob_budget_close_blockers(p_pa_id, p_ano, p_mes) b;

        IF v_bloqueios IS NOT NULL THEN
            RAISE EXCEPTION 'Competência %/% não pode ser encerrada: %.', p_mes, p_ano, v_bloqueios
                USING ERRCODE = '23514';
        END IF;
    END IF;

    UPDATE public.pa_budgets
       SET fechada_em = CASE WHEN p_fechar THEN now() ELSE NULL END,
           fechada_por = CASE WHEN p_fechar THEN auth.uid() ELSE NULL END,
           updated_at = now()
     WHERE pa_id = p_pa_id AND ano = p_ano AND mes = p_mes
     RETURNING * INTO v_budget;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Verba do PA % na competência %/% não existe.', p_pa_id, p_mes, p_ano;
    END IF;

    RETURN v_budget;
END;
$$;
REVOKE ALL ON FUNCTION public.pa_budget_close_competence(uuid,integer,integer,boolean,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pa_budget_close_competence(uuid,integer,integer,boolean,boolean) TO authenticated;
COMMIT;
