-- Desfaz 20261224180000_sic015_multiplos_vinculos_e_contexto_ativo (multiplos vinculos e contexto ativo).
-- Gerado a partir da estrutura real pela conferencia de ensaio; recusa se houver dado
-- nas tabelas/colunas que ele tiraria. Tabela nao volta fechada: a RLS e as policies
-- originais sao restauradas junto com o resto.
\set ON_ERROR_STOP on
BEGIN;

-- current_user_* voltam a ler so profiles: sem user_active_unit, que sai depois.
CREATE OR REPLACE FUNCTION public.current_user_cooperativa_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT profile.cooperativa_id FROM public.profiles AS profile
   WHERE (profile.user_id = (SELECT auth.uid()) OR profile.id = (SELECT auth.uid()))
     AND profile.is_active IS TRUE AND profile.deleted_at IS NULL
   LIMIT 1;
$$;
CREATE OR REPLACE FUNCTION public.current_user_pa_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT profile.pa_id FROM public.profiles AS profile
   WHERE (profile.user_id = (SELECT auth.uid()) OR profile.id = (SELECT auth.uid()))
     AND profile.is_active IS TRUE AND profile.deleted_at IS NULL
   LIMIT 1;
$$;

DROP TRIGGER IF EXISTS "support_tickets_before_write" ON public.support_tickets;
DROP POLICY IF EXISTS "sicoob_parametros_select" ON public.sicoob_parametros_cooperativa;
DROP POLICY IF EXISTS "Eventos de chamado visivel" ON public.support_ticket_events;
DROP POLICY IF EXISTS "support_ticket_events_le" ON public.support_ticket_events;
DROP POLICY IF EXISTS "Chamados proprios ou supervisao" ON public.support_tickets;
DROP POLICY IF EXISTS "support_tickets_le_proprios_ou_admin" ON public.support_tickets;
DROP POLICY IF EXISTS "Contexto ativo do proprio usuario" ON public.user_active_unit;
DROP POLICY IF EXISTS "user_active_unit_le_proprio" ON public.user_active_unit;
DROP POLICY IF EXISTS "Vinculos do proprio usuario" ON public.user_unit_links;
DROP POLICY IF EXISTS "user_unit_links_le_proprios" ON public.user_unit_links;
CREATE OR REPLACE FUNCTION public.current_user_cooperativa_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT profile.cooperativa_id
    FROM public.profiles AS profile
   WHERE (profile.user_id = (SELECT auth.uid()) OR profile.id = (SELECT auth.uid()))
     AND profile.is_active IS TRUE
     AND profile.deleted_at IS NULL
   LIMIT 1;
$function$;
CREATE OR REPLACE FUNCTION public.current_user_pa_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT profile.pa_id
    FROM public.profiles AS profile
   WHERE (profile.user_id = (SELECT auth.uid()) OR profile.id = (SELECT auth.uid()))
     AND profile.is_active IS TRUE
     AND profile.deleted_at IS NULL
   LIMIT 1;
