/**
 * DOC-14: reautenticacao e visibilidade de sessoes para o usuario comum.
 *
 * O app criava sessao em cada navegador/dispositivo (auth.sessions com milhares
 * de linhas em producao) e a tela de perfil nao mostrava nenhuma delas: se uma
 * senha vazasse, o dono da conta nao tinha como derrubar os acessos abertos.
 * Nao existe fonte de historico de login para o proprio usuario no banco (a
 * `auth.audit_log_entries` esta vazia neste projeto), entao a tela nao inventa
 * lista de aparelhos: entrega o que resolve o risco - encerrar as outras
 * sessoes ou todas - usando `signOut({ scope })`.
 */
import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Laptop, LogOut } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useReauthentication } from "@/hooks/useReauthentication";
import { ReauthDialog } from "./ReauthDialog";

type Escopo = "others" | "global";

export function ActiveSessionsCard() {
  const [saindo, setSaindo] = useState<Escopo | null>(null);
  const { user } = useAuth();
  const reauth = useReauthentication();

  const sair = async (escopo: Escopo) => {
    // DOC-14: quem tiver a sessao aberta num aparelho alheio nao derruba as
    // outras sessoes sem provar a senha.
    const confirma = await reauth.pedir(user?.email ?? "");
    if (!confirma) return;
    setSaindo(escopo);
    const { error } = await supabase.auth.signOut({ scope: escopo });
    setSaindo(null);
    if (error) {
      toast.error(error.message || "Nao foi possivel encerrar as sessoes.");
      return;
    }
    if (escopo === "others") {
      toast.success("Os outros aparelhos foram desconectados.");
      return;
    }
    // `global` tambem encerra esta sessao: o redirecionamento para o login e
    // feito pelo AuthContext ao detectar o evento de sign-out.
    toast.success("Todas as sessoes foram encerradas.");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Laptop className="h-4 w-4" /> Sessoes e dispositivos
        </CardTitle>
        <CardDescription>
          Cada navegador ou celular logado e uma sessao. Encerre as que nao reconhece.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Badge variant="outline">Esta sessao: ativa</Badge>
        <p className="text-sm text-muted-foreground">
          Se voce trocou de aparelho ou desconfia que alguem acessou sua conta, desconecte os demais.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            disabled={saindo !== null}
            onClick={() => void sair("others")}
          >
            <LogOut className="h-4 w-4" />
            {saindo === "others" ? "Desconectando..." : "Sair dos outros aparelhos"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={saindo !== null}
            onClick={() => void sair("global")}
          >
            {saindo === "global" ? "Encerrando..." : "Sair de todos os lugares"}
          </Button>
        </div>
      </CardContent>
      <ReauthDialog
        {...reauth.dialogo}
        titulo="Confirme sua senha para encerrar sessoes"
        descricao="Encerrar sessoes derruba o acesso de outros aparelhos. Digite a senha para continuar."
      />
    </Card>
  );
}
