/**
 * O payload da edge `magic-up-public-share` chega como JSON solto: a página
 * pública não pode quebrar nem inventar contagem quando o formato muda.
 */
import { describe, expect, it } from "vitest";
import {
  normalizeComments,
  normalizePublicShareView,
  normalizeReactionCounts,
} from "@/services/magic-up/magicUpPublicShareService";

describe("magicUpPublicShareService", () => {
  it("descarta reações desconhecidas e valores inválidos", () => {
    expect(normalizeReactionCounts({ "👍": 3, "🔥": "2", "💀": 9, "❤️": -1, "💡": "x" })).toEqual({
      "👍": 3,
      "🔥": 2,
    });
  });

  it("ignora comentários sem id ou texto", () => {
    expect(
      normalizeComments([
        { id: "c-1", author_name: "  Cooperativa  ", comment: "Logo maior", created_at: "2026-12-01T10:00:00Z" },
        { comment: "sem id" },
        { id: "c-2" },
        null,
      ]),
    ).toEqual([
      {
        id: "c-1",
        author_name: "Cooperativa",
        comment: "Logo maior",
        created_at: "2026-12-01T10:00:00Z",
      },
    ]);
  });

  it("converte o share em view e assume nome padrão quando falta", () => {
    const view = normalizePublicShareView({
      share: { allow_download: true, allow_comments: false, expires_at: null },
      generation: { image_url: "https://cdn/x.jpg", product_name: "", aspect_ratio: "1:1" },
      reactions: { "👍": 1 },
      comments: [],
    });
    expect(view).toMatchObject({
      allowDownload: true,
      allowComments: false,
      imageUrl: "https://cdn/x.jpg",
      productName: "Imagem Magic Up",
      aspectRatio: "1:1",
      reactions: { "👍": 1 },
    });
  });

  it("recusa payload sem imagem", () => {
    expect(normalizePublicShareView({ share: { allow_download: true } })).toBeNull();
    expect(normalizePublicShareView(null)).toBeNull();
  });
});
