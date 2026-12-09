-- EDG-29: a resposta pelo link publico passa a aceitar a observacao do cliente.
--
-- Antes: a edge `quote-approval` validava `notes` (ate 2000 caracteres) e
-- descartava o valor; `submit_signed_quote_response` nao tinha parametro de
-- observacao e chamava `apply_local_quote_approval_response` com NULL no lugar
-- de `_response_notes`. Resultado: o cliente recusava sem poder dizer o motivo,
-- e `quotes.client_response_notes` / `quote_approval_tokens.response_notes`
-- ficavam sempre vazios.
--
-- `apply_local_quote_approval_response` já aceita e grava `_response_notes`
-- (length > 2000 -> 22023). Esta migration só abre o parametro na RPC assinada,
-- mantendo o mesmo contrato de permissao: service_role apenas.

-- A assinatura antiga (7 argumentos) NAO e removida: a edge `quote-approval` so
-- passa a enviar a observacao depois do proximo PUBLICAR. Enquanto isso, a edge
-- publicada continua chamando a versao de 7 argumentos; dropa-la derrubaria a
-- aprovacao publica ate la. A versao antiga vira um invólucro (observacao NULL).

CREATE FUNCTION public.submit_signed_quote_response(
  _token text, _response text, _response_notes text, _signer_name text,
  _signer_document text, _signature_data_url text, _signer_ip text, _signer_user_agent text
)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _signer_name IS NULL OR length(btrim(_signer_name)) NOT BETWEEN 2 AND 200
     OR _signer_document IS NULL OR _signer_document !~ '^([0-9]{11}|[0-9]{14})$'
     OR _signature_data_url IS NULL OR length(_signature_data_url) NOT BETWEEN 40 AND 262144
     OR _signature_data_url !~ '^data:image/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$'
     OR (_response_notes IS NOT NULL AND length(_response_notes) > 2000)
     OR length(_signer_ip) > 64 OR length(_signer_user_agent) > 512 THEN
    RAISE EXCEPTION 'Dados da assinatura inválidos.' USING ERRCODE = '22023';
  END IF;
  RETURN public.apply_local_quote_approval_response(
    _token, _response, NULLIF(btrim(_response_notes), ''), btrim(_signer_name),
    _signer_document, _signature_data_url, _signer_ip, _signer_user_agent
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_signed_quote_response(text,text,text,text,text,text,text,text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_signed_quote_response(text,text,text,text,text,text,text,text)
  TO service_role;

CREATE OR REPLACE FUNCTION public.submit_signed_quote_response(
  _token text, _response text, _signer_name text, _signer_document text,
  _signature_data_url text, _signer_ip text, _signer_user_agent text
)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT public.submit_signed_quote_response(
    _token, _response, NULL, _signer_name, _signer_document,
    _signature_data_url, _signer_ip, _signer_user_agent
  );
$$;

REVOKE ALL ON FUNCTION public.submit_signed_quote_response(text,text,text,text,text,text,text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_signed_quote_response(text,text,text,text,text,text,text)
  TO service_role;

COMMENT ON FUNCTION public.submit_signed_quote_response(text,text,text,text,text,text,text,text)
  IS 'EDG-29: resposta assinada pelo link publico, com observacao do cliente (NULLIF para nao gravar string vazia).';
