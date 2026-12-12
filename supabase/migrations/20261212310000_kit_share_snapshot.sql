-- PLA-T067: o link de apresentacao lia o kit ao vivo. Editar o kit depois de
-- enviar o link mostrava ao cliente outra composicao — item trocado, cor ou
-- quantidade diferente — sem que ele soubesse, e um kit excluido derrubava o
-- link com 404. Estes dois campos congelam o que o vendedor enviou.
--
-- `snapshot` guarda o mesmo payload publico que a edge kit-public-view serve ao
-- cliente (sem custo, SKU nem ids internos), gravado no momento da geracao do
-- link. Links anteriores ficam com snapshot NULL e continuam lendo custom_kits
-- ao vivo, entao nada quebra durante a transicao.
ALTER TABLE public.kit_share_tokens
  ADD COLUMN IF NOT EXISTS snapshot jsonb,
  ADD COLUMN IF NOT EXISTS snapshot_version integer;

COMMENT ON COLUMN public.kit_share_tokens.snapshot IS
  'Composicao congelada do kit apresentada ao cliente (payload publico, sem custo nem SKU). NULL nos links gerados antes de 12/12/2026.';
COMMENT ON COLUMN public.kit_share_tokens.snapshot_version IS
  'Versao do formato de public.kit_share_tokens.snapshot; NULL quando o link le o kit ao vivo.';

ALTER TABLE public.kit_share_tokens
  DROP CONSTRAINT IF EXISTS kit_share_tokens_snapshot_version_coerente;
ALTER TABLE public.kit_share_tokens
  ADD CONSTRAINT kit_share_tokens_snapshot_version_coerente
  CHECK (snapshot IS NULL OR (snapshot_version IS NOT NULL AND snapshot_version >= 1));
