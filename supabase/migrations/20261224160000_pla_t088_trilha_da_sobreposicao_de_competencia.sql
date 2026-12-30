-- PLA-T088: a sobreposicao de fechamento de competencia passa a deixar rastro.
--
-- A funcao `pa_budget_close_competence` aceita `p_ignorar_divergencias` desde a
-- PLB-43 e o comentario da funcao diz "auditado" — mas nada era gravado. Um
-- fechamento de mes com conciliacao divergente ficava indistinguivel de um
-- fechamento limpo assim que a execucao terminava. Aqui a sobreposicao passa a
-- deixar linha em `admin_audit_log`, com a competencia, o motivo declarado e a
-- lista de bloqueios que foi ignorada.
--
-- Tambem fecha o buraco da reabertura: reabrir competencia ja fechada nao
-- registrava quem reabriu nem por que.

-- ---------------------------------------------------------------------------
-- Motivo obrigatorio na sobreposicao: fechar o mes com divergencia sem dizer
-- por que e exatamente o que a auditoria nao consegue reconstruir depois.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.pa_budget_close_competence(
    p_pa_id uuid,
    p_ano int,
    p_mes int,
    p_fechar boolean DEFAULT true,
    p_ignorar_divergencias boolean DEFAULT false,
    p_motivo text DEFAULT NULL
)
RETURNS public.pa_budgets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_budget public.pa_budgets%ROWTYPE;
    v_bloqueios text;
    v_bloqueios_json jsonb;
    v_acao text;
BEGIN
    IF NOT public.is_admin((SELECT auth.uid())) THEN
        IF NOT (public.is_gestor_compras() AND public.user_can_access_pa(p_pa_id)) THEN
            RAISE EXCEPTION 'Apenas admin ou gestor de compras do PA pode fechar competência.';
        END IF;
    END IF;

    IF p_ignorar_divergencias AND btrim(COALESCE(p_motivo, '')) = '' THEN
        RAISE EXCEPTION 'Ignorar divergência na conciliação exige justificativa.'
            USING ERRCODE = '22023';
    END IF;

    SELECT COALESCE(jsonb_agg(to_jsonb(b)), '[]'::jsonb)
      INTO v_bloqueios_json
      FROM public.sicoob_budget_close_blockers(p_pa_id, p_ano, p_mes) b;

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

    v_acao := CASE
      WHEN NOT p_fechar THEN 'pa_budget.competencia_reaberta'
      WHEN p_ignorar_divergencias THEN 'pa_budget.competencia_fechada_com_sobreposicao'
      ELSE 'pa_budget.competencia_fechada'
    END;

    INSERT INTO public.admin_audit_log (user_id, action, resource_type, resource_id, details)
    VALUES (
      auth.uid(),
      v_acao,
      'PA_BUDGET',
      v_budget.id::text,
      jsonb_build_object(
        'antes', jsonb_build_object(
          'pa_id', p_pa_id,
          'ano', p_ano,
          'mes', p_mes,
          'fechada_em', v_budget.fechada_em
        ),
        'depois', jsonb_build_object(
        'fechar', p_fechar,
        'ignorar_divergencias', p_ignorar_divergencias,
        'motivo', NULLIF(btrim(COALESCE(p_motivo, '')), ''),
        'bloqueios_ignorados', CASE WHEN p_ignorar_divergencias THEN v_bloqueios_json ELSE '[]'::jsonb END
        )
      )
    );

    RETURN v_budget;
END;
$$;

COMMENT ON FUNCTION public.pa_budget_close_competence(uuid, int, int, boolean, boolean, text) IS
    'PLB-43/PLA-T088 - encerra, reencerra ou reabre a competencia da verba. Recusa encerrar com divergencia de conciliacao tripla; a sobreposicao exige motivo e vai para admin_audit_log.';

REVOKE ALL ON FUNCTION public.pa_budget_close_competence(uuid, int, int, boolean, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pa_budget_close_competence(uuid, int, int, boolean, boolean, text) TO authenticated, service_role;

-- A assinatura antiga (5 argumentos) deixa de existir para que a chamada do app
-- (que passa o motivo) nao caia no overload sem trilha.
DROP FUNCTION IF EXISTS public.pa_budget_close_competence(uuid, int, int, boolean, boolean);
