-- NOVO-12: o gatilho que cria o token de aprovação do orçamento chamava
-- gen_random_bytes(32) com search_path = public, mas o pgcrypto deste projeto
-- vive no schema `extensions`. Toda inserção em quote_approval_tokens falhava
-- com "function gen_random_bytes(integer) does not exist", a tabela tinha 0
-- linhas em produção e o vendedor via "Erro ao gerar link de aprovação".
--
-- Esta migration recria a função com referência qualificada e search_path
-- vazio, sem tocar no gatilho (mesmo nome/schema) nem na tabela.
CREATE OR REPLACE FUNCTION public.generate_secure_token()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- 32 bytes = 64 caracteres hex
  NEW.token := encode(extensions.gen_random_bytes(32), 'hex');
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.generate_secure_token() FROM PUBLIC;

COMMENT ON FUNCTION public.generate_secure_token() IS
  'Gera token de aprovação (64 hex). pgcrypto fica em extensions: referência qualificada e search_path vazio (NOVO-12).';
