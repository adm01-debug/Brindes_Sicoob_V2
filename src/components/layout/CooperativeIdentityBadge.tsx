import { Building2, MapPin } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useCooperativeIdentity } from "@/hooks/sicoob/useCooperativeIdentity";

/** Abaixo de 1536 px a etiqueta nao cabe no cabecalho: a cooperativa aparece no menu do usuario. */
export function CooperativeIdentityMenuLine() {
  const { identity } = useCooperativeIdentity();
  if (!identity) return null;
  return (
    <span data-testid="cooperative-identity-menu" className="flex items-center gap-1.5 text-xs text-foreground 2xl:hidden">
      <Building2 className="h-3 w-3 shrink-0 text-brand" strokeWidth={2} aria-hidden="true" />
      {[identity.nome, identity.codigo].filter(Boolean).join(" · ")}
    </span>
  );
}

/** SIC-005: mostra a qual cooperativa o usuario logado pertence. */
export function CooperativeIdentityBadge() {
  const { identity, isLoading } = useCooperativeIdentity();

  if (isLoading) {
    return <span aria-hidden="true" className="hidden 2xl:block h-5 w-32 rounded bg-muted/40 animate-pulse" />;
  }

  if (!identity) return null;

  const localidade = [identity.cidade, identity.uf].filter(Boolean).join("/");

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          data-testid="cooperative-identity-badge"
          className="hidden 2xl:flex items-center gap-1.5 rounded-full border border-brand/20 bg-brand/5 px-2.5 h-6 max-w-[190px]"
        >
          <Building2 className="h-3 w-3 shrink-0 text-brand" strokeWidth={2} aria-hidden="true" />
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