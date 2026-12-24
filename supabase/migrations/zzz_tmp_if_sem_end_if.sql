CREATE FUNCTION public.f() RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF true THEN
    PERFORM 1;
END;
$$;
