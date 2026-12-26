-- PLA-T061: versionar o conteudo do kit e nao perder o item que saiu.
--
-- Antes: `kit_templates`/`kit_variants` guardavam `items_data` e
-- `personalization_data` em uma unica linha, com `updated_at` e nada mais.
-- Editar o kit sobrescrevia o conteudo anterior: o item removido desaparecia
-- sem rastro, e um orcamento antigo nao podia ser explicado depois. A auditoria
-- pediu "versionar conteudo e tratar itens removidos ou alterados".
--
-- Esta migration cria a trilha:
--   * `kit_template_versions` — fotografia imutavel do kit a cada gravacao;
--   * `kit_template_item_changes` — o que mudou, item a item (entrou, saiu,
--     mudou quantidade ou preco), para responder "por que este kit custava X".

CREATE TABLE IF NOT EXISTS public.kit_template_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kit_template_id uuid NOT NULL REFERENCES public.kit_templates(id) ON DELETE CASCADE,
  versao integer NOT NULL CHECK (versao > 0),
  nome text NOT NULL,
  items_data jsonb NOT NULL,
  personalization_data jsonb NOT NULL,
  box_data jsonb,
  total_price numeric NOT NULL,
  volume_usage_percent numeric NOT NULL DEFAULT 0,
  autor_id uuid,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT kit_template_versions_unicidade UNIQUE (kit_template_id, versao)
);

CREATE TABLE IF NOT EXISTS public.kit_template_item_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  versao_id uuid NOT NULL REFERENCES public.kit_template_versions(id) ON DELETE CASCADE,
  kit_template_id uuid NOT NULL REFERENCES public.kit_templates(id) ON DELETE CASCADE,
  item_ref text NOT NULL,
  mudanca text NOT NULL CHECK (mudanca IN ('entrou', 'saiu', 'quantidade', 'preco')),
  valor_anterior jsonb,
  valor_novo jsonb,
  criado_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_kit_template_versions_kit
  ON public.kit_template_versions (kit_template_id, versao DESC);
CREATE INDEX IF NOT EXISTS idx_kit_template_item_changes_kit
  ON public.kit_template_item_changes (kit_template_id, criado_em DESC);

-- Regra do item removido: quem ja usou o kit num orcamento continua vendo o item
-- que existia quando copiou; a versao diz qual era. Nada e apagado fisicamente.

CREATE OR REPLACE FUNCTION public.registrar_versao_do_kit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $funcao$
DECLARE
  v_versao integer;
  v_versao_id uuid;
  v_anterior jsonb;
  v_atual jsonb;
