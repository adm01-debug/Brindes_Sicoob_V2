import { assertEquals } from "jsr:@std/assert@1";
import {
  TAMANHO_MAXIMO_LEITURA,
  branchAceitaEscrita,
  codificarConteudo,
  decodificarConteudo,
  leituraPermitida,
  resumirEntradas,
  validarCaminho,
  validarRepositorio,
} from "./codigo.ts";

Deno.test("caminho normal e aceito e normalizado", () => {
  assertEquals(validarCaminho("src/lib/x.ts"), { ok: true, caminho: "src/lib/x.ts" });
  assertEquals(validarCaminho("/src//lib/x.ts"), { ok: false, motivo: "Use caminho relativo à raiz do repositório." });
  const duplo = validarCaminho("src//lib/x.ts");
  assertEquals(duplo, { ok: true, caminho: "src/lib/x.ts" });
});

Deno.test("travessia de diretorio e recusada", () => {
  assertEquals(validarCaminho("../../.env").ok, false);
  assertEquals(validarCaminho("src/../../etc/passwd").ok, false);
  assertEquals(validarCaminho("src/./x.ts").ok, false);
  assertEquals(validarCaminho(".env").ok, true, ".env na raiz nao e travessia, e so um nome");
});

Deno.test("barra invertida e caminho vazio sao recusados", () => {
  assertEquals(validarCaminho("src\\lib\\x.ts").ok, false);
  assertEquals(validarCaminho("").ok, false);
  assertEquals(validarCaminho("   ").ok, false);
});

Deno.test("main e master nao recebem escrita, em qualquer forma", () => {
  assertEquals(branchAceitaEscrita("main", "dev").ok, false);
  assertEquals(branchAceitaEscrita("MAIN", "dev").ok, false);
  assertEquals(branchAceitaEscrita("refs/heads/main", "dev").ok, false);
  assertEquals(branchAceitaEscrita("master", "dev").ok, false);
  assertEquals(branchAceitaEscrita("mcp-edits/x", "dev"), { ok: true, branch: "mcp-edits/x" });
});

Deno.test("branch vazia cai na padrao", () => {
  assertEquals(branchAceitaEscrita("", "develop"), { ok: true, branch: "develop" });
  assertEquals(branchAceitaEscrita(undefined, "main").ok, false, "padrao protegido tambem recusa");
});

Deno.test("repositorio exige formato owner/repo", () => {
  assertEquals(validarRepositorio("adm01-debug/Brindes_Sicoob_V2").ok, true);
  assertEquals(validarRepositorio("sem-barra").ok, false);
  assertEquals(validarRepositorio("a/b/c").ok, false);
  assertEquals(validarRepositorio("").ok, false);
});

Deno.test("leitura respeita o teto de tamanho", () => {
  assertEquals(leituraPermitida(1000), true);
  assertEquals(leituraPermitida(TAMANHO_MAXIMO_LEITURA), true);
  assertEquals(leituraPermitida(TAMANHO_MAXIMO_LEITURA + 1), false);
  assertEquals(leituraPermitida("abc"), false);
});

Deno.test("base64 ida e volta preserva acentos", () => {
  const texto = "não é assim — ação";
  assertEquals(decodificarConteudo(codificarConteudo(texto)), texto);
  assertEquals(decodificarConteudo(""), "");
});

Deno.test("entradas de diretorio listam pastas antes de arquivos", () => {
  const r = resumirEntradas([
    { name: "b.ts", path: "b.ts", type: "file", size: 10, sha: "s1" },
    { name: "src", path: "src", type: "dir", size: 0, sha: "s2" },
    { name: "a.ts", path: "a.ts", type: "file", size: 5, sha: "s3" },
  ]);
  assertEquals(r.map((e) => e.caminho), ["src", "a.ts", "b.ts"]);
});
