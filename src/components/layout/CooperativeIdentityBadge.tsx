import { Building2, MapPin } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useCooperativeIdentity } from "@/hooks/sicoob/useCooperativeIdentity";

/** SIC-005: mostra a qual cooperativa o usuario logado pertence, com a marca da Central. */
export function CooperativeIdentityBadge() {
  const { identity, isLoading } = useCooperativeIdentity();

  if (isLoading) {
    return <span aria-hidden="true" className="hidden lg:block h-5 w-32 rounded bg-muted/40 animate-pulse" />;
  }

  if (!identity) return null;

  const localidade = [identity.cidade, identity.uf].filter(Boolean).join("/");

  // A cor da Central vem do cadastro (`sicoob_centrais.primary_color`). Sem ela,
  // o badge cai no token `brand` do tema, que e o comportamento anterior.
  const corCentral = identity.centralCor?.trim() || undefined;
  const estiloBadge = corCentral
    ? { borderColor: `${corCentral}33`, backgroundColor: `${corCentral}0d` }
    : undefined;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          data-testid="cooperative-identity-badge"
          className="hidden lg:flex items-center gap-1.5 rounded-full border border-brand/20 bg-brand/5 px-2.5 h-6 max-w-[190px]"
          style={estiloBadge}
        >
          <MarcaDaCentral logoUrl={identity.centralLogoUrl} cor={corCentral} />
          <span className="text-[11px] font-medium leading-none truncate text-foreground">
            {identity.nome}
          </span>
          {identity.codigo && (
            <span className="text-[10px] font-mono leading-none text-muted-foreground shrink-0">
              {identity.codigo}
            </span>
          )}
        </div>
      </TooltipTrigger>
      <TooltipContent className="bg-card border-border text-xs">
        <p className="font-medium">{identity.nome}</p>
        {identity.centralNome && (
          <p className="text-muted-foreground">Central: {identity.centralNome}</p>
        )}
        {localidade && (
          <p className="flex items-center gap-1 text-muted-foreground">
            <MapPin className="h-3 w-3" aria-hidden="true" />{localidade}
          </p>
        )}
        {identity.temaNome && (
          <p className="text-muted-foreground">Catálogo: {identity.temaNome}</p>
        )}
      </TooltipContent>
    </Tooltip>
  );
}
/**
 * SIC-005: logo da Central quando cadastrado; sem ele, o icone generico pinta
 * com a mesma cor, para nao misturar marca real e token do tema na mesma tela.
 */
function MarcaDaCentral({ logoUrl, cor }: { logoUrl: string | null; cor?: string }) {
  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt=""
        aria-hidden="true"
        className="h-3.5 w-3.5 shrink-0 object-contain"
      />
    );
  }
  return (
    <Building2
      className="h-3 w-3 shrink-0 text-brand"
      strokeWidth={2}
      aria-hidden="true"
      style={cor ? { color: cor } : undefined}
    />
  );
}
