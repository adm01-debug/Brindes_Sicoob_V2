import { Link } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PowerOff } from "lucide-react";

/**
 * ADM-19: tela mostrada quando o admin desliga um modulo em
 * Configuracoes do sistema. Sem isso a flag nao teria efeito visivel:
 * o menu sumiria e a URL continuaria funcionando.
 */
export function FeatureDisabledPage({ module }: { module: string }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <Card className="max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PowerOff className="h-5 w-5 text-muted-foreground" />
            {module} desativado
          </CardTitle>
          <CardDescription>
            Esta área está desligada nas Configurações do sistema. Fale com o administrador para reativá-la.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <Link to="/">Voltar ao início</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