$function$;
CREATE OR REPLACE FUNCTION public.pa_budget_close_competence(p_pa_id uuid, p_ano integer, p_mes integer, p_fechar boolean DEFAULT true, p_ignorar_divergencias boolean DEFAULT false)
 RETURNS pa_budgets
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$;
DROP FUNCTION IF EXISTS is_support_supervisor();
DROP FUNCTION IF EXISTS notify_internal_event(text,text,text,text,integer,text[],text,text,text,uuid);
DROP FUNCTION IF EXISTS notify_internal_event(text,text,text,text,integer,text[],text,text,text,uuid,text[]);
DROP FUNCTION IF EXISTS pa_budget_close_competence(uuid,integer,integer,boolean,boolean,text);
DROP FUNCTION IF EXISTS sicoob_conferir_caixa_do_kit(jsonb,jsonb);
DROP FUNCTION IF EXISTS sicoob_definir_parametros_cooperativa(uuid,integer,integer,numeric,integer,text);
DROP FUNCTION IF EXISTS sicoob_incident_reconciliation(timestamp with time zone,timestamp with time zone);
DROP FUNCTION IF EXISTS sicoob_parametros_vigentes(uuid);
DROP FUNCTION IF EXISTS sicoob_registrar_conferencia_fisica_do_kit(uuid,jsonb,jsonb);
DROP FUNCTION IF EXISTS support_next_protocol();
DROP FUNCTION IF EXISTS support_open_ticket(text,text,text,text,text,text);
DROP FUNCTION IF EXISTS support_reply_ticket(uuid,text,text);
DROP FUNCTION IF EXISTS support_request_technical_analysis(text,text,text[],text);
DROP FUNCTION IF EXISTS support_ticket_before_write();
DROP FUNCTION IF EXISTS support_update_ticket(uuid,text,text,text,boolean);
DROP FUNCTION IF EXISTS switch_active_unit(uuid,uuid);
DO $g$ BEGIN IF EXISTS (SELECT 1 FROM quotes WHERE "kit_caixa_volume_cm3" IS NOT NULL) THEN RAISE EXCEPTION 'desfazer recusado: quotes.kit_caixa_volume_cm3 tem dado'; END IF; ALTER TABLE quotes DROP COLUMN IF EXISTS "kit_caixa_volume_cm3"; END $g$;
DO $g$ BEGIN IF EXISTS (SELECT 1 FROM quotes WHERE "kit_conferencia_fisica" IS NOT NULL) THEN RAISE EXCEPTION 'desfazer recusado: quotes.kit_conferencia_fisica tem dado'; END IF; ALTER TABLE quotes DROP COLUMN IF EXISTS "kit_conferencia_fisica"; END $g$;
DO $g$ BEGIN IF EXISTS (SELECT 1 FROM quotes WHERE "kit_conferencia_motivo" IS NOT NULL) THEN RAISE EXCEPTION 'desfazer recusado: quotes.kit_conferencia_motivo tem dado'; END IF; ALTER TABLE quotes DROP COLUMN IF EXISTS "kit_conferencia_motivo"; END $g$;
DO $g$ BEGIN IF EXISTS (SELECT 1 FROM quotes WHERE "kit_ocupacao_percent" IS NOT NULL) THEN RAISE EXCEPTION 'desfazer recusado: quotes.kit_ocupacao_percent tem dado'; END IF; ALTER TABLE quotes DROP COLUMN IF EXISTS "kit_ocupacao_percent"; END $g$;
DO $g$ BEGIN IF EXISTS (SELECT 1 FROM quotes WHERE "kit_peso_total_g" IS NOT NULL) THEN RAISE EXCEPTION 'desfazer recusado: quotes.kit_peso_total_g tem dado'; END IF; ALTER TABLE quotes DROP COLUMN IF EXISTS "kit_peso_total_g"; END $g$;
DO $g$ BEGIN IF to_regclass('sicoob_parametros_cooperativa') IS NOT NULL THEN IF EXISTS (SELECT 1 FROM sicoob_parametros_cooperativa) THEN RAISE EXCEPTION 'desfazer recusado: sicoob_parametros_cooperativa tem dado'; END IF; DROP TABLE sicoob_parametros_cooperativa; END IF; END $g$;
DO $g$ BEGIN IF to_regclass('support_ticket_events') IS NOT NULL THEN IF EXISTS (SELECT 1 FROM support_ticket_events) THEN RAISE EXCEPTION 'desfazer recusado: support_ticket_events tem dado'; END IF; DROP TABLE support_ticket_events; END IF; END $g$;
DO $g$ BEGIN IF to_regclass('support_tickets') IS NOT NULL THEN IF EXISTS (SELECT 1 FROM support_tickets) THEN RAISE EXCEPTION 'desfazer recusado: support_tickets tem dado'; END IF; DROP TABLE support_tickets; END IF; END $g$;
DO $g$ BEGIN IF to_regclass('user_active_unit') IS NOT NULL THEN IF EXISTS (SELECT 1 FROM user_active_unit) THEN RAISE EXCEPTION 'desfazer recusado: user_active_unit tem dado'; END IF; DROP TABLE user_active_unit; END IF; END $g$;
DO $g$ BEGIN IF to_regclass('user_unit_links') IS NOT NULL THEN IF EXISTS (SELECT 1 FROM user_unit_links) THEN RAISE EXCEPTION 'desfazer recusado: user_unit_links tem dado'; END IF; DROP TABLE user_unit_links; END IF; END $g$;
ALTER TABLE IF EXISTS quotes DROP CONSTRAINT IF EXISTS "quotes_kit_conferencia_valida";
ALTER TABLE IF EXISTS sicoob_parametros_cooperativa DROP CONSTRAINT IF EXISTS "sicoob_parametros_cooperativa_cooperativa_id_fkey";
ALTER TABLE IF EXISTS sicoob_parametros_cooperativa DROP CONSTRAINT IF EXISTS "sicoob_parametros_cooperativa_criado_por_fkey";
ALTER TABLE IF EXISTS sicoob_parametros_cooperativa DROP CONSTRAINT IF EXISTS "sicoob_parametros_cooperativa_janela_pedido_dias_check";
ALTER TABLE IF EXISTS sicoob_parametros_cooperativa DROP CONSTRAINT IF EXISTS "sicoob_parametros_cooperativa_minimo_pedido_valor_check";
ALTER TABLE IF EXISTS sicoob_parametros_cooperativa DROP CONSTRAINT IF EXISTS "sicoob_parametros_cooperativa_pkey";
ALTER TABLE IF EXISTS sicoob_parametros_cooperativa DROP CONSTRAINT IF EXISTS "sicoob_parametros_cooperativa_prazo_ocorrencia_dias_check";
ALTER TABLE IF EXISTS sicoob_parametros_cooperativa DROP CONSTRAINT IF EXISTS "sicoob_parametros_cooperativa_sla_atendimento_horas_check";
ALTER TABLE IF EXISTS sicoob_parametros_cooperativa DROP CONSTRAINT IF EXISTS "sicoob_parametros_periodo_valido";
ALTER TABLE IF EXISTS support_ticket_events DROP CONSTRAINT IF EXISTS "support_ticket_events_actor_id_fkey";
ALTER TABLE IF EXISTS support_ticket_events DROP CONSTRAINT IF EXISTS "support_ticket_events_note_check";
ALTER TABLE IF EXISTS support_ticket_events DROP CONSTRAINT IF EXISTS "support_ticket_events_pkey";
ALTER TABLE IF EXISTS support_ticket_events DROP CONSTRAINT IF EXISTS "support_ticket_events_ticket_id_fkey";
ALTER TABLE IF EXISTS support_tickets DROP CONSTRAINT IF EXISTS "support_tickets_aberto_por_fkey";
ALTER TABLE IF EXISTS support_tickets DROP CONSTRAINT IF EXISTS "support_tickets_assunto_check";
ALTER TABLE IF EXISTS support_tickets DROP CONSTRAINT IF EXISTS "support_tickets_atendente_id_fkey";
ALTER TABLE IF EXISTS support_tickets DROP CONSTRAINT IF EXISTS "support_tickets_categoria_check";
ALTER TABLE IF EXISTS support_tickets DROP CONSTRAINT IF EXISTS "support_tickets_descricao_check";
ALTER TABLE IF EXISTS support_tickets DROP CONSTRAINT IF EXISTS "support_tickets_pkey";
ALTER TABLE IF EXISTS support_tickets DROP CONSTRAINT IF EXISTS "support_tickets_prioridade_check";
ALTER TABLE IF EXISTS support_tickets DROP CONSTRAINT IF EXISTS "support_tickets_protocol_key";
ALTER TABLE IF EXISTS support_tickets DROP CONSTRAINT IF EXISTS "support_tickets_status_check";
ALTER TABLE IF EXISTS user_active_unit DROP CONSTRAINT IF EXISTS "user_active_unit_cooperativa_id_fkey";
ALTER TABLE IF EXISTS user_active_unit DROP CONSTRAINT IF EXISTS "user_active_unit_pa_id_fkey";
ALTER TABLE IF EXISTS user_active_unit DROP CONSTRAINT IF EXISTS "user_active_unit_pkey";
ALTER TABLE IF EXISTS user_active_unit DROP CONSTRAINT IF EXISTS "user_active_unit_user_id_fkey";
ALTER TABLE IF EXISTS user_unit_links DROP CONSTRAINT IF EXISTS "user_unit_links_cooperativa_id_fkey";
ALTER TABLE IF EXISTS user_unit_links DROP CONSTRAINT IF EXISTS "user_unit_links_pa_id_fkey";
ALTER TABLE IF EXISTS user_unit_links DROP CONSTRAINT IF EXISTS "user_unit_links_papel_check";
ALTER TABLE IF EXISTS user_unit_links DROP CONSTRAINT IF EXISTS "user_unit_links_pkey";
ALTER TABLE IF EXISTS user_unit_links DROP CONSTRAINT IF EXISTS "user_unit_links_user_id_fkey";
DROP INDEX IF EXISTS public."quotes_kit_revisao_tecnica_idx";
DROP INDEX IF EXISTS public."sicoob_parametros_cooperativa_pkey";
DROP INDEX IF EXISTS public."sicoob_parametros_historico_idx";
DROP INDEX IF EXISTS public."sicoob_parametros_uma_vigente";
DROP INDEX IF EXISTS public."support_ticket_events_pkey";
DROP INDEX IF EXISTS public."support_ticket_events_ticket_idx";
DROP INDEX IF EXISTS public."support_tickets_aberto_por_idx";
DROP INDEX IF EXISTS public."support_tickets_abertos_idx";
DROP INDEX IF EXISTS public."support_tickets_autor_idx";
DROP INDEX IF EXISTS public."support_tickets_pkey";
DROP INDEX IF EXISTS public."support_tickets_protocol_key";
DROP INDEX IF EXISTS public."support_tickets_status_idx";
DROP INDEX IF EXISTS public."user_active_unit_pkey";
DROP INDEX IF EXISTS public."user_unit_links_coop_idx";
DROP INDEX IF EXISTS public."user_unit_links_pkey";
DROP INDEX IF EXISTS public."user_unit_links_unico_idx";
DROP INDEX IF EXISTS public."user_unit_links_user_idx";

COMMIT;
