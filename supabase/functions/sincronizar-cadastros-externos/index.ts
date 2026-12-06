// DAT-01 / DAT-02: espelha cadastros que pertencem a outros sistemas.
//
//   fornecedor, transportadora -> Singu V2 (EXTERNAL_CRM_*)
//   colaborador, cargo         -> Departamento Pessoal V3 (EXTERNAL_HR_*)
//
// Regra (ver docs/SINCRONIZACAO_ENTRE_SISTEMAS.md): o Brindes so LE a origem
// e grava a copia em `espelho_*`. Nunca escreve na origem. Linha que sumiu da
// origem vira `ativo = false` em vez de ser apagada, para nao quebrar pedido
// antigo que a referencia.
//
// Chamada pelo cron `sicoob-sincroniza-cadastros` (04:20) e aceita
// `POST` manual com o mesmo segredo interno.

import { getCorsHeaders } from "../_shared/cors.ts";
import { requireInternalService } from "../_shared/internal-service-auth.ts";
import { resolveCredential } from "../_shared/credentials.ts";
import { createClient } from "npm:@supabase/supabase-js@2.95.0";
import { castSupabaseClient } from "../_shared/supabase-client-adapter.ts";
import { guardPublicEndpoint, publicEndpointBudgets } from "../_shared/public-endpoint-guard.ts";
import { createStructuredLogger } from "../_shared/structured-logger.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";

const PAGINA = 1000;

interface ResultadoFonte {
  fonte: "singu" | "departamento_pessoal";
  alvo: string;
  lidos: number;
  gravados: number;
  desativados: number;
  erro?: string;
}

function texto(valor: unknown): string | null {
  if (valor === null || valor === undefined) return null;
  const limpo = String(valor).trim();
  return limpo ? limpo : null;
}

function lista(valor: unknown): string[] | null {
  return Array.isArray(valor) ? valor.map((v) => String(v)) : null;
}

function numero(valor: unknown): number | null {
  if (valor === null || valor === undefined || valor === "") return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
}

function booleano(valor: unknown): boolean | null {
  return typeof valor === "boolean" ? valor : null;
}

/** Le todas as paginas de uma tabela da origem. */
async function lerTudo(
  url: string,
  chave: string,
  tabela: string,
  query: string,
): Promise<Record<string, unknown>[]> {
  const linhas: Record<string, unknown>[] = [];
  for (let inicio = 0; ; inicio += PAGINA) {
    const resposta = await fetch(`${url.replace(/\/$/, "")}/rest/v1/${tabela}?${query}&limit=${PAGINA}&offset=${inicio}`, {
      headers: { apikey: chave, Authorization: `Bearer ${chave}`, Accept: "application/json" },
    });
    if (!resposta.ok) {
      throw new Error(`${tabela}: HTTP ${resposta.status} ${(await resposta.text()).slice(0, 200)}`);
    }
    const pagina = (await resposta.json()) as Record<string, unknown>[];
    linhas.push(...pagina);
    if (pagina.length < PAGINA) break;
  }
  return linhas;
}

/** Marca como inativo o que nao veio nesta rodada. */
async function desativarAusentes(
  service: ReturnType<typeof castSupabaseClient>,
  tabela: string,
  idsPresentes: string[],
  coluna = "source_id",
): Promise<number> {
  let query = service.from(tabela).update({ ativo: false, updated_at: new Date().toISOString() }).eq("ativo", true);
  if (idsPresentes.length > 0) {
    query = query.not(coluna, "in", `(${idsPresentes.map((id) => `"${id}"`).join(",")})`);
  }
  const { data, error } = await query.select(coluna);
  if (error) throw new Error(`${tabela}: desativacao falhou: ${error.message}`);
  return (data ?? []).length;
}

