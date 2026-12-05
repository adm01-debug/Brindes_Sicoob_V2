// Sonda pós-deploy (QA-40): prova que o endpoint publicado responde.
//
// `supabase functions deploy` terminando com código 0 diz que o código subiu,
// não que a rota responde. Esta sonda chama as funções públicas do contrato de
// liveness (sem JWT, sem credencial) e falha quando o HTTP não é 200 ou o corpo
// não confirma o estado esperado.
import { avaliarSondas } from "./contrato-publicacao.mjs";

const ALVO = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;

/** Cada sonda só é executada se a URL base estiver disponível. */
export async function sondar(base = ALVO, prazoMs = 20000) {
  if (!base) return { ok: false, pulado: true, falhas: ["URL do Supabase ausente"] };
  const resultados = [];
  // Só `health-check`: `system-healthcheck` exige JWT e não é sonda pública.
  for (const nome of ["health-check"]) {
    const controlador = new AbortController();
    const timer = setTimeout(() => controlador.abort(), prazoMs);
    try {
      const resposta = await fetch(base.replace(/\/+$/, "") + "/functions/v1/" + nome, {
        headers: { accept: "application/json" },
        signal: controlador.signal,
      });
      const texto = await resposta.text();
      let corpo = null;
      try {
        corpo = JSON.parse(texto);
      } catch {
        corpo = texto;
      }
      resultados.push({ nome, status: resposta.status, corpo });
    } catch (erro) {
      resultados.push({ nome, status: 0, corpo: String(erro) });
    } finally {
      clearTimeout(timer);
    }
  }
  const avaliacao = avaliarSondas(resultados);
  return { ...avaliacao, pulado: false, resultados };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const saida = await sondar();
  console.log(JSON.stringify(saida, null, 2));
  if (!saida.ok && !saida.pulado) process.exitCode = 1;
  // Sem URL configurada não há o que provar: o job trata como erro.
  if (saida.pulado) process.exitCode = 2;
}
