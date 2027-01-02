#!/usr/bin/env bash
# Sobe login (GoTrue), API (PostgREST), funções (edge-runtime) e um gateway sobre um banco
# descartável já criado. Uso: subir.sh <container-do-banco> <url-admin> <pasta-de-trabalho>
set -euo pipefail
DB=${1:?container do banco}; ADMIN=${2:?url admin}; OUT=${3:?pasta de trabalho}
AQUI=$(cd "$(dirname "$0")" && pwd); RAIZ=$(cd "$AQUI/../../.." && pwd)
case "$ADMIN" in *@127.0.0.1:*|*@localhost:*) ;; *) echo "só banco local"; exit 1 ;; esac
mkdir -p "$OUT"; NET=$DB-net; PW=$(openssl rand -hex 16); SEGREDO=$(openssl rand -hex 32)
chave() { node -e 'const c=require("crypto"),[s,r]=process.argv.slice(1),b=o=>Buffer.from(JSON.stringify(o)).toString("base64url"),h=b({alg:"HS256",typ:"JWT"})+"."+b({role:r,iss:"supabase",iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+86400});console.log(h+"."+c.createHmac("sha256",s).update(h).digest("base64url"))' "$SEGREDO" "$1"; }
ANON=$(chave anon); SERVICO=$(chave service_role)

psql "$ADMIN" -v ON_ERROR_STOP=1 -qAt <<SQL >/dev/null
alter role supabase_auth_admin with login password '$PW';
alter role authenticator with login password '$PW';
alter role supabase_auth_admin set search_path = auth;
grant anon, authenticated, service_role to authenticator;
alter schema auth owner to supabase_auth_admin;
do \$\$ declare r record; begin
  for r in select c.oid::regclass t from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='auth' and c.relkind in ('r','p') loop
    execute format('alter table %s owner to supabase_auth_admin', r.t); end loop;
  for r in select p.oid::regprocedure f from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='auth' loop
    execute format('alter function %s owner to supabase_auth_admin', r.f); end loop;
end \$\$;
SQL

docker network create "$NET" >/dev/null 2>&1 || true
docker network connect "$NET" "$DB" 2>/dev/null || true
docker run -d --name "$DB-auth" --network "$NET" -p 127.0.0.1:0:9999 \
  -e GOTRUE_API_HOST=0.0.0.0 -e GOTRUE_API_PORT=9999 -e API_EXTERNAL_URL=http://127.0.0.1 \
  -e GOTRUE_DB_DRIVER=postgres -e GOTRUE_DB_DATABASE_URL="postgres://supabase_auth_admin:$PW@$DB:5432/postgres" \
  -e GOTRUE_SITE_URL=http://127.0.0.1 -e GOTRUE_JWT_SECRET="$SEGREDO" -e GOTRUE_JWT_AUD=authenticated \
  -e GOTRUE_JWT_ADMIN_ROLES=service_role -e GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated \
  -e GOTRUE_MFA_TOTP_ENROLL_ENABLED=true -e GOTRUE_MFA_TOTP_VERIFY_ENABLED=true \
  -e GOTRUE_EXTERNAL_EMAIL_ENABLED=true -e GOTRUE_MAILER_AUTOCONFIRM=true \
  -e GOTRUE_RATE_LIMIT_VERIFY=1000 -e GOTRUE_RATE_LIMIT_TOKEN_REFRESH=1000 \
  public.ecr.aws/supabase/gotrue:v2.201.0 >/dev/null
docker run -d --name "$DB-rest" --network "$NET" -p 127.0.0.1:0:3000 \
  -e PGRST_DB_URI="postgres://authenticator:$PW@$DB:5432/postgres" -e PGRST_DB_SCHEMAS=public \
  -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET="$SEGREDO" -e PGRST_DB_EXTRA_SEARCH_PATH=public,extensions \
  public.ecr.aws/supabase/postgrest:v16.8 >/dev/null
docker run -d --name "$DB-edge" --network "$NET" -p 127.0.0.1:0:9000 \
  -v "$RAIZ/supabase/functions:/functions:ro" -v "$AQUI/edge-main:/main:ro" \
  -e SUPABASE_URL=http://host.docker.internal:54999 -e SUPABASE_ANON_KEY="$ANON" \
  -e SUPABASE_SERVICE_ROLE_KEY="$SERVICO" -e SUPABASE_DB_URL="postgres://postgres:postgres@$DB:5432/postgres" \
  --add-host host.docker.internal:host-gateway \
  public.ecr.aws/supabase/edge-runtime:v1.83.0 start --main-service /main >/dev/null
porta() { docker port "$DB-$1" "$2" | head -1 | cut -d: -f2; }
umask 077
cat > "$OUT/ambiente.sh" <<E
export E434_ADMIN_URL='$ADMIN'
export E434_ANON='$ANON'
export E434_SERVICO='$SERVICO'
export E434_AUTH='http://127.0.0.1:$(porta auth 9999)'
export E434_REST='http://127.0.0.1:$(porta rest 3000)'
export E434_EDGE='http://127.0.0.1:$(porta edge 9000)'
export E434_GATEWAY_PORT=54999
export E434_SAIDA='$OUT'
E
echo "ambiente: $OUT/ambiente.sh"