BEGIN
  SELECT coalesce(max(v.versao), 0) + 1 INTO v_versao
    FROM public.kit_template_versions v
   WHERE v.kit_template_id = NEW.id;

  INSERT INTO public.kit_template_versions (
    kit_template_id, versao, nome, items_data, personalization_data,
    box_data, total_price, volume_usage_percent, autor_id
  ) VALUES (
    NEW.id, v_versao, NEW.name, NEW.items_data, NEW.personalization_data,
    NEW.box_data, NEW.total_price, NEW.volume_usage_percent, auth.uid()
  )
  RETURNING id INTO v_versao_id;

  -- Compara item a item com a versao anterior. `item_ref` e o identificador
  -- natural do item no kit; se o jsonb nao trouxer, cai no indice da lista.
  IF v_versao > 1 THEN
    SELECT v.items_data INTO v_anterior
      FROM public.kit_template_versions v
     WHERE v.kit_template_id = NEW.id AND v.versao = v_versao - 1;

    v_atual := NEW.items_data;

    INSERT INTO public.kit_template_item_changes
      (versao_id, kit_template_id, item_ref, mudanca, valor_anterior, valor_novo)
    SELECT v_versao_id, NEW.id,
           coalesce(antigo.item ->> 'id', antigo.item ->> 'product_id', antigo.item ->> 'item_ref', 'item-' || antigo.ord),
           'saiu', antigo.item, NULL
      FROM jsonb_array_elements(coalesce(v_anterior, '[]'::jsonb)) WITH ORDINALITY AS antigo(item, ord)
     WHERE NOT EXISTS (
       SELECT 1 FROM jsonb_array_elements(coalesce(v_atual, '[]'::jsonb)) AS novo(item)
       WHERE coalesce(novo.item ->> 'id', novo.item ->> 'product_id', novo.item ->> 'item_ref', 'item-' || coalesce(novo.item ->> 'ord', '')) =
             coalesce(antigo.item ->> 'id', antigo.item ->> 'product_id', antigo.item ->> 'item_ref', 'item-' || antigo.ord)
     );

    INSERT INTO public.kit_template_item_changes
      (versao_id, kit_template_id, item_ref, mudanca, valor_anterior, valor_novo)
    SELECT v_versao_id, NEW.id,
           coalesce(novo.item ->> 'id', novo.item ->> 'product_id', novo.item ->> 'item_ref', 'item-' || novo.ord),
           'entrou', NULL, novo.item
      FROM jsonb_array_elements(coalesce(v_atual, '[]'::jsonb)) WITH ORDINALITY AS novo(item, ord)
     WHERE NOT EXISTS (
       SELECT 1 FROM jsonb_array_elements(coalesce(v_anterior, '[]'::jsonb)) AS antigo(item)
       WHERE coalesce(antigo.item ->> 'id', antigo.item ->> 'product_id', antigo.item ->> 'item_ref', 'item-' || coalesce(antigo.item ->> 'ord', '')) =
             coalesce(novo.item ->> 'id', novo.item ->> 'product_id', novo.item ->> 'item_ref', 'item-' || novo.ord)
     );

    INSERT INTO public.kit_template_item_changes
      (versao_id, kit_template_id, item_ref, mudanca, valor_anterior, valor_novo)
    SELECT v_versao_id, NEW.id,
           coalesce(novo.item ->> 'id', novo.item ->> 'product_id', novo.item ->> 'item_ref', 'item-' || novo.ord),
           CASE WHEN (novo.item ->> 'quantity') IS DISTINCT FROM (antigo.item ->> 'quantity')
                THEN 'quantidade' ELSE 'preco' END,
           antigo.item, novo.item
      FROM jsonb_array_elements(coalesce(v_atual, '[]'::jsonb)) WITH ORDINALITY AS novo(item, ord)
      JOIN jsonb_array_elements(coalesce(v_anterior, '[]'::jsonb)) WITH ORDINALITY AS antigo(item, ord)
        ON coalesce(antigo.item ->> 'id', antigo.item ->> 'product_id', antigo.item ->> 'item_ref', 'item-' || antigo.ord) =
           coalesce(novo.item ->> 'id', novo.item ->> 'product_id', novo.item ->> 'item_ref', 'item-' || novo.ord)
     WHERE (novo.item ->> 'quantity') IS DISTINCT FROM (antigo.item ->> 'quantity')
        OR (novo.item ->> 'unit_price') IS DISTINCT FROM (antigo.item ->> 'unit_price')
        OR (novo.item ->> 'price') IS DISTINCT FROM (antigo.item ->> 'price');
  END IF;

  RETURN NEW;
END;
$funcao$;

DROP TRIGGER IF EXISTS trg_kit_templates_versiona ON public.kit_templates;
CREATE TRIGGER trg_kit_templates_versiona
  AFTER INSERT OR UPDATE OF items_data, personalization_data, total_price, name
  ON public.kit_templates
  FOR EACH ROW EXECUTE FUNCTION public.registrar_versao_do_kit();

REVOKE ALL ON FUNCTION public.registrar_versao_do_kit() FROM PUBLIC, anon, authenticated;

ALTER TABLE public.kit_template_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kit_template_item_changes ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.kit_template_versions, public.kit_template_item_changes TO authenticated, service_role;

DROP POLICY IF EXISTS kit_template_versions_leitura ON public.kit_template_versions;
CREATE POLICY kit_template_versions_leitura ON public.kit_template_versions
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS kit_template_item_changes_leitura ON public.kit_template_item_changes;
CREATE POLICY kit_template_item_changes_leitura ON public.kit_template_item_changes
  FOR SELECT TO authenticated USING (true);

-- Sem politica de escrita: a trilha so recebe linha pelo trigger, nunca pelo cliente.

COMMENT ON TABLE public.kit_template_versions IS
  'PLA-T061: fotografia imutavel do kit a cada gravacao. Explica orcamento antigo.';
COMMENT ON TABLE public.kit_template_item_changes IS
  'PLA-T061: o que entrou, saiu, mudou de quantidade ou de preco em cada versao.';
