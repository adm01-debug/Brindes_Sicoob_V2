import { useState } from "react";
import { CheckCircle2, AlertTriangle, XCircle, Loader2, KeyRound } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { QA_SEED_EMAILS } from "@/lib/qa-seed";
import { useAuthIntegrityCheck } from "@/hooks/useAuthIntegrityCheck";
import {
  AUTH_INTEGRITY_MAX_EMAILS,
  AuthIntegrityInputError,
  parseEmailLines,
  type AuthIntegrityResult,
} from "@/services/authIntegrityService";

function VerdictBadge({ isValid, reason }: { isValid: boolean; reason?: string }) {
  if (isValid) {
    return (
      <Badge variant="success" className="gap-1">
        <CheckCircle2 className="h-3 w-3" /> Válido
      </Badge>
    );
  }
  if (reason === "Inexistente") {
    return (
      <Badge variant="destructive" className="gap-1">
        <XCircle className="h-3 w-3" /> Inexistente
      </Badge>
    );
  }
  return (
    <Badge variant="warning" className="gap-1">
      <AlertTriangle className="h-3 w-3" /> {reason ?? "Órfão (sem identidades)"}
    </Badge>
  );
}

function ResultList({ result }: { result: AuthIntegrityResult }) {
  const linhas = Object.entries(result);
  if (linhas.length === 0) {
    return <p className="text-sm text-muted-foreground">O diagnóstico não devolveu nenhum e-mail.</p>;
  }
  const temOrfao = linhas.some(([, v]) => !v.isValid && v.reason !== "Inexistente");
  return (
    <div className="space-y-2">
      <ul className="divide-y rounded-lg border" aria-label="Resultado da verificação de login">
        {linhas.map(([email, verdict]) => (
          <li key={email} className="flex items-center justify-between gap-3 px-3 py-2">
            <span className="truncate font-mono text-xs">{email}</span>
            <VerdictBadge isValid={verdict.isValid} reason={verdict.reason} />
          </li>
        ))}
      </ul>
      {temOrfao && (
        <p className="text-xs text-muted-foreground">
          Usuário órfão não consegue logar: recrie a conta em /admin/usuarios.
        </p>
      )}
    </div>
  );
}

function ErroAlert(props: { erroLocal: string | null; erroDiagnostico: string | null; onRetry: () => void }) {
  if (props.erroLocal) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{props.erroLocal}</AlertDescription>
      </Alert>
    );
  }
  if (!props.erroDiagnostico) return null;
  return (
    <Alert variant="destructive">
      <AlertTitle>Falha no diagnóstico de autenticação</AlertTitle>
      <AlertDescription className="flex items-center justify-between gap-3">
        <span>{props.erroDiagnostico}</span>
        <Button variant="outline" size="sm" onClick={props.onRetry}>
          Tentar de novo
        </Button>
      </AlertDescription>
    </Alert>
  );
}

export function AuthIntegrityCard() {
  const [texto, setTexto] = useState<string>(QA_SEED_EMAILS.join("\n"));
  const { mutate, isPending, isError, isSuccess, error, data } = useAuthIntegrityCheck();

  const verificar = () => mutate(parseEmailLines(texto));
  const erroLocal = isError && error instanceof AuthIntegrityInputError ? error.message : null;
  const erroDiagnostico = isError && !erroLocal ? error.message : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <KeyRound className="h-4 w-4" /> Integridade de login dos usuários de teste
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Informe contas de teste (um e-mail por linha, até {AUTH_INTEGRITY_MAX_EMAILS}). Não use e-mails de clientes
          reais. A verificação só lê: não cria nem apaga usuários.
        </p>
        <Textarea
          aria-label="E-mails de teste, um por linha"
          rows={5}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          className="font-mono text-xs"
        />
        <Button onClick={verificar} disabled={isPending}>
          {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <KeyRound className="mr-2 h-4 w-4" />}
          Verificar login
        </Button>

        <ErroAlert erroLocal={erroLocal} erroDiagnostico={erroDiagnostico} onRetry={verificar} />
        {isSuccess && <ResultList result={data} />}
      </CardContent>
    </Card>
  );
}
