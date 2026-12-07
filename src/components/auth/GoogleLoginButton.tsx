/**
 * FE-160 / DOC-04: botão do login corporativo.
 *
 * O provedor é escolhido em tempo de execução pelo administrador
 * (`system_settings.integrations.google_login_enabled`), então habilitar o
 * Google não exige novo deploy. Sem a flag ligada e sem `VITE_SSO_PROVIDER`,
 * o botão fica oculto — o login por senha continua sendo o padrão.
 */
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import type { Provider as OAuthProvider } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type NomeConfiguracao = "google" | "azure" | "microsoft" | "sicoob";

/**
 * `VITE_SSO_PROVIDER` aceita nomes de negócio; `signInWithOAuth` só aceita os
 * provedores que o Supabase Auth conhece. `sicoob` não é um deles: a conta
 * corporativa entra pelo provedor OIDC configurado no projeto, que o Supabase
 * expõe como `azure`. Quem define o IdP real é o painel do Supabase.
 */
const PROVIDER_SUPABASE: Record<NomeConfiguracao, OAuthProvider> = {
  google: "google",
  azure: "azure",
  microsoft: "azure",
  sicoob: "azure",
};

const ROTULO: Record<NomeConfiguracao, string> = {
  google: "Entrar com Google",
  azure: "Entrar com Microsoft",
  microsoft: "Entrar com Microsoft",
  sicoob: "Entrar com a conta Sicoob",
};

const CONFIGURACOES = Object.keys(ROTULO) as NomeConfiguracao[];

function configuracaoDaEnv(): NomeConfiguracao | null {
  const bruto = (import.meta.env.VITE_SSO_PROVIDER as string | undefined)?.toLowerCase();
  return CONFIGURACOES.includes(bruto as NomeConfiguracao) ? (bruto as NomeConfiguracao) : null;
}

type Status = "off" | "on" | "error";

function useCorporateLogin(): { nome: NomeConfiguracao | null; status: Status } {
  const fixo = configuracaoDaEnv();
  const [status, setStatus] = useState<Status>(fixo ? "on" : "off");

  useEffect(() => {
    if (fixo) return;
    let ativo = true;
    // Flag de integração é opcional: falha de leitura esconde o botão, não
    // derruba a tela de login nem deixa rejeição não tratada.
    (async () => {
      try {
        const { data, error } = await supabase
          .from("system_settings")
          .select("value")
          .eq("key", "integrations.google_login_enabled")
          .maybeSingle();
        if (!ativo) return;
        if (error) {
          setStatus("error");
          return;
        }
        setStatus(data?.value === true ? "on" : "off");
      } catch {
        if (ativo) setStatus("error");
      }
    })();
    return () => {
      ativo = false;
    };
  }, [fixo]);

  if (fixo) return { nome: fixo, status };
  if (status !== "on") return { nome: null, status };
  return { nome: "google", status };
}

export function GoogleLoginButton() {
  const { nome } = useCorporateLogin();
  const [carregando, setCarregando] = useState(false);

  if (!nome) return null;

  const entrar = async () => {
    setCarregando(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: PROVIDER_SUPABASE[nome],
      options: { redirectTo: `${window.location.origin}/sso/callback` },
    });
    if (error) {
      setCarregando(false);
      toast.error("Não foi possível iniciar o login corporativo.", {
        description: error.message,
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-border" aria-hidden="true" />
        <span className="text-xs text-muted-foreground">ou</span>
        <span className="h-px flex-1 bg-border" aria-hidden="true" />
      </div>
      <Button
        type="button"
        variant="outline"
        className="w-full min-h-11 gap-2"
        disabled={carregando}
        onClick={entrar}
        data-testid="login-corporate-button"
      >
        {carregando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {ROTULO[nome]}
      </Button>
    </div>
  );
}