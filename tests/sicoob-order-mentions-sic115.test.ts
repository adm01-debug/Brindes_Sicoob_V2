// SIC-115: as mencoes em comentario de pedido eram um texto fixo e ninguem era
// avisado. Estes testes travam a lista real de gestores e o aviso em banco.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const COMPONENTE = join(process.cwd(), "src", "components", "sicoob", "orders", "OrderCommentsTab.tsx");

describe("SIC-115 - mencoes reais em comentarios de pedido", () => {
  it("o componente lista gestores reais em vez de texto fixo", () => {
    const fonte = readFileSync(COMPONENTE, "utf8");
    expect(fonte).toMatch(/OrderService\.listMentionableManagers\(\)/);
    expect(fonte).toMatch(/MencaoMenu/);
    expect(fonte).not.toMatch(/\{nome:\s*"Admin Central"\s*\}/);
  });

  // SIC-113: o insert do navegador era recusado pela RLS; o aviso agora nasce no
  // trigger, na mesma transacao do comentario. A aba do portal Sicoob grava em
  // sicoob_order_comments. O comportamento e provado em
  // scripts/qa/simular-notificacoes-sic113.py.
  it("o aviso de mencao e do banco, nao do navegador", () => {
    const servico = readFileSync(join(process.cwd(), "src", "services", "OrderService.ts"), "utf8");
    expect(servico).not.toMatch(/workspace_notifications"\)\.insert/);
    const sql = readFileSync(join(process.cwd(), "supabase", "migrations",
      "20261226014500_sic113_notificacoes_desconto_comentarios_no_servidor.sql"), "utf8");
    expect(sql).toMatch(/CREATE TRIGGER trg_notify_order_comment_mentions\s+AFTER INSERT ON public\.order_comments/);
    expect(sql).toMatch(/CREATE TRIGGER trg_notify_sicoob_order_comment_mentions\s+AFTER INSERT ON public\.sicoob_order_comments/);
    expect(sql).toMatch(/CREATE TRIGGER trg_notify_quote_comment\s+AFTER INSERT ON public\.quote_comments/);
  });
});
