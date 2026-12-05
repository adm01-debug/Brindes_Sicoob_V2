// QA-40 — o que o pipeline de entrega precisa provar ANTES de publicar.
//
// O workflow de deploy publicava a lista de funções sem conferir nada além de
// "a versão subiu". Duas coisas ficavam invisíveis:
//
//  1. `supabase functions deploy <nome>` só publica o que está em
//     `supabase/functions/<nome>`. Nome que não existe no repo faz a CLI falhar
//     no meio da lista — e as seguintes nunca sobem, sem erro de contrato.
//  2. `verify_jwt` é declarado em `supabase/config.toml`. Função publicada sem
//     essa declaração herda o padrão `true` da CLI; webhook externo (`verify_jwt
//     = false`) passa a receber 401. As duas listas andam separadas e ninguém
//     comparava.
//
// Este módulo é puro (sem rede, sem disco) para ser exercido pelos testes; o
// workflow só o usa para transformar a checagem em falha do job.

/** Entrada de `supabase/config.toml` para edge function, ou `undefined` se não declarada. */
export function parseFunctionConfig(toml, slug) {
  const bloco = new RegExp("^\\[functions\\." + slug.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&") + "\\]\\n([\\s\\S]*?)(?=^\\[|(?![\\s\\S]))", "m").exec(toml);
  if (!bloco) return undefined;
  const verifyJwt = /^\s*verify_jwt\s*=\s*(true|false)\s*$/m.exec(bloco[1]);
  return { verifyJwt: verifyJwt ? verifyJwt[1] === "true" : true };
}

/**
 * Funções da allowlist que não existem no repositório (sem `index.ts`).
 * Deve ser vazio: a CLI falharia no meio do loop.
 */
export function funcoesAusentes(funcoes, raizDoRepo) {
  return funcoes.filter((slug) => !raizDoRepo.arquivos.includes(slug + "/index.ts"));
}

/**
 * Funções cujo `verify_jwt` declarado no config diverge do que o handler
 * espera. `esperado` vem de quem conhece o contrato: webhook externo precisa de
 * `false`, tudo o mais de `true`. Ausente do config conta como `true` (padrão
 * da CLI) e, portanto, é erro para função que exige `false`.
 */
export function divergenciasDeVerifyJwt(toml, esperado) {
  const divergencias = [];
  for (const [slug, verificar] of Object.entries(esperado)) {
    const declarado = parseFunctionConfig(toml, slug);
    const efetivo = declarado ? declarado.verifyJwt : true;
    if (efetivo !== verificar) {
      divergencias.push({ slug, esperado: verificar, efetivo, declarado: Boolean(declarado) });
    }
  }
  return divergencias;
}

/** Função que exige `verify_jwt = false` mas não está declarada no config. */
export function semDeclaracao(toml, esperado) {
  return Object.entries(esperado)
    .filter(([slug]) => parseFunctionConfig(toml, slug) === undefined)
    .map(([slug]) => slug);
}

/**
 * Relatório do pré-voo do deploy. `ok` só quando todos os contratos passam;
 * `problemas` é texto pronto para o log do job.
 */
export function preVooDoDeploy({ funcoes, raizDoRepo, toml, verifyJwtEsperado = {} }) {
  const problemas = [];
  const ausentes = funcoesAusentes(funcoes, raizDoRepo);
  if (ausentes.length) {
    problemas.push("funções da allowlist sem pasta no repositório: " + ausentes.join(", "));
  }
  const semConfig = semDeclaracao(toml, verifyJwtEsperado);
  if (semConfig.length) {
    problemas.push("funções sem bloco em supabase/config.toml: " + semConfig.join(", "));
  }
  const divergentes = divergenciasDeVerifyJwt(toml, verifyJwtEsperado);
  for (const item of divergentes) {
    problemas.push(
      item.slug + ": verify_jwt esperado " + item.esperado + ", config " +
        (item.declarado ? "declara " + item.efetivo : "não declara (padrão " + item.efetivo + ")"),
    );
  }
  return { ok: problemas.length === 0, total: funcoes.length, problemas };
}

/**
 * Sondas de saúde pós-deploy. Deve responder 200 e o status esperado; a
 * função é publicada com `verify_jwt = false` porque quem chama é monitor
 * externo, então a sonda não carrega credencial.
 */
export function avaliarSondas(resultados) {
  const falhas = [];
  for (const { nome, status, corpo } of resultados) {
    if (status !== 200) {
      falhas.push(nome + ": HTTP " + status);
      continue;
    }
    if (corpo && typeof corpo === "object" && "status" in corpo && corpo.status !== "ok") {
      falhas.push(nome + ": status " + String(corpo.status));
    }
  }
  return { ok: falhas.length === 0, falhas };
}
