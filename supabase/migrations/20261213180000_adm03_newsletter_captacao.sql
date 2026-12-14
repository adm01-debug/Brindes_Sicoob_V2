-- ADM-03: captacao publica de newsletter.
--
-- A policy `sicoob_anon_newsletter_insert` estava declarada como FOR ALL com
-- `qual = true`: anon podia SELECT/UPDATE/DELETE em `newsletter_subscribers`,
-- ou seja, ler, alterar e apagar a lista inteira de leads (e-mail e nome).
-- O nome e "insert" mas o comando era ALL.
--
-- Aqui a escrita publica fica restrita a INSERT, com o unico check que importa:
-- o e-mail precisa ser valido. Leitura e alteracao continuam so para
-- supervisor ou acima (policies sicoob_merged_*), e o painel admin usa o mesmo
-- caminho autenticado.
--
-- Reversao: DROP POLICY newsletter_anon_signup; CREATE POLICY
-- sicoob_anon_newsletter_insert ON public.newsletter_subscribers FOR ALL TO anon
-- USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS sicoob_anon_newsletter_insert ON public.newsletter_subscribers;

DROP POLICY IF EXISTS newsletter_anon_signup ON public.newsletter_subscribers;
CREATE POLICY newsletter_anon_signup
  ON public.newsletter_subscribers
  FOR INSERT
  TO anon
  WITH CHECK (
    email IS NOT NULL
    AND email ~ '^[^[:space:]@<>]+@[^[:space:]@<>]+\.[^[:space:]@<>]+$'
    AND length(email) <= 254
    AND is_active IS DISTINCT FROM false
  );

-- Os grants de leitura/escrita em massa vinham de um grant amplo; sem eles o
-- RLS ja barra, mas o grant e o que permite a tentativa chegar ao banco.
REVOKE SELECT, UPDATE, DELETE ON public.newsletter_subscribers FROM anon;
GRANT INSERT ON public.newsletter_subscribers TO anon;
