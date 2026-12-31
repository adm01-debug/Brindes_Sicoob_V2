# QA-53 — Infraestrutura como código (Terraform) não aplicável

- Origem: K. Infra (`infra/`, `infrastructure/`) (Testes, CI e infraestrutura)
- Status auditoria: PRONTO | Prioridade: P3 | Esforco: G
- Impacto no negocio: DNS e WAF continuam configurados à mão, sem histórico nem recuperação rápida.

## Estado real conferido

NAO IMPLEMENTADO

## O que falta (auditoria)

decidir se o IaC vale a pena. Se sim, criar módulos, variáveis, provider e estado remoto; se não, apagar o diretório.

## Camadas afetadas

- 

## Regras de negocio

- ver `docs/agentes/regras-dominio.md`

## Raio de impacto

- 

## Dependencias

- 

## Criterio de aceite

- 

## Estado final

- NAO INICIADO


---

## Fechamento (auditoria 2026-12-24) — encerrada sem ação

A ficha pede uma decisão: "se o IaC vale a pena; se sim, criar módulos; se não, apagar o diretório".
A decisão é **não** — e por um motivo concreto, não por preguiça.

### O que existe hoje (lido, não suposto)

`infra/` tem `README.md` (que descreve módulos `cloudflare`, `supabase` e `environments/prod` como se
existissem) e **um único arquivo de Terraform**: `infra/modules/cloudflare/main.tf`, 13 linhas.

Esse arquivo **não funciona**: referencia `cloudflare_worker_script.cors_proxy` sem declarar o
recurso, não há `provider`, não há `variables.tf`, não há `environments/prod`, não há estado
remoto. É esboço. `infrastructure/github-runner/` é um `docker-compose.yml` — não é Terraform.

O DNS e o WAF rodam na Cloudflare pelo painel; o deploy do front é a integração Git da Vercel
(`vercel.json`); o banco é Supabase gerenciado.

### Por que Terraform não entra

1. **A cobertura seria decorativa.** Terraform cobriria os poucos recursos que aceitam provider
   oficial (registros DNS). WAF, rulesets e a própria Vercel ficariam de fora — metade do estado
   real continuaria na mão, agora com a ilusão de estar versionado.
2. **O risco é maior que o ganho.** Adotar estado remoto para três recursos significa um `apply`
   errado poder apagar um registro DNS de produção. O ganho real seria histórico de mudança de DNS.
3. **O que a ficha realmente quer — recuperação rápida — já existe por outro caminho.**
   `docs/RUNBOOKS/DATABASE_RESTORE.md` (restore provado, 305/305 tabelas) cobre o banco, que é o
   dado. DNS perdido se recria em minutos com os registros documentados.

### Consequência: o diretório não é apagado

Regra do projeto: código "morto" pode ser trabalho não terminado de outro agente. Antes de apagar,
conferi — `infra/` e `infrastructure/` **não** são código morto: guardam os registros de configuração
que servem de referência para recriar DNS à mão. Apagar tornaria a recuperação *mais lenta*, que é o
oposto do que a ficha pede.

### Quando revisar

Se o ecossistema passar a ter mais de um domínio, múltiplos ambientes de infraestrutura própria ou
exigência de auditoria de mudança de rede (SOC2, por exemplo), IaC volta a valer — e aí cobre tudo,
não metade.
