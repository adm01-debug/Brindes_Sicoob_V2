/**
 * ADM-21: a Central de Segurança da própria conta existia como componente
 * (`SecuritySettings`) sem nenhuma rota, então usuário comum não conseguia
 * trocar senha com MFA, ver IPs permitidos nem sessões ativas.
 */
import { SecuritySettings } from "@/components/security/SecuritySettings";
import { PageSEO } from "@/components/seo/PageSEO";

export default function MinhaSegurancaPage() {
  return (
    <>
      <PageSEO
        title="Segurança da conta | Brindes Sicoob"
        description="Senha, verificação em duas etapas, IPs permitidos e sessões ativas da sua conta."
      />
      <div className="container mx-auto max-w-5xl px-4 py-6">
        <SecuritySettings />
      </div>
    </>
  );
}