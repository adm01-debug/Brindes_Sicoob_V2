// Classifica a mudança de uma PR: toca código ou só documentação?
// Os workflows caros usam `codigo=false` para devolver o check obrigatório em segundos.
// Fail-open: qualquer dúvida publica `true` e a suíte completa roda como hoje.
import { appendFileSync } from "node:fs";

const LIMITE_ARQUIVOS_DA_API = 300;
const SO_DOCUMENTACAO = /^(docs\/|.*\.md$)/i;

function publicar(codigo, motivo) {
  const linha = `codigo=${codigo}\n`;
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, linha);
  console.log(`escopo: codigo=${codigo} — ${motivo}`);
}

async function classificar() {
  const evento = process.env.EVENTO ?? "";
  if (evento !== "pull_request") {
    publicar("true", `${evento || "evento"} sempre executa a suíte completa`);
    return;
  }

  const repo = process.env.GITHUB_REPOSITORY;
  const base = process.env.BASE;
  const head = process.env.HEAD;
  const token = process.env.GH_TOKEN;
  if (!repo || !base || !head || !token) {
    publicar("true", "contexto da PR incompleto; mantém a suíte completa");
    return;
  }

  let dados;
  try {
    const resposta = await fetch(`https://api.github.com/repos/${repo}/compare/${base}...${head}`, {
      headers: {
        accept: "application/vnd.github+json",
        authorization: `Bearer ${token}`,
        "x-github-api-version": "2022-11-28",
      },
    });
    if (!resposta.ok) {
      publicar("true", `compare respondeu ${resposta.status}; mantém a suíte completa`);
      return;
    }
    dados = await resposta.json();
  } catch (erro) {
    const motivo = erro instanceof Error ? erro.message : String(erro);
    publicar("true", `compare falhou (${motivo}); mantém a suíte completa`);
    return;
  }

  const arquivos = dados.files ?? [];
  if (arquivos.length === 0) {
    publicar("true", "comparação sem arquivos; mantém a suíte completa");
    return;
  }
  if (arquivos.length >= LIMITE_ARQUIVOS_DA_API) {
    publicar("true", `comparação truncada em ${LIMITE_ARQUIVOS_DA_API} arquivos; mantém a suíte completa`);
    return;
  }

  const codigo = arquivos.map((arquivo) => arquivo.filename).filter((nome) => !SO_DOCUMENTACAO.test(nome));
  if (codigo.length === 0) {
    publicar("false", `PR só de documentação (${arquivos.length} arquivo(s))`);
    return;
  }
  publicar("true", `${codigo.length} arquivo(s) de código, ex.: ${codigo[0]}`);
}

await classificar();
