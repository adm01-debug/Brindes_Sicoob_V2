-- 13/12/2026 — `compliance-audit` (Enterprise Compliance & Audit Reporting)
-- está vermelho na `main` desde 12/12 (run 49046616920): em produção
-- `public.audit_security_definer_acl()` devolve 13 linhas, todas de funções
-- SECURITY DEFINER criadas depois do último REVOKE de hardening:
--   - PLB-19 `20261211120000_plb19_competencia_marca.sql`:
--     assert_sicoob_brand_actor, grant_sicoob_brand_competence,
--     list_sicoob_pending_artworks_for_brand_actor,
--     revoke_sicoob_brand_competence, sicoob_actor_has_brand_competence
--   - PLB-18 `20261212230000_plb18_art_item_version_approval.sql`:
--     review_art_attachment, set_art_attachment_version
--   - PLB-27 `20261210120000_plb27_ocorrencias_de_pedido.sql`:
--     sicoob_order_incident_before_write
--
-- Causa: nenhuma dessas migrations concedeu EXECUTE a `anon`. As três só
-- deram GRANT a `authenticated` (PLB-19:196,233,275; PLB-18:119). O EXECUTE de
-- `anon`/`PUBLIC` vem do privilégio padrão do PostgreSQL para funções novas,
-- medido em produção (`pg_proc.proacl`), ex.:
--   review_art_attachment            {=X/postgres,postgres=X,anon=X,authenticated=X,service_role=X}
--   set_art_attachment_version       {=X/postgres,postgres=X,anon=X,authenticated=X,service_role=X}
--   sicoob_order_incident_before_write {=X/postgres,postgres=X,anon=X,authenticated=X,service_role=X}
-- Ou seja: privilégio acidental, não intenção de rota pública.
--
-- O que muda e o que não muda:
--   - `set_art_attachment_version()` e `sicoob_order_incident_before_write()`
--     são RETURNS trigger: ninguém as chama por RPC ("trigger functions can
--     only be called as triggers"); os triggers continuam disparando depois do
--     REVOKE (o disparo usa o privilégio do owner, não do chamador).
--   - As 6 RPC seguem executáveis por `authenticated`, que é quem o produto usa
--     (src/services/sicoob/brandCompetenceService.ts,
--     src/services/quoteItemArtVersionService.ts,
--     src/components/quotes/QuoteItemArtVersionsPanel.tsx).
--   - Nenhuma policy de RLS referencia essas funções (pg_policies: 0 linhas),
--     então revogar `anon` não quebra avaliação de policy.
--   - Down = GRANT EXECUTE ... TO PUBLIC/anon, que devolve as 13 linhas.

-- Funções de trigger: nem PUBLIC, nem anon, nem authenticated.
REVOKE EXECUTE ON FUNCTION public.set_art_attachment_version() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.sicoob_order_incident_before_write() FROM PUBLIC, anon, authenticated;

-- RPC de produto: mantêm `authenticated`, perdem PUBLIC e anon.
REVOKE EXECUTE ON FUNCTION public.review_art_attachment(uuid, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.assert_sicoob_brand_actor(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.grant_sicoob_brand_competence(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.list_sicoob_pending_artworks_for_brand_actor() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.revoke_sicoob_brand_competence(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.sicoob_actor_has_brand_competence(uuid, uuid) FROM PUBLIC, anon;

-- Gate: nenhuma das 8 pode continuar aparecendo em audit_security_definer_acl().
-- Falha aqui = o REVOKE não cobriu a função que o gate enxerga.
DO $$
DECLARE
  sobrando integer;
  detalhe text;
BEGIN
  SELECT count(*), string_agg(DISTINCT a.function_name, ', ')
    INTO sobrando, detalhe
    FROM public.audit_security_definer_acl() a
   WHERE a.function_name IN (
     'assert_sicoob_brand_actor',
     'grant_sicoob_brand_competence',
     'list_sicoob_pending_artworks_for_brand_actor',
     'review_art_attachment',
     'revoke_sicoob_brand_competence',
     'set_art_attachment_version',
     'sicoob_actor_has_brand_competence',
     'sicoob_order_incident_before_write'
   );

  IF sobrando > 0 THEN
    RAISE EXCEPTION 'Ainda há % permissão(ões) indevida(s) nas funções de PLB-18/PLB-19/PLB-27: %', sobrando, detalhe;
  END IF;
END
$$;
