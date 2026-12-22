// src/lib/locale-config.ts
//
// DOC-58: configura o locale padrao do date-fns para pt-BR. Chamado no arranque
// (src/main.tsx) para que qualquer `format`/`formatDistance` sem `locale`
// explicito continue saindo em portugues, como o resto da interface.
import { setDefaultOptions } from "date-fns";
import { ptBR } from "date-fns/locale";

/** Deve rodar uma vez, antes do primeiro render. */
export function setupLocale(): void {
  setDefaultOptions({ locale: ptBR, weekStartsOn: 0 });
}
