-- PLB-10: a proposta aprovada não dizia se impostos estavam dentro do valor.
-- Sem coluna, o vendedor não tinha onde registrar a situação e o cliente
-- aprovava um total às cegas. Aqui só se ARMAZENA a declaração; a regra fiscal
-- (PLB-58) continua pendente de decisão e nada é calculado automaticamente.

ALTER TABLE public.quotes
  ADD COLUMN IF NOT EXISTS taxes_included text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS taxes_pending  text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS tax_note       text;

COMMENT ON COLUMN public.quotes.taxes_included IS
  'PLB-10: tributos já embutidos no total. Vazio = situação não declarada.';
COMMENT ON COLUMN public.quotes.taxes_pending IS
  'PLB-10: tributos que só são calculados na emissão da nota fiscal.';
COMMENT ON COLUMN public.quotes.tax_note IS
  'PLB-10: ressalva livre do vendedor sobre a tributação da proposta.';

-- Guarda de integridade: item vazio viraria linha em branco na proposta.
ALTER TABLE public.quotes
  ADD CONSTRAINT quotes_taxes_included_sem_vazio
    CHECK (array_position(taxes_included, '') IS NULL),
  ADD CONSTRAINT quotes_taxes_pending_sem_vazio
    CHECK (array_position(taxes_pending, '') IS NULL);
