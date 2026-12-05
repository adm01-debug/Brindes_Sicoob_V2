// Pré-voo do deploy (QA-40): roda antes de publicar qualquer função.
//
// Falha o job quando a allowlist cita função que não existe no repositório, ou
// quando `verify_jwt` do config diverge do que o handler exige. As duas falhas
// já aconteceram silenciosamente: a CLI para no meio do loop, ou o webhook
// externo passa a receber 401 porque herdou o padrão `true`.
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { preVooDoDeploy } from "./contrato-publicacao.mjs";
import { requiredFunctions } from "../ci/verify-supabase-functions-published.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

// Contrato de autenticação do gateway, lido do próprio `config.toml`: toda
// função declarada com `verify_jwt = false` depende dessa declaração para
// continuar aceitando chamador sem JWT. É a fonte de verdade (o deploy da CLI a
// consome), então o pré-voo cobra que a lista daqui e a do config sejam a
// mesma — divergência é 401 silencioso em produção.
export function funcoesSemVerificarJwt(toml) {
  const nomes = [];
  let atual = null;
  for (const linha of toml.split("\n")) {
    const bloco = /^\[functions\.([a-z0-9-]+)\]\s*$/.exec(linha);
    if (bloco) {
      atual = bloco[1];
      continue;
    }
    if (/^\[/.test(linha)) {
      atual = null;
      continue;
    }
    if (atual && /^verify_jwt\s*=\s*false\s*$/.test(linha)) nomes.push(atual);
  }
  return nomes;
}

export function medirPreVoo(raiz = RAIZ) {
  const arquivos = readdirSync(join(raiz, "supabase/functions"), { withFileTypes: true })
    .filter((entrada) => entrada.isDirectory() && !entrada.name.startsWith("_"))
    .flatMap((entrada) => {
      try {
        return readdirSync(join(raiz, "supabase/functions", entrada.name))
          .map((arquivo) => entrada.name + "/" + arquivo);
      } catch {
        return [];
      }
    });
  const toml = readFileSync(join(raiz, "supabase/config.toml"), "utf8");
  const semJwt = funcoesSemVerificarJwt(toml);
  return preVooDoDeploy({
    funcoes: requiredFunctions,
    raizDoRepo: { arquivos },
    toml,
    verifyJwtEsperado: Object.fromEntries(semJwt.map((slug) => [slug, false])),
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const relatorio = medirPreVoo();
  console.log(JSON.stringify(relatorio, null, 2));
  if (!relatorio.ok) process.exitCode = 1;
}
