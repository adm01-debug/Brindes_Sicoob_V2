CREATE OR REPLACE FUNCTION public.verificar_acesso_por_ip(_ip text, _cidade text DEFAULT NULL::text, _uf text DEFAULT NULL::text, _pais text DEFAULT NULL::text, _geo_indisponivel boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  cfg public.access_security_settings;
  ip_limpo text := public.normalizar_ip(_ip);
  permitido boolean := true;
  motivo text := 'ok';
  aceita boolean;
BEGIN
  SELECT * INTO cfg FROM public.access_security_settings ORDER BY updated_at DESC LIMIT 1;

  IF cfg IS NULL OR NOT (cfg.ip_whitelist_enabled OR cfg.city_whitelist_enabled) THEN
    RETURN jsonb_build_object('allowed', true, 'reason', 'sem_restricao', 'fail_closed', false);
  END IF;

  IF ip_limpo IS NULL THEN
    RETURN jsonb_build_object(
      'allowed', NOT cfg.block_unknown_locations,
      'reason', 'ip_desconhecido',
      'fail_closed', cfg.block_unknown_locations
    );
  END IF;

  IF cfg.ip_whitelist_enabled THEN
    SELECT EXISTS (
      SELECT 1 FROM public.ip_whitelist w
      WHERE w.is_active
        AND (
          w.ip_address = ip_limpo
          OR (
            position('/' IN w.ip_address) > 0
            AND split_part(w.ip_address, '/', 2) = '16'
            AND split_part(ip_limpo, '.', 1) = split_part(w.ip_address, '.', 1)
            AND split_part(ip_limpo, '.', 2) = split_part(w.ip_address, '.', 2)
          )
        )
    ) INTO aceita;

    IF NOT aceita THEN
      -- Lista vazia significa "nenhum IP cadastrado": nada e bloqueado por engano.
      SELECT count(*) > 0 INTO aceita FROM public.ip_whitelist WHERE is_active;
      IF aceita THEN
        permitido := false;
        motivo := 'ip_not_whitelisted';
      END IF;
    END IF;
  END IF;

  IF permitido AND cfg.city_whitelist_enabled THEN
    IF _geo_indisponivel OR _cidade IS NULL THEN
      -- Antes o cliente liberava o acesso quando a geolocalizacao falhava.
      IF cfg.block_unknown_locations THEN
        permitido := false;
        motivo := 'geo_indisponivel';
      ELSE
        motivo := 'geo_indisponivel_liberado';
      END IF;
    ELSE
      SELECT EXISTS (
        SELECT 1 FROM public.city_whitelist c
        WHERE c.is_active
          AND lower(c.city_name) = lower(_cidade)
          AND (c.state IS NULL OR lower(c.state) = lower(coalesce(_uf, '')))
          AND lower(c.country_code) = lower(coalesce(_pais, 'BR'))
      ) INTO aceita;

      IF NOT aceita THEN
        SELECT count(*) > 0 INTO aceita FROM public.city_whitelist WHERE is_active;
        IF aceita THEN
          permitido := false;
          motivo := 'city_not_whitelisted';
        END IF;
      END IF;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'allowed', permitido,
    'reason', motivo,
    'ip', ip_limpo,
    'fail_closed', NOT permitido
  );
END;
$function$
