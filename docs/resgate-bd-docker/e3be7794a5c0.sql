-- Resgatado de volume Docker orfao (esquema e3be7794a5c0); NAO e migration.
-- Itens: TABLE:actor_status
-- Bancos de origem (exemplos): 77c02eb2cd61/postgres, 37f697707550/postgres, 95096796ddca/postgres, c35f9ee6954b/postgres, 132e82a1515d/postgres (+0)

CREATE FUNCTION public.sicoob_actor_is_active(_user_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public'
    AS $$ SELECT EXISTS (SELECT 1 FROM public.actor_status WHERE user_id=_user_id AND active) $$;
CREATE TABLE public.actor_status (
    user_id uuid NOT NULL,
    active boolean NOT NULL
);
ALTER TABLE ONLY public.actor_status
    ADD CONSTRAINT actor_status_pkey PRIMARY KEY (user_id);
