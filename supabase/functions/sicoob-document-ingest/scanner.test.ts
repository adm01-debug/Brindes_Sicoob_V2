import { assertEquals, assertRejects } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { requireCleanScannerVerdict, ScannerGateError } from "./scanner.ts";

// PLA-T075 / PLC-40 / EDG-28: o portão do scanner precisa falhar fechado em
// todos os caminhos ruins. O único caminho que deixa o arquivo passar é
// `clean: true` com `engine` preenchido. Estes testes fixam esse contrato
// antes de qualquer provedor ser contratado.

const EICAR = new TextEncoder().encode(
  "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*",
);

function fakeFetch(responder: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>) {
  const calls: { url: RequestInfo | URL; headers: Headers }[] = [];
  const fetcher = ((input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: input, headers: new Headers(init?.headers) });
    return responder(input, init);
  }) as typeof fetch;
  return { fetcher, calls };
}

const base = {
  bytes: EICAR,
  mime: "application/pdf",
  purpose: "invoice_pdf" as const,
  sha256: "b".repeat(64),
  url: "https://scanner.example/scan",
  token: "token-de-teste",
};

async function expectGate(promise: Promise<unknown>, status: 422 | 503, trecho: string) {
  const err = await assertRejects(() => promise, ScannerGateError);
  assertEquals((err as ScannerGateError).status, status);
  assertEquals((err as ScannerGateError).message.includes(trecho), true);
}

Deno.test("sem URL ou token o envio para em 503 (nunca passa sem escanear)", async () => {
  await expectGate(
    requireCleanScannerVerdict({ ...base, url: undefined }),
    503,
    "não configurado",
  );
  await expectGate(
    requireCleanScannerVerdict({ ...base, token: undefined }),
    503,
    "não configurado",
  );
});

Deno.test("falha de rede e timeout viram 503, não passes livres", async () => {
  await expectGate(
    requireCleanScannerVerdict({
      ...base,
      fetcher: fakeFetch(() => Promise.reject(new Error("timeout"))).fetcher,
    }),
    503,
    "indisponível",
  );
});

Deno.test("resposta não-2xx vira 503", async () => {
  const { fetcher } = fakeFetch(async () => new Response("erro", { status: 500 }));
  await expectGate(requireCleanScannerVerdict({ ...base, fetcher }), 503, "não concluiu");
});

Deno.test("parecer que não é JSON vira 503", async () => {
  const { fetcher } = fakeFetch(async () => new Response("<html>", { status: 200 }));
  await expectGate(requireCleanScannerVerdict({ ...base, fetcher }), 503, "parecer inválido");
});

Deno.test("EICAR detectado (clean=false) vira 422 e não registra o arquivo", async () => {
  const { fetcher } = fakeFetch(async () =>
    new Response(JSON.stringify({ clean: false, engine: "clamav", signatureVersion: "1" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })
  );
  await expectGate(requireCleanScannerVerdict({ ...base, fetcher }), 422, "reprovado");
});

Deno.test("clean=true sem engine continua sendo parecer inconclusivo (422)", async () => {
  const { fetcher } = fakeFetch(async () =>
    new Response(JSON.stringify({ clean: true }), { status: 200 })
  );
  // `clean=true` sem `engine` cai na mesma regra de "parecer inconclusivo".
  await expectGate(requireCleanScannerVerdict({ ...base, fetcher }), 422, "reprovado");
});

Deno.test("arquivo limpo devolve o parecer e envia hash, propósito e bearer", async () => {
  const { fetcher, calls } = fakeFetch(async () =>
    new Response(JSON.stringify({ clean: true, engine: "clamav", signatureVersion: "2026.12.05" }), {
      status: 200,
    })
  );
  const verdict = await requireCleanScannerVerdict({ ...base, fetcher });
  assertEquals(verdict, {
    clean: true,
    engine: "clamav",
    signatureVersion: "2026.12.05",
  });
  assertEquals(calls.length, 1);
  const headers = calls[0].headers;
  assertEquals(headers.get("Authorization"), "Bearer token-de-teste");
  assertEquals(headers.get("X-Document-SHA256"), base.sha256);
  assertEquals(headers.get("X-Document-Purpose"), "invoice_pdf");
  assertEquals(headers.get("Content-Type"), "application/pdf");
});
