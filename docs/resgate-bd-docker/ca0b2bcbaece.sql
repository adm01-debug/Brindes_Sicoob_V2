-- Resgatado de volume Docker orfao (esquema ca0b2bcbaece); NAO e migration.
-- Itens: TABLE:ocoes
-- Bancos de origem (exemplos): 2b6b2c25d846/postgres (+0)

CREATE TABLE public.ocoes (
    id integer NOT NULL,
    status text,
    sla_deadline timestamp with time zone,
    sla_status text DEFAULT 'normal'::text
);
ALTER TABLE ONLY public.ocoes
    ADD CONSTRAINT ocoes_pkey PRIMARY KEY (id);
CREATE TRIGGER t BEFORE INSERT OR UPDATE ON public.ocoes FOR EACH ROW EXECUTE FUNCTION public.check_order_sla();
