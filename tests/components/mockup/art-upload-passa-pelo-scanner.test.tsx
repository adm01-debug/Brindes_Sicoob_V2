/**
 * SIC-072: o upload de arte (AI/EPS/PDF/SVG/CDR) precisa passar pela edge
 * `secure-upload` (hash + VirusTotal + quarentena + file_scan_logs). Gravar
 * direto no bucket deixava entrar arquivo nao escaneado.
 */
import { fireEvent, render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  storageUpload: vi.fn(),
  from: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: mocks.invoke },
    storage: { from: vi.fn(() => ({ upload: mocks.storageUpload, remove: vi.fn(), createSignedUrl: vi.fn() })) },
    from: mocks.from,
  },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { ArtFileUpload } from "@/components/mockup/ArtFileUpload";

function makeFile(name: string, type: string) {
  return new File(["conteudo"], name, { type });
}

describe("ArtFileUpload usa o scanner de seguranca", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.invoke.mockResolvedValue({ data: { path: "verified/mockup-art/123-logo.ai" }, error: null });
    mocks.from.mockReturnValue({
      insert: vi.fn(() => ({
        select: () => ({
          single: () => Promise.resolve({
            data: {
              id: "att-1",
              file_url: "supabase-storage://mockup-art-files/verified/mockup-art/123-logo.ai",
              file_path: "verified/mockup-art/123-logo.ai",
              original_name: "logo.ai",
              mime_type: "application/postscript",
              file_size_bytes: 8,
              file_extension: ".ai",
              notes: null,
              created_at: new Date().toISOString(),
            },
            error: null,
          }),
        }),
      })),
      select: vi.fn(),
    });
  });

  it("envia o arquivo para secure-upload com o bucket de arte", async () => {
    const onChange = vi.fn();
    const { container } = render(
      <ArtFileUpload userId="u1" mockupId="m1" attachments={[]} onAttachmentsChange={onChange} />
    );
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [makeFile("logo.ai", "application/postscript")] } });

    await waitFor(() => expect(mocks.invoke).toHaveBeenCalled());
    const [fnName, opts] = mocks.invoke.mock.calls[0] as [string, { body: FormData }];
    expect(fnName).toBe("secure-upload");
    expect(opts.body.get("bucket")).toBe("mockup-art-files");
    expect(opts.body.get("file")).toBeInstanceOf(File);
  });

  it("nao grava direto no bucket (sem scanner)", async () => {
    const onChange = vi.fn();
    const { container } = render(
      <ArtFileUpload userId="u1" mockupId="m1" attachments={[]} onAttachmentsChange={onChange} />
    );
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [makeFile("arte.eps", "application/postscript")] } });

    await waitFor(() => expect(mocks.invoke).toHaveBeenCalled());
    expect(mocks.storageUpload).not.toHaveBeenCalled();
  });

  it("bloqueia o registro quando o scanner recusa o arquivo", async () => {
    mocks.invoke.mockResolvedValue({ data: null, error: new Error("Arquivo bloqueado: Malware detectado") });
    const onChange = vi.fn();
    const { container } = render(
      <ArtFileUpload userId="u1" mockupId="m1" attachments={[]} onAttachmentsChange={onChange} />
    );
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [makeFile("suspeito.svg", "image/svg+xml")] } });

    await waitFor(() => expect(mocks.invoke).toHaveBeenCalled());
    expect(mocks.from).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });
});
