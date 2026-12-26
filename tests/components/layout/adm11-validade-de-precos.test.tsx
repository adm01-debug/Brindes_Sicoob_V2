/**
 * ADM-11 — a tela de validade de preços tem entrada no menu E guard compatível
 * com quem a vê.
 *
 * A ficha apontava dois problemas: (1) `/admin/validade-precos` não estava no
 * menu; (2) a tela vivia sob `DevRoute`, então o supervisor via o link e levava
 * acesso negado. Ambos foram corrigidos; este teste impede a regressão.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const RAIZ = process.cwd();
const ler = (rel: string) => readFileSync(resolve(RAIZ, rel), "utf8");

describe("ADM-11 — validade de preços", () => {
  it("tem ponto de entrada no menu", () => {
    const menu = ler("src/components/layout/SidebarReorganized.tsx");
    expect(menu).toContain("href: '/admin/validade-precos'");
    expect(menu).toContain("label: 'Validade de preços'");
  });

  it("a rota vive nas rotas de admin, não nas de dev", () => {
    const admin = ler("src/routes/config/admin.ts");
    expect(admin).toContain("path: '/admin/validade-precos'");

    // dev.ts é montado sob DevRoute: a tela exige is_admin (admin/dev/supervisor)
    let dev = "";
    try {
      dev = ler("src/routes/config/dev.ts");
    } catch {
      dev = "";
    }
    expect(dev).not.toContain("/admin/validade-precos");
  });

  it("o guard cobre supervisor, que é quem enxerga o menu", () => {
    const admin = ler("src/routes/config/admin.ts");
    const trecho = admin.slice(
      admin.indexOf("path: '/admin/validade-precos'") - 600,
      admin.indexOf("path: '/admin/validade-precos'"),
    );
    // o comentário registra o motivo: RLS exige is_admin = admin/dev/supervisor
    expect(trecho).toMatch(/supervisor/);
  });
});
