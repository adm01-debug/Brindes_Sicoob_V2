// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useLinkArtToMockup } from "@/hooks/mockup/useLinkArtToMockup";

const banco = vi.hoisted(() => ({ update: vi.fn(), in: vi.fn(), is: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ update: banco.update }) } }));

describe("useLinkArtToMockup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    banco.update.mockReturnValue({ in: banco.in });
    banco.in.mockReturnValue({ is: banco.is });
    banco.is.mockResolvedValue({ error: null });
  });

  it("não grava nada enquanto o mockup não foi salvo", () => {
    renderHook(() => useLinkArtToMockup([{ id: "arte-1" }], null));
    expect(banco.update).not.toHaveBeenCalled();
  });

  it("ao salvar o mockup, vincula só as artes anexadas nesta tela e ainda soltas", () => {
    const artes = [{ id: "arte-1" }, { id: "arte-2" }];
    const { rerender } = renderHook(({ id }: { id: string | null }) => useLinkArtToMockup(artes, id), {
      initialProps: { id: null as string | null },
    });
    rerender({ id: "mockup-9" });
    expect(banco.update).toHaveBeenCalledExactlyOnceWith({ mockup_id: "mockup-9" });
    expect(banco.in).toHaveBeenCalledWith("id", ["arte-1", "arte-2"]);
    expect(banco.is).toHaveBeenCalledWith("mockup_id", null);
  });
});
