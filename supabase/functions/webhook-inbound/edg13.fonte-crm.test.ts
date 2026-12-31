import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { ehFonteDeCrm } from "./router.ts";



Deno.test("EDG-13: fontes de CRM sao reconhecidas com variacao de caixa e espaco", () => {
  assertEquals(ehFonteDeCrm("bitrix"), true);
  assertEquals(ehFonteDeCrm("  BITRIX24 "), true);
  assertEquals(ehFonteDeCrm("Crm"), true);
  assertEquals(ehFonteDeCrm("sicoob"), false);
  assertEquals(ehFonteDeCrm(null), false);
  assertEquals(ehFonteDeCrm(undefined), false);
});
