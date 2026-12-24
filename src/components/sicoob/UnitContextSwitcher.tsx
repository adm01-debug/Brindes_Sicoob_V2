<<<<<<< HEAD
import { useState } from "react";
=======
>>>>>>> f6208a79a (feat(sic-015): multiplos vinculos e contexto ativo de unidade)
import { Loader2, Building2, ChevronsUpDown, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useUnitContext } from "@/hooks/sicoob/useUnitContext";
<<<<<<< HEAD
import { UnsavedChangesDialog } from "@/components/common/UnsavedChangesDialog";
import { haTrabalhoPendenteNoContexto } from "@/lib/navigation/dirty-registry";
=======
>>>>>>> f6208a79a (feat(sic-015): multiplos vinculos e contexto ativo de unidade)
import type { agruparPorCooperativa, ContextoAtivo, UnidadeVinculo } from "@/services/unitContextService";

/**
 * SIC-015: em nome de qual unidade o usuario esta comprando.
 *
 * Antes o app nem mostrava isso -- quem tinha um vinculo so nunca precisava
 * saber, mas quem tem dois nao tinha como escolher. O seletor so aparece quando
 * existe mais de uma unidade; com uma so, fica fora do caminho.
 */
function rotuloUnidade(unidade: UnidadeVinculo): string {
  return unidade.paNome ?? unidade.cooperativaNome;
}

interface ItemProps {
  unidade: UnidadeVinculo;
  selecionado: boolean;
  trocando: boolean;
  onSelect: () => void;
}

function UnidadeItem({ unidade, selecionado, trocando, onSelect }: ItemProps) {
  return (
    <DropdownMenuItem
      disabled={trocando || selecionado}
      onSelect={onSelect}
      className="flex items-center justify-between gap-2"
    >
      <span className="truncate">{rotuloUnidade(unidade)}</span>
      {selecionado ? <Check className="h-4 w-4 shrink-0" aria-hidden /> : null}
    </DropdownMenuItem>
  );
}

function CarregandoUnidades() {
  return (
    <Button variant="ghost" size="sm" disabled aria-busy="true">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      <span className="sr-only">Carregando unidades</span>
    </Button>
  );
}

/** O contexto efetivo pode vir do vinculo principal, nao so da escolha gravada. */
function acharUnidadeAtual(
  grupos: ReturnType<typeof agruparPorCooperativa>,
  efetivo: ContextoAtivo | null,
): UnidadeVinculo | undefined {
  return grupos
    .flatMap((grupo) => grupo.unidades)
    .find(
      (unidade) =>
        unidade.cooperativaId === efetivo?.cooperativaId &&
        (unidade.paId ?? null) === (efetivo?.paId ?? null),
    );
}

<<<<<<< HEAD
interface MenuProps {
  grupos: ReturnType<typeof agruparPorCooperativa>;
  unidadeAtual: UnidadeVinculo | undefined;
  trocando: boolean;
  onEscolher: (unidade: UnidadeVinculo) => void;
}

function MenuDeUnidades({ grupos, unidadeAtual, trocando, onEscolher }: MenuProps) {
  return (
    <DropdownMenuContent align="end" className="w-64">
      {grupos.map((grupo, indice) => (
        <div key={grupo.cooperativaId}>
          {indice > 0 ? <DropdownMenuSeparator /> : null}
          <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
            {grupo.cooperativaNome}
          </DropdownMenuLabel>
          {grupo.unidades.map((unidade) => (
            <UnidadeItem
              key={unidade.id}
              unidade={unidade}
              selecionado={unidadeAtual?.id === unidade.id}
              trocando={trocando}
              onSelect={() => onEscolher(unidade)}
            />
          ))}
        </div>
      ))}
    </DropdownMenuContent>
  );
}

/**
 * PLB-47: a troca recarrega a tela inteira e o banco ja responde pelo contexto
 * novo; gravar depois dela salvaria o rascunho na unidade errada.
 */
function mensagemDeTroca(pendente: UnidadeVinculo | null): string | undefined {
  if (!pendente) return undefined;
  return `Voce tem trabalho nao salvo. Trocar para ${rotuloUnidade(pendente)} recarrega a tela e descarta o que nao foi gravado.`;
}

interface SeletorProps {
  grupos: ReturnType<typeof agruparPorCooperativa>;
  unidadeAtual: UnidadeVinculo | undefined;
  trocando: boolean;
  onEscolher: (unidade: UnidadeVinculo) => void;
}

function SeletorDeUnidades({ grupos, unidadeAtual, trocando, onEscolher }: SeletorProps) {
=======
export function UnitContextSwitcher() {
  const { grupos, ativo, padrao, isLoading, error, trocar, trocando, temMultiplasUnidades } =
    useUnitContext();

  if (isLoading) return <CarregandoUnidades />;

  if (error || !temMultiplasUnidades) return null;

  const unidadeAtual = acharUnidadeAtual(grupos, ativo ?? padrao);

>>>>>>> f6208a79a (feat(sic-015): multiplos vinculos e contexto ativo de unidade)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="max-w-[15rem] gap-2" disabled={trocando}>
          {trocando ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden />
          ) : (
            <Building2 className="h-4 w-4 shrink-0" aria-hidden />
          )}
          <span className="truncate">
            {unidadeAtual ? rotuloUnidade(unidadeAtual) : "Selecionar unidade"}
          </span>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
<<<<<<< HEAD
      <MenuDeUnidades
        grupos={grupos}
        unidadeAtual={unidadeAtual}
        trocando={trocando}
        onEscolher={onEscolher}
      />
    </DropdownMenu>
  );
}

export function UnitContextSwitcher() {
  const { grupos, ativo, padrao, isLoading, error, trocar, trocando, temMultiplasUnidades } =
    useUnitContext();
  const [pendente, setPendente] = useState<UnidadeVinculo | null>(null);

  if (isLoading) return <CarregandoUnidades />;
  if (error || !temMultiplasUnidades) return null;

  const escolher = (unidade: UnidadeVinculo) => {
    if (haTrabalhoPendenteNoContexto()) { setPendente(unidade); return; }
    trocar(unidade.cooperativaId, unidade.paId);
  };

  const confirmarTroca = () => {
    if (pendente) trocar(pendente.cooperativaId, pendente.paId);
    setPendente(null);
  };

  return (
    <>
      <SeletorDeUnidades
        grupos={grupos}
        unidadeAtual={acharUnidadeAtual(grupos, ativo ?? padrao)}
        trocando={trocando}
        onEscolher={escolher}
      />
      <UnsavedChangesDialog
        open={pendente !== null}
        title="Trabalho não salvo"
        message={mensagemDeTroca(pendente)}
        confirmLabel="Trocar e descartar"
        onConfirm={confirmarTroca}
        onCancel={() => setPendente(null)}
      />
    </>
  );
}
=======
      <DropdownMenuContent align="end" className="w-64">
        {grupos.map((grupo, indice) => (
          <div key={grupo.cooperativaId}>
            {indice > 0 ? <DropdownMenuSeparator /> : null}
            <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
              {grupo.cooperativaNome}
            </DropdownMenuLabel>
            {grupo.unidades.map((unidade) => (
              <UnidadeItem
                key={unidade.id}
                unidade={unidade}
                selecionado={unidadeAtual?.id === unidade.id}
                trocando={trocando}
                onSelect={() => trocar(unidade.cooperativaId, unidade.paId)}
              />
            ))}
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
>>>>>>> f6208a79a (feat(sic-015): multiplos vinculos e contexto ativo de unidade)
