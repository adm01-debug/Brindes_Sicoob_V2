/**
 * ADM-35: o cálculo do pico sazonal no job precisa ser o MESMO da tela
 * (`pickTop` + `findNextPeak` em useClientSeasonality). Se divergir, o cron
 * avisa de um pico que a tela do vendedor não mostra — e o aviso perde sentido.
 */
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { categoriaDoAviso, proximoPico, tituloDoAviso } from "./index.ts";

const agora = new Date(2026, 11, 4); // 04/12/2026

function linhas(pares: Array<[number, number]>) {
  return pares.map(([month, quotes_count]) => ({ year: 2026, month, quotes_count }));
}

Deno.test("amostra curta não vira pico", () => {
  assertEquals(proximoPico(linhas([[1, 10], [2, 8]]), agora), null);
});

Deno.test("pico do mês corrente tem distância zero", () => {
  const resultado = proximoPico(linhas([[12, 30], [1, 5], [3, 4]]), agora);
  assertEquals(resultado, { month: 12, days: 0 });
});

Deno.test("escolhe o pico mais próximo no futuro entre os três maiores", () => {
  // maiores: 12 (30), 1 (20), 3 (10). Dezembro é hoje -> 0 dias.
  const resultado = proximoPico(linhas([[12, 30], [1, 20], [3, 10], [6, 1]]), agora);
  assertEquals(resultado, { month: 12, days: 0 });

  // sem o mês corrente: próximo entre os três maiores é janeiro
  const semDezembro = proximoPico(linhas([[1, 20], [3, 10], [8, 5], [6, 1]]), agora);
  assertEquals(semDezembro, { month: 1, days: 28 });
});

Deno.test("mês com contagem zero não entra na amostra", () => {
  assertEquals(proximoPico(linhas([[1, 5], [2, 0], [3, 0]]), agora), null);
});

Deno.test("chave de deduplicação muda com o mês de pico", () => {
  assertEquals(categoriaDoAviso(4), "bi_seasonal_peak:4");
  assertEquals(categoriaDoAviso(4) === categoriaDoAviso(5), false);
});

Deno.test("título usa singular para um dia", () => {
  assertEquals(tituloDoAviso("ACME", 1), "📅 ACME entra em pico em 1 dia");
  assertEquals(tituloDoAviso("ACME", 3), "📅 ACME entra em pico em 3 dias");
});