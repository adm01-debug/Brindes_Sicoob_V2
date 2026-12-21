-- Resgatado de volume Docker orfao (esquema 60c06082b9eb); NAO e migration.
-- Itens: TABLE:admin_audit_log_y2028
-- Bancos de origem (exemplos): fd8953068298/audrls (+0)

CREATE TABLE public.admin_audit_log_y2028 (
    id bigint DEFAULT nextval('public.admin_audit_log_id_seq'::regclass) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    actor_id uuid,
    payload jsonb
);
ALTER TABLE ONLY public.admin_audit_log_y2028 ALTER COLUMN id SET (pg_attver=61112280);
ALTER TABLE ONLY public.admin_audit_log_y2028 ALTER COLUMN created_at SET (pg_attver=61112280);
ALTER TABLE ONLY public.admin_audit_log_y2028 ALTER COLUMN actor_id SET (pg_attver=61112280);
ALTER TABLE ONLY public.admin_audit_log_y2028 ALTER COLUMN payload SET (pg_attver=61112280);
ALTER TABLE ONLY public.admin_audit_log ATTACH PARTITION public.admin_audit_log_y2028 FOR VALUES FROM ('2028-01-01 00:00:00+00') TO ('2029-01-01 00:00:00+00');
