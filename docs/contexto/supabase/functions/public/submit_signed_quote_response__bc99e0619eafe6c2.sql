CREATE OR REPLACE FUNCTION public.submit_signed_quote_response(_token text, _response text, _signer_name text, _signer_document text, _signature_data_url text, _signer_ip text, _signer_user_agent text)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT public.submit_signed_quote_response(
    _token, _response, NULL, _signer_name, _signer_document,
    _signature_data_url, _signer_ip, _signer_user_agent
  );
$function$
