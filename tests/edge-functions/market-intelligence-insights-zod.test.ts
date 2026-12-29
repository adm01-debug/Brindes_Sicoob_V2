import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const fonte = readFileSync("supabase/functions/market-intelligence-insights/index.ts", "utf8");

describe("market-intelligence-insights — validacao Zod da entrada (DOC-25)", () => {
  it("valida o corpo com parseBodyWithSchema e devolve o 400 pronto", () => {
    expect(fonte).toContain('from "../_shared/zod-validate.ts"');
    expect(fonte).toContain("parseBodyWithSchema(req, RequestBodySchema, corsHeaders)");
    expect(fonte).toContain('if ("error" in parsedBody) return parsedBody.error');
  });

  it("nao le o corpo com JSON.parse cru nem forca o tipo com as RequestBody", () => {
    expect(fonte).not.toContain("await req.json()");
    expect(fonte).not.toContain("as RequestBody");
  });

  it("cobre os campos aceitos pelo corpo com tipos e limites", () => {
    for (const campo of ["days", "categoryId", "supplierId", "productId", "categoryName", "supplierName", "productName", "forceRefresh"]) {
      expect(fonte, campo).toContain(`${campo}: z.`);
    }
    expect(fonte).toContain("days: z.number().int().min(1).max(3650).optional()");
    expect(fonte).toContain("forceRefresh: z.boolean().optional()");
  });
});