async function sincronizarFornecedores(
  service: ReturnType<typeof castSupabaseClient>,
  url: string,
  chave: string,
): Promise<ResultadoFonte> {
  const empresas = await lerTudo(
    url,
    chave,
    "companies",
    "select=id,razao_social,nome_fantasia,nome_crm,cnpj,inscricao_estadual,website,status,logo_url&is_supplier=eq.true&deleted_at=is.null",
  );
  const extras = await lerTudo(
    url,
    chave,
    "suppliers",
    "select=id,company_id,categoria,tipo_fornecedor,produtos,servicos,perfil_preco,prazo_entrega_medio,pedido_minimo,forma_pagamento,prazo_pagamento,api_url,tem_integracao,homologado",
  );
  const porEmpresa = new Map<string, Record<string, unknown>>();
  for (const item of extras) {
    const chaveEmpresa = texto(item.company_id);
    if (chaveEmpresa) porEmpresa.set(chaveEmpresa, item);
  }

  const agora = new Date().toISOString();
  const linhas = empresas.map((empresa) => {
    const extra = porEmpresa.get(String(empresa.id)) ?? {};
    return {
      source_id: String(empresa.id),
      company_id: String(empresa.id),
      supplier_id: texto(extra.id),
      razao_social: texto(empresa.razao_social),
      nome_fantasia: texto(empresa.nome_fantasia),
      nome_crm: texto(empresa.nome_crm),
      cnpj: texto(empresa.cnpj),
      inscricao_estadual: texto(empresa.inscricao_estadual),
      website: texto(empresa.website),
      status: texto(empresa.status),
      logo_url: texto(empresa.logo_url),
      categoria: texto(extra.categoria),
      tipo_fornecedor: texto(extra.tipo_fornecedor),
      produtos: lista(extra.produtos),
      servicos: lista(extra.servicos),
      perfil_preco: texto(extra.perfil_preco),
      prazo_entrega_medio: numero(extra.prazo_entrega_medio),
      pedido_minimo: numero(extra.pedido_minimo),
      forma_pagamento: texto(extra.forma_pagamento),
      prazo_pagamento: texto(extra.prazo_pagamento),
      api_url: texto(extra.api_url),
      tem_integracao: booleano(extra.tem_integracao),
      homologado: booleano(extra.homologado),
      ativo: true,
      source_hash: `${empresa.id}:${texto(empresa.razao_social) ?? ""}:${texto(empresa.status) ?? ""}:${texto(extra.id) ?? ""}:${texto(extra.perfil_preco) ?? ""}`,
      synced_at: agora,
      updated_at: agora,
    };
  });

  const { error } = await service.from("espelho_fornecedores").upsert(linhas, { onConflict: "source_id" });
  if (error) throw new Error(`espelho_fornecedores: ${error.message}`);
  const desativados = await desativarAusentes(service, "espelho_fornecedores", linhas.map((l) => l.source_id));

  return {
    fonte: "singu",
    alvo: "espelho_fornecedores",
    lidos: empresas.length,
    gravados: linhas.length,
    desativados,
  };
}

async function sincronizarTransportadoras(
  service: ReturnType<typeof castSupabaseClient>,
  url: string,
  chave: string,
): Promise<ResultadoFonte> {
  const empresas = await lerTudo(
    url,
    chave,
    "companies",
    "select=id,razao_social,nome_fantasia,nome_crm,cnpj,website,status,logo_url&is_carrier=eq.true&deleted_at=is.null",
  );
  const extras = await lerTudo(
    url,
    chave,
    "carriers",
    "select=id,company_id,tipo_transporte,estados_atendidos,cidades_atendidas,prazo_por_trecho,tipo_frete,tabela_frete,transportadora_validada,homologado,score_geral",
  );
  const porEmpresa = new Map<string, Record<string, unknown>>();
  for (const item of extras) {
    const chaveEmpresa = texto(item.company_id);
    if (chaveEmpresa) porEmpresa.set(chaveEmpresa, item);
  }

  const agora = new Date().toISOString();
  const linhas = empresas.map((empresa) => {
    const extra = porEmpresa.get(String(empresa.id)) ?? {};
    return {
      source_id: String(empresa.id),
      company_id: String(empresa.id),
      carrier_id: texto(extra.id),
      razao_social: texto(empresa.razao_social),
      nome_fantasia: texto(empresa.nome_fantasia),
      nome_crm: texto(empresa.nome_crm),
      cnpj: texto(empresa.cnpj),
      website: texto(empresa.website),
      status: texto(empresa.status),
      logo_url: texto(empresa.logo_url),
      tipo_transporte: texto(extra.tipo_transporte),
      estados_atendidos: lista(extra.estados_atendidos),
      cidades_atendidas: lista(extra.cidades_atendidas),
      prazo_por_trecho: extra.prazo_por_trecho ?? null,
      tipo_frete: texto(extra.tipo_frete),
      tabela_frete: extra.tabela_frete ?? null,
      transportadora_validada: booleano(extra.transportadora_validada),
      homologado: booleano(extra.homologado),
      score_geral: numero(extra.score_geral),
      ativo: true,
      source_hash: `${empresa.id}:${texto(empresa.razao_social) ?? ""}:${texto(empresa.status) ?? ""}:${texto(extra.id) ?? ""}`,
      synced_at: agora,
      updated_at: agora,
    };
  });

  const { error } = await service.from("espelho_transportadoras").upsert(linhas, { onConflict: "source_id" });
  if (error) throw new Error(`espelho_transportadoras: ${error.message}`);
  const desativados = await desativarAusentes(service, "espelho_transportadoras", linhas.map((l) => l.source_id));

  return {
    fonte: "singu",
    alvo: "espelho_transportadoras",
    lidos: empresas.length,
    gravados: linhas.length,
    desativados,
  };
}

