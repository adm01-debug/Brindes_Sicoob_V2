import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { describe, expect, it, vi } from "vitest";

const navigate = vi.hoisted(() => vi.fn());

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...actual, useNavigate: () => navigate };
});

import { ProductCategoryBadges } from "@/components/products/ProductCategoryBadges";

describe("badge Visualizar com Logo (FE-131)", () => {
  it("leva o produto para o gerador pela URL que o gerador le", () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <TooltipProvider>
        <ProductCategoryBadges
          productId="prod-123"
          productName="Caneca Sicoob"
          productSku="CAN-01"
          productPrice={19.9}
          category={{ name: "Canecas" } as never}
        />
        </TooltipProvider>
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByText("Visualizar com Logo"));
    expect(navigate).toHaveBeenCalledWith("/mockup-generator?product_id=prod-123");
  });
});
