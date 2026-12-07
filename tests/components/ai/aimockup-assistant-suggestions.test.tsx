import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ reply: vi.fn() }));

vi.mock("@/components/ai/AIChat", () => ({
  AIChat: (props: { onAssistantReply?: (content: string) => void }) => {
    mocks.reply(props.onAssistantReply);
    return <div data-testid="chat-real" />;
  },
}));

import {
  AIMockupAssistant,
  findMentionedTechniques,
} from "@/components/ai/AIMockupAssistant";

const TECNICAS = [
  { id: "t-laser", name: "Laser" },
  { id: "t-hot", name: "Hot Stamping" },
  { id: "t-uv", name: "UV Digital" },
  { id: "t-bordado", name: "Bordado" },
];

describe("findMentionedTechniques", () => {
  it("acha a tecnica citada ignorando acento e caixa", () => {
    const achadas = findMentionedTechniques("Recomendo BORDADO no lado A.", TECNICAS);
    expect(achadas.map((t) => t.id)).toEqual(["t-bordado"]);
  });

  it("ignora nome curto e limita a tres sugestoes", () => {
    const achadas = findMentionedTechniques("laser, hot stamping, uv digital, bordado", [
      { id: "x", name: "Cor" },
      ...TECNICAS,
    ]);
    expect(achadas).toHaveLength(3);
    expect(achadas.some((t) => t.id === "x")).toBe(false);
  });

  it("resposta sem tecnica nao sugere nada", () => {
    expect(findMentionedTechniques("Posicione o logo no centro.", TECNICAS)).toEqual([]);
    expect(findMentionedTechniques("", TECNICAS)).toEqual([]);
  });
});

describe("aplicar sugestao do assistente no mockup", () => {
  it("mostra a tecnica sugerida e aplica ao clicar", () => {
    const onApplyTechnique = vi.fn();
    render(
      <AIMockupAssistant
        productName="Caneca Sicoob"
        techniques={TECNICAS}
        onApplyTechnique={onApplyTechnique}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /assistente de layouts/i }));

    const responder = mocks.reply.mock.calls.at(-1)?.[0];
    act(() => responder?.("Sugiro Hot Stamping pela cobertura."));

    fireEvent.click(screen.getByRole("button", { name: /Hot Stamping/ }));
    expect(onApplyTechnique).toHaveBeenCalledWith("t-hot");
    // Aplicada, a sugestao sai da lista para nao ser repetida.
    expect(screen.queryByRole("button", { name: /Hot Stamping/ })).toBeNull();
  });

  it("sem handler de aplicacao nao exibe chips", () => {
    render(<AIMockupAssistant productName="Caneca" techniques={TECNICAS} />);
    fireEvent.click(screen.getByRole("button", { name: /assistente de layouts/i }));
    const responder = mocks.reply.mock.calls.at(-1)?.[0];
    act(() => responder?.("Sugiro Laser."));

    expect(screen.queryByText(/Aplicar no mockup/)).toBeNull();
  });
});
