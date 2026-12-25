import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { LIMITE_SMS, enviarSmsNotificacoes, montarTextoSms, normalizarTelefone } from "./notification-sms.ts";

Deno.test("normalizarTelefone aceita E.164 e descarta sem DDI", () => {
  assertEquals(normalizarTelefone("+55 (11) 99999-8888"), "+5511999998888");
  assertEquals(normalizarTelefone("11999998888"), null);
  assertEquals(normalizarTelefone(""), null);
  assertEquals(normalizarTelefone(null), null);
});

Deno.test("montarTextoSms corta no limite e conta as restantes", () => {
  const texto = montarTextoSms([
    { id: "1", title: "Pedido aprovado", message: "x".repeat(400) },
    { id: "2", title: "Outro", message: "y" },
  ]);
  assertEquals(texto.length <= LIMITE_SMS, true);
  assertEquals(texto.includes("+1 no portal"), true);
});

Deno.test("montarTextoSms vazio sem notificacao", () => {
  assertEquals(montarTextoSms([]), "");
});

Deno.test("enviarSmsNotificacoes nao chama a Twilio sem configuracao", async () => {
  let chamou = false;
  const resultado = await enviarSmsNotificacoes(
    { accountSid: undefined, authToken: undefined, from: undefined },
    { telefone: "+5511999998888" },
    [{ id: "1", title: "t", message: "m" }],
    "k",
    (() => { chamou = true; return Promise.resolve(new Response("{}")); }) as unknown as typeof fetch,
  );
  assertEquals(resultado.status, "skipped");
  assertEquals(chamou, false);
});

Deno.test("enviarSmsNotificacoes pula usuario sem telefone valido", async () => {
  const resultado = await enviarSmsNotificacoes(
    { accountSid: "AC1", authToken: "tok", from: "+15550000000" },
    { telefone: "11999998888" },
    [{ id: "1", title: "t", message: "m" }],
    "k",
  );
  assertEquals(resultado.status, "skipped");
});

Deno.test("enviarSmsNotificacoes usa MessagingServiceSid quando FROM comeca com MG", async () => {
  let corpo = "";
  let url = "";
  const resultado = await enviarSmsNotificacoes(
    { accountSid: "AC1", authToken: "tok", from: "MGABC", baseUrl: "https://exemplo.test" },
    { telefone: "+5511999998888" },
    [{ id: "1", title: "Pedido aprovado", message: "Seu pedido foi aprovado." }],
    "sms:chave-1",
    ((entrada: string, init: RequestInit) => {
      url = entrada;
      corpo = String(init.body);
      return Promise.resolve(new Response(JSON.stringify({ sid: "SM1", status: "queued" })));
    }) as unknown as typeof fetch,
  );
  assertEquals(resultado.status, "success");
  assertEquals(url, "https://exemplo.test/2010-04-01/Accounts/AC1/Messages.json");
  assertEquals(corpo.includes("MessagingServiceSid=MGABC"), true);
  assertEquals(corpo.includes("From="), false);
});

Deno.test("enviarSmsNotificacoes trata erro da Twilio como error", async () => {
  const resultado = await enviarSmsNotificacoes(
    { accountSid: "AC1", authToken: "tok", from: "+15550000000" },
    { telefone: "+5511999998888" },
    [{ id: "1", title: "t", message: "m" }],
    "k",
    (() => Promise.resolve(new Response("nope", { status: 401 }))) as unknown as typeof fetch,
  );
  assertEquals(resultado.status, "error");
  assertEquals(resultado.motivo, "twilio 401");
});
