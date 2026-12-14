/**
 * DAT-02: a tela de usuários precisa mostrar cargo e departamento, que têm dono
 * no Departamento Pessoal V3 e chegam aqui pelo espelho `espelho_colaboradores`.
 * O casamento é por email corporativo, sem diferenciar maiúsculas.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ from: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: mocks.from },
}));

import { UserService } from "@/services/admin/UserService";

type Resultado = { data: unknown; error: unknown };

function thenable(resultado: Resultado) {
  const builder: Record<string, unknown> = {
    select: () => builder,
    order: () => builder,
    eq: () => builder,
    limit: () => builder,
    then: (resolve: (value: Resultado) => unknown) => Promise.resolve(resultado).then(resolve),
  };
  return builder;
}

function montarTabelas(tabelas: Record<string, Resultado>) {
  mocks.from.mockImplementation((tabela: string) => {
    const resultado = tabelas[tabela];
    if (!resultado) throw new Error(`tabela inesperada: ${tabela}`);
    return thenable(resultado);
  });
}

describe("UserService.list traz cargo do colaborador espelhado", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("preenche cargo, departamento e matrícula casando pelo email corporativo", async () => {
    montarTabelas({
      profiles: {
        data: [
          { id: "p1", user_id: "u1", full_name: "Ana Silva", email: "Ana.Silva@promobrindes.com.br", avatar_url: null, is_active: true, created_at: "2023-01-10T00:00:00Z" },
        ],
        error: null,
      },
      user_roles: { data: [{ user_id: "u1", role: "vendedor" }], error: null },
      espelho_colaboradores: {
        data: [
          { email_corporativo: "ana.silva@promobrindes.com.br", cargo_nome: "Analista de RH", departamento_nome: "Recursos Humanos", matricula: "PIND-0001", status: "ativo" },
        ],
        error: null,
      },
    });

    const [usuario] = await UserService.list();

    expect(usuario.cargo_nome).toBe("Analista de RH");
    expect(usuario.departamento_nome).toBe("Recursos Humanos");
    expect(usuario.matricula).toBe("PIND-0001");
    expect(usuario.role).toBe("vendedor");
  });

  it("não inventa cargo quando o email não existe no espelho", async () => {
    montarTabelas({
      profiles: {
        data: [
          { id: "p2", user_id: "u2", full_name: "Sem Espelho", email: "sem.espelho@exemplo.com", avatar_url: null, is_active: true, created_at: "2023-01-10T00:00:00Z" },
        ],
        error: null,
      },
      user_roles: { data: [], error: null },
      espelho_colaboradores: { data: [], error: null },
    });

    const [usuario] = await UserService.list();

    expect(usuario.cargo_nome).toBeNull();
    expect(usuario.departamento_nome).toBeNull();
  });

  it("mantém a lista funcionando quando o espelho falha", async () => {
    montarTabelas({
      profiles: {
        data: [
          { id: "p3", user_id: "u3", full_name: "Sem Espelho", email: "x@y.com", avatar_url: null, is_active: true, created_at: "2023-01-10T00:00:00Z" },
        ],
        error: null,
      },
      user_roles: { data: [{ user_id: "u3", role: "admin" }], error: null },
      espelho_colaboradores: { data: null, error: { message: "relation does not exist" } },
    });

    const [usuario] = await UserService.list();

    expect(usuario.email).toBe("x@y.com");
    expect(usuario.cargo_nome).toBeNull();
  });
});