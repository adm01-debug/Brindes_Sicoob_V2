import { describe, expect, it } from "vitest";
import {
  hostEhPlaceholderDeTemplate,
  sanitizeResolvedCredential,
} from "../../supabase/functions/_shared/credential-placeholder.ts";

/**
 * Medido em 02/12/2026 em `public.integration_credentials` do projeto oficial:
 * `EXTERNAL_CRM_URL` valia `https://sua-url-crm.supabase.co` desde 02/09/2026 —
 * o placeholder do template de setup — e **passava** pelo guarda de placeholder.
 * Duas razões somadas: o guarda exige a palavra no início do valor
 * (`^(?:…|SUA[_ -].*)$`) e aqui ela está dentro do host; e a palavra listada era
 * `YOUR`, em inglês, num repositório pt-BR.
 *
 * O dano não foi a URL errada: foi o erro mentir sobre a causa.
 * `EXTERNAL_CRM_SERVICE_ROLE_KEY` continha `...`, era anulada, e
 * `connection-test-runner.ts:349` reclamava `URL/key ausente`. Quem leu a
 * mensagem foi procurar a chave; a URL de template seguiu três meses tratada
 * como boa, emitindo alerta a cada 15 minutos.
 */

describe("palavra de template em pt-BR não passa por credencial", () => {
  it.each([
    ["sua-chave-aqui"],
    ["SUA_CHAVE"],
    ["seu-token"],
    ["SEU TOKEN AQUI"],
    ["minha-chave"],
    ["meu_token"],
  ])("anula %s", (valor) => {
    expect(sanitizeResolvedCredential("QUALQUER_SEGREDO", valor)).toBeNull();
  });

  it("continua anulando os de inglês que já cobria", () => {
    for (const valor of ["YOUR_KEY_HERE", "CHANGEME", "TODO", "PREENCHER", "REPLACE_ME"]) {
      expect(sanitizeResolvedCredential("QUALQUER_SEGREDO", valor), valor).toBeNull();
    }
  });

  it("não confunde valor real que apenas começa com essas letras", () => {
    // O guarda exige separador (`_`, `-` ou espaço) depois da palavra, então
    // palavra maior que contenha o prefixo não é placeholder.
    expect(sanitizeResolvedCredential("QUALQUER_SEGREDO", "suaveolens-token-9x")).toBe(
      "suaveolens-token-9x",
    );
    expect(sanitizeResolvedCredential("QUALQUER_SEGREDO", "meuselab")).toBe("meuselab");
  });
});

describe("host de template dentro de *.supabase.co", () => {
  it("recusa o placeholder que passou três meses em produção", () => {
    expect(hostEhPlaceholderDeTemplate("sua-url-crm.supabase.co")).toBe(true);
    expect(sanitizeResolvedCredential("EXTERNAL_CRM_URL", "https://sua-url-crm.supabase.co"))
      .toBeNull();
  });

  it.each([
    ["seu-projeto.supabase.co"],
    ["meu_projeto.supabase.co"],
    ["minha-base.supabase.co"],
    ["your-project.supabase.co"],
    ["my-db.supabase.co"],
    ["sua.supabase.co"],
  ])("recusa %s", (host) => {
    expect(hostEhPlaceholderDeTemplate(host)).toBe(true);
  });

  it("aceita os refs que existem de verdade", () => {
    // Medidos em 02/12/2026 nas duas credenciais `%_URL` da tabela, mais o
    // projeto oficial de `supabase/config.toml`.
    for (const ref of [
      "pgxfvjmuubtbowutlide",
      "doufsxqlfjyuvxuezpln",
      "cfmzkthhgliqelozlmwu",
    ]) {
      expect(hostEhPlaceholderDeTemplate(`${ref}.supabase.co`), ref).toBe(false);
    }
    const real = "https://pgxfvjmuubtbowutlide.supabase.co";
    expect(sanitizeResolvedCredential("EXTERNAL_CRM_URL", real)).toBe(real);
  });

  it("aceita host sintético sem palavra de template — é o que os fixtures usam", () => {
    // Travado de propósito: a primeira versão desta regra exigia que o ref
    // tivesse 20 letras minúsculas e derrubou 7 testes de
    // `supabase/functions/_shared/credentials.test.ts`, que usa estes hosts.
    // A forma do ref é invariante não documentada do Supabase; o defeito era a
    // palavra de template.
    for (const host of [
      "promobrind-real.supabase.co",
      "legacy-env-alias.supabase.co",
      "from-db.supabase.co",
    ]) {
      expect(hostEhPlaceholderDeTemplate(host), host).toBe(false);
    }
  });

  it("não opina fora de supabase.co — pode ser host interno de verdade", () => {
    // `meu-crm.empresa.com.br` é nome plausível de host interno em pt-BR: a
    // checagem de palavra só vale onde o rótulo é o ref do projeto.
    expect(hostEhPlaceholderDeTemplate("meu-crm.empresa.com.br")).toBe(false);
    expect(hostEhPlaceholderDeTemplate("sua-base.exemplo.com")).toBe(false);
    expect(sanitizeResolvedCredential("EXTERNAL_CRM_URL", "https://meu-crm.empresa.com.br"))
      .toBe("https://meu-crm.empresa.com.br");
  });
});

describe("o que o sanitizador já fazia certo e precisa continuar fazendo", () => {
  it("anula valor com ... (era o caso das chaves do CRM, length 10)", () => {
    expect(sanitizeResolvedCredential("EXTERNAL_CRM_SERVICE_ROLE_KEY", "sua-chav...")).toBeNull();
  });

  it("exige formato de chave externa do Supabase", () => {
    expect(
      sanitizeResolvedCredential("EXTERNAL_CRM_ANON_KEY", "sb_publishable_abcdefghijklmnopqrstuv"),
    ).toBe("sb_publishable_abcdefghijklmnopqrstuv");
    expect(sanitizeResolvedCredential("EXTERNAL_CRM_ANON_KEY", "chave-qualquer-de-tamanho-ok"))
      .toBeNull();
  });

  it("URL sem https ou curta demais continua anulada", () => {
    expect(sanitizeResolvedCredential("EXTERNAL_CRM_URL", "http://pgxfvjmuubtbowutlide.supabase.co"))
      .toBeNull();
    expect(sanitizeResolvedCredential("EXTERNAL_CRM_URL", "https://")).toBeNull();
  });
});
