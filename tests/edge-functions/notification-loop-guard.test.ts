import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  CHAVE_ECO_DO_PUSH,
  JANELA_LINHA_RECENTE_SEGUNDOS,
  MENSAGEM_MAX,
  TITULO_MAX,
  encontrarLinhaJaGravada,
  inicioDaJanela,
  metadataComEcoDoPush,
} from "../../supabase/functions/_shared/notification-loop-guard.ts";

/**
 * Laço medido em produção em 02/12/2026:
 *   INSERT em workspace_notifications → trg_workspace_notification_push
 *   → enqueue_notification_push() → send-notification → INSERT → trigger → ...
 *
 * 8 a 12 linhas/dia de 24/11 a 30/11; 52.061 em 01/12; 88 por minuto em 02/12.
 */

const payload = {
  user_id: "03bba899-9416-4c9d-8272-bec199a382bc",
  title: "Conexão supabase com erro",
  message: "CRM Promobrind — falhando há ≥30min.",
  type: "error",
  category: "integrations",
};

describe("encontrarLinhaJaGravada: reconhece a linha que o trigger acabou de criar", () => {
  it("acha a linha idêntica e devolve o id", () => {
    const id = encontrarLinhaJaGravada(payload, [{ id: "linha-1", ...payload }]);
    expect(id).toBe("linha-1");
  });

  it("devolve null quando não há candidata — a edge então grava, como antes", () => {
    expect(encontrarLinhaJaGravada(payload, [])).toBeNull();
  });

  it("não confunde notificação de outro assunto", () => {
    const outra = { id: "linha-2", ...payload, title: "Pedido novo" };
    expect(encontrarLinhaJaGravada(payload, [outra])).toBeNull();
  });

  it("não casa quando o tipo difere", () => {
    const outra = { id: "linha-3", ...payload, type: "info" };
    expect(encontrarLinhaJaGravada(payload, [outra])).toBeNull();
  });

  it("casa quando a linha não traz tipo nem categoria", () => {
    const parcial = { id: "linha-4", title: payload.title, message: payload.message };
    expect(encontrarLinhaJaGravada(payload, [parcial])).toBe("linha-4");
  });

  it("escolhe a primeira candidata da lista, que a edge ordena por mais recente", () => {
    const antiga = { id: "antiga", ...payload };
    const recente = { id: "recente", ...payload };
    expect(encontrarLinhaJaGravada(payload, [recente, antiga])).toBe("recente");
  });
});

describe("truncamento: o caso que faria o laço sobreviver só para as notificações longas", () => {
  // `enqueue_notification_push()` manda `left(_title, 500)` e
  // `left(_message, 5000)`. A linha no banco guarda o texto inteiro, então
  // igualdade simples falharia e o ciclo continuaria exatamente aqui.
  const tituloLongo = "T".repeat(TITULO_MAX + 120);
  const mensagemLonga = "M".repeat(MENSAGEM_MAX + 400);

  const doTrigger = {
    ...payload,
    title: tituloLongo.slice(0, TITULO_MAX),
    message: mensagemLonga.slice(0, MENSAGEM_MAX),
  };
  const noBanco = { id: "linha-longa", ...payload, title: tituloLongo, message: mensagemLonga };

  it("casa o payload truncado com a linha inteira do banco", () => {
    expect(encontrarLinhaJaGravada(doTrigger, [noBanco])).toBe("linha-longa");
  });

  it("igualdade simples NÃO casaria — é por isso que a comparação é por prefixo", () => {
    expect(noBanco.title === doTrigger.title).toBe(false);
    expect(noBanco.message === doTrigger.message).toBe(false);
  });
});

describe("inicioDaJanela", () => {
  it("recua exatamente a janela configurada", () => {
    const agora = new Date("2026-12-02T04:20:00.000Z");
    expect(inicioDaJanela(agora)).toBe(
      new Date(agora.getTime() - JANELA_LINHA_RECENTE_SEGUNDOS * 1000).toISOString(),
    );
  });

  it("a janela cobre com folga o timeout de 5s do net.http_post do trigger", () => {
    expect(JANELA_LINHA_RECENTE_SEGUNDOS).toBeGreaterThanOrEqual(60);
  });
});

describe("a edge consulta antes de gravar", () => {
  const fonte = readFileSync("supabase/functions/send-notification/index.ts", "utf8");

  it("procura a linha existente antes do insert", () => {
    const posBusca = fonte.indexOf("encontrarLinhaJaGravada(payload");
    const posInsert = fonte.indexOf(".insert({", posBusca);
    expect(posBusca).toBeGreaterThan(-1);
    expect(posInsert).toBeGreaterThan(posBusca);
  });

  it("só grava quando não achou nada", () => {
    expect(fonte).toMatch(/if \(idExistente\) \{[\s\S]{0,160}reaproveitada = true;[\s\S]{0,40}\} else \{/);
  });

  it("devolve na resposta se reaproveitou, para dar como conferir em produção", () => {
    expect(fonte).toContain("linha_reaproveitada: reaproveitada");
  });
});

describe("marca de eco: a garantia que não depende de tempo", () => {
  // A busca por linha recente usa janela de 120 s, e `enqueue_notification_push()`
  // entrega por `net.http_post`, que é assíncrono. Se a fila do `pg_net` atrasar
  // mais que a janela, a edge não acha a linha do trigger e grava outra — o laço
  // reinicia. A marca `push_echo` faz o trigger ignorar o que a edge gravou, então
  // o ciclo deixa de existir por construção.
  it("acrescenta a marca preservando o metadata do emissor", () => {
    const original = { incident_key: "connection_down:abc", source: "connections-health-check" };
    const marcado = metadataComEcoDoPush(original);
    expect(marcado[CHAVE_ECO_DO_PUSH]).toBe(true);
    expect(marcado.incident_key).toBe("connection_down:abc");
    expect(marcado.source).toBe("connections-health-check");
  });

  it("não muta o metadata recebido", () => {
    const original: Record<string, unknown> = { a: 1 };
    metadataComEcoDoPush(original);
    expect(CHAVE_ECO_DO_PUSH in original).toBe(false);
  });

  it("aceita metadata ausente, nulo ou de tipo errado sem quebrar", () => {
    for (const entrada of [undefined, null, "texto", 42, ["a"], true]) {
      expect(metadataComEcoDoPush(entrada)).toEqual({ [CHAVE_ECO_DO_PUSH]: true });
    }
  });

  it("a edge grava a marca no insert", () => {
    const fonte = readFileSync("supabase/functions/send-notification/index.ts", "utf8");
    expect(fonte).toContain("metadata: metadataComEcoDoPush(payload.metadata)");
  });

  it("o trigger em migration sai antes de enfileirar quando a marca está presente", () => {
    const sql = readFileSync(
      "supabase/migrations/20261202130000_quebra_laco_notificacao_na_raiz.sql",
      "utf8",
    );
    const posGuarda = sql.indexOf(`NEW.metadata ? '${CHAVE_ECO_DO_PUSH}'`);
    const posEnfileira = sql.indexOf("perform public.enqueue_notification_push", posGuarda);
    expect(posGuarda).toBeGreaterThan(-1);
    expect(posEnfileira).toBeGreaterThan(posGuarda);
    // o push de negócio não pode ter sido removido junto
    expect(sql).toContain("enqueue_notification_push");
    expect(sql).toContain("SET search_path TO 'pg_catalog', 'public'");
  });
});
