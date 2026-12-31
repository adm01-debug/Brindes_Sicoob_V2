-- Desfaz 20261224160000 (trilha da sobreposicao de competencia).
-- A assinatura com motivo declarado sai e volta a versao da 20261212240000,
-- que so aceita p_ignorar_divergencias: ninguem fica sem a funcao.
\set ON_ERROR_STOP on
BEGIN;
DROP FUNCTION IF EXISTS public.pa_budget_close_competence(uuid, int, int, boolean, boolean, text);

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
AS $function$
DECLARE
    v_budget public.pa_budgets%ROWTYPE;
    v_bloqueios text;
BEGIN
    IF NOT public.is_admin((SELECT auth.uid())) THEN
        IF NOT (public.is_gestor_compras() AND public.user_can_access_pa(p_pa_id)) THEN
            RAISE EXCEPTION 'Apenas admin ou gestor de compras do PA pode fechar compet?ncia.';
        END IF;
    END IF;

    IF p_fechar AND NOT p_ignorar_divergencias THEN
        SELECT string_agg(format('%s (%s pedido(s), R$ %s)', b.motivo, b.pedidos, b.valor::text), '; ')
          INTO v_bloqueios
          FROM public.sicoob_budget_close_blockers(p_pa_id, p_ano, p_mes) b;

        IF v_bloqueios IS NOT NULL THEN
            RAISE EXCEPTION 'Compet?ncia %/% n?o pode ser encerrada: %.', p_mes, p_ano, v_bloqueios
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
        RAISE EXCEPTION 'Verba do PA % na compet?ncia %/% n?o existe.', p_pa_id, p_mes, p_ano;
    END IF;

    RETURN v_budget;
END;
$function$;

COMMENT ON FUNCTION public.pa_budget_close_competence(uuid, int, int, boolean, boolean) IS
    'PLB-43 - encerra/reencerra a competencia da verba. Recusa encerrar com divergencia de conciliacao tripla, salvo p_ignorar_divergencias (auditado).';
REVOKE ALL ON FUNCTION public.pa_budget_close_competence(uuid, int, int, boolean, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pa_budget_close_competence(uuid, int, int, boolean, boolean) TO authenticated;
COMMIT;
