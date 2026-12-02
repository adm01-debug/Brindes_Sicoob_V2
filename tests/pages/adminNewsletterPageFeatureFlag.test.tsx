import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";

const mockUseSystemFeature = vi.fn();

vi.mock("@/contexts/SystemFeaturesContext", () => ({
  useSystemFeature: (key: string) => mockUseSystemFeature(key),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({ order: () => Promise.resolve({ data: [], error: null }) }),
    }),
  },
}));

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ profile: { role: "admin", company_id: "c1" }, user: { id: "u1" } }),
}));

vi.mock("@/hooks/useSystemUsers", () => ({ useSystemUsers: () => ({ data: [] }) }));

import AdminNewsletterPage from "@/pages/admin/AdminNewsletterPage";

function renderizar() {
  return render(
    <HelmetProvider>
      <MemoryRouter>
        <AdminNewsletterPage />
      </MemoryRouter>
    </HelmetProvider>,
  );
}

describe("AdminNewsletterPage respeita feature_marketing_newsletter (ADM-19)", () => {
  beforeEach(() => mockUseSystemFeature.mockReset());

  it("mostra a tela de módulo desativado quando a flag está off", () => {
    mockUseSystemFeature.mockReturnValue(false);
    renderizar();
    expect(screen.getByText(/desativado/i)).toBeInTheDocument();
    expect(mockUseSystemFeature).toHaveBeenCalledWith("feature_marketing_newsletter");
  });

  it("renderiza a página normal quando a flag está on", () => {
    mockUseSystemFeature.mockReturnValue(true);
    renderizar();
    expect(screen.queryByText(/desativado/i)).not.toBeInTheDocument();
  });
});