async function sincronizarColaboradores(
  service: ReturnType<typeof castSupabaseClient>,
  url: string,
  chave: string,
): Promise<ResultadoFonte> {
  // LGPD: so o minimo para identificar a pessoa e o cargo. Nada de CPF,
  // salario, dado bancario, nome de mae/pai, conjuge ou afastamento.
  //
  // Medido na origem em 03/12/2026: `colaboradores` ja guarda `cargo` e
  // `departamento` como texto, e o e-mail util fica em `email` (o campo
  // `email_corporativo` e `cargo_id` estao nulos em 100% das linhas).
  // Por isso nao ha join com `cargos`/`departamentos`.
  const pessoas = await lerTudo(
    url,
    chave,
    "colaboradores",
    "select=id,nome_completo,email,email_corporativo,matricula,cargo,departamento,status,data_admissao",
  );

  const agora = new Date().toISOString();
  const linhas = pessoas.map((pessoa) => {
    const cargo = texto(pessoa.cargo);
    return {
      source_id: String(pessoa.id),
      nome_completo: texto(pessoa.nome_completo),
      email_corporativo: texto(pessoa.email_corporativo) ?? texto(pessoa.email),
      matricula: texto(pessoa.matricula),
      cargo_nome: cargo,
      departamento_nome: texto(pessoa.departamento),
      status: texto(pessoa.status),
      data_admissao: texto(pessoa.data_admissao),
      ativo: true,
      source_hash: `${pessoa.id}:${texto(pessoa.nome_completo) ?? ""}:${texto(pessoa.status) ?? ""}:${cargo ?? ""}`,
      synced_at: agora,
      updated_at: agora,
    };
  });

  const { error } = await service.from("espelho_colaboradores").upsert(linhas, { onConflict: "source_id" });
  if (error) throw new Error(`espelho_colaboradores: ${error.message}`);
  const desativados = await desativarAusentes(service, "espelho_colaboradores", linhas.map((l) => l.source_id));

  return {
    fonte: "departamento_pessoal",
    alvo: "espelho_colaboradores",
    lidos: pessoas.length,
    gravados: linhas.length,
    desativados,
  };
}

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const limitado = await guardPublicEndpoint(req, "sincronizar-cadastros-externos", publicEndpointBudgets.generic);
  if (limitado) return limitado;
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "metodo_nao_permitido" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const denied = await requireInternalService(req);
  if (denied) return denied;

  const log = createStructuredLogger({ fn: "sincronizar-cadastros-externos", requestId: getOrCreateRequestId(req), req });

  const service = castSupabaseClient(createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  ));

  const [urlSingu, chaveSingu, urlDp, chaveDp] = await Promise.all([
    resolveCredential("EXTERNAL_CRM_URL", service),
    resolveCredential("EXTERNAL_CRM_SERVICE_ROLE_KEY", service),
    resolveCredential("EXTERNAL_HR_URL", service),
    resolveCredential("EXTERNAL_HR_SERVICE_ROLE_KEY", service),
  ]);

  const resultados: ResultadoFonte[] = [];

  const rodar = async (
    fonte: "singu" | "departamento_pessoal",
    alvo: string,
    url: string | null,
    chave: string | null,
    executar: () => Promise<ResultadoFonte>,
  ) => {
    if (!url || !chave) {
      log.warn("fonte_sem_credencial", { fonte, alvo });
      resultados.push({ fonte, alvo, lidos: 0, gravados: 0, desativados: 0, erro: "credencial_ausente" });
      return;
    }
    const inicio = new Date().toISOString();
    try {
      const resultado = await executar();
      log.info("fonte_sincronizada", { fonte, alvo, lidos: resultado.lidos, gravados: resultado.gravados, desativados: resultado.desativados });
      resultados.push(resultado);
      await service.from("sincronizacoes_execucoes").insert({
        fonte,
        alvo,
        iniciado_em: inicio,
        finalizado_em: new Date().toISOString(),
        status: "sucesso",
        registros_lidos: resultado.lidos,
        registros_gravados: resultado.gravados,
        registros_desativados: resultado.desativados,
      });
    } catch (erro) {
      const mensagem = erro instanceof Error ? erro.message : String(erro);
      log.error("fonte_falhou", { fonte, alvo, err: erro });
      resultados.push({ fonte, alvo, lidos: 0, gravados: 0, desativados: 0, erro: mensagem });
      await service.from("sincronizacoes_execucoes").insert({
        fonte,
        alvo,
        iniciado_em: inicio,
        finalizado_em: new Date().toISOString(),
        status: "erro",
        erro: mensagem.slice(0, 500),
      });
    }
  };

  await rodar("singu", "espelho_fornecedores", urlSingu.value, chaveSingu.value, () =>
    sincronizarFornecedores(service, urlSingu.value!, chaveSingu.value!));

  await rodar("singu", "espelho_transportadoras", urlSingu.value, chaveSingu.value, () =>
    sincronizarTransportadoras(service, urlSingu.value!, chaveSingu.value!));

  await rodar("departamento_pessoal", "espelho_colaboradores", urlDp.value, chaveDp.value, () =>
    sincronizarColaboradores(service, urlDp.value!, chaveDp.value!));

  const falhou = resultados.some((r) => r.erro);
  return log.respond(new Response(JSON.stringify({ ok: !falhou, resultados }), {
    status: falhou ? 207 : 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  }));
});
