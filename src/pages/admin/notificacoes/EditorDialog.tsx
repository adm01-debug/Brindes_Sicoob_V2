import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  useRemoverModelo,
  useSalvarModelo,
  validarModelo,
  type FormularioModelo,
  type ModeloSalvoUi,
} from "@/hooks/useNotificationTemplates";
import {
  LIMITE_MENSAGEM,
  LIMITE_TITULO,
  renderizarModelo,
  type CanalModelo,
  type EventoNotificacao,
} from "@/lib/notification-template-render";

export const ROTULO_CANAL: Record<CanalModelo, string> = {
  app: "App (sino e push do mesmo aviso)",
  email: "E-mail",
  whatsapp: "WhatsApp",
  push: "Push",
  sms: "SMS",
};

export interface Edicao {
  evento: EventoNotificacao;
  canal: CanalModelo;
  salvo: ModeloSalvoUi | undefined;
}

function VariaveisDoEvento({ evento, onInserir }: { evento: EventoNotificacao; onInserir: (nome: string) => void }) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">Variáveis deste evento</p>
      <div className="flex flex-wrap gap-2">
        {evento.variaveis.map((v) => (
          <Button key={v.nome} type="button" variant="outline" size="sm" title={v.descricao} onClick={() => onInserir(v.nome)}>
            {`{{${v.nome}}}`}
          </Button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">O botão acrescenta a variável ao fim da mensagem.</p>
    </div>
  );
}

function CamposDoModelo(props: {
  titulo: string;
  mensagem: string;
  onTitulo: (valor: string) => void;
  onMensagem: (valor: string) => void;
}) {
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="modelo-titulo">Título</Label>
        <Input id="modelo-titulo" value={props.titulo} maxLength={LIMITE_TITULO} onChange={(e) => props.onTitulo(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="modelo-mensagem">Mensagem</Label>
        <Textarea id="modelo-mensagem" rows={5} value={props.mensagem} maxLength={LIMITE_MENSAGEM} onChange={(e) => props.onMensagem(e.target.value)} />
        <p className="text-xs text-muted-foreground">
          {props.mensagem.length}/{LIMITE_MENSAGEM} caracteres. Texto puro: sem HTML.
        </p>
      </div>
    </>
  );
}

function ErrosOuPrevia({ erros, previa }: { erros: string[]; previa: { title: string; message: string } | null }) {
  if (erros.length > 0) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Corrija antes de salvar</AlertTitle>
        <AlertDescription>
          <ul className="list-disc pl-4">
            {erros.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </AlertDescription>
      </Alert>
    );
  }
  return (
    <div className="rounded-md border bg-muted p-3 text-sm" aria-label="Pré-visualização">
      <p className="text-xs text-muted-foreground">Pré-visualização com dados de exemplo</p>
      <p className="font-semibold">{previa?.title}</p>
      <p>{previa?.message}</p>
    </div>
  );
}

function RestaurarPadrao({ pendente, onRestaurar }: { pendente: boolean; onRestaurar: () => void }) {
  const [confirmando, setConfirmando] = useState(false);
  if (!confirmando) {
    return (
      <Button variant="outline" onClick={() => setConfirmando(true)}>
        Restaurar texto padrão
      </Button>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm">Descartar o texto editado?</span>
      <Button variant="destructive" size="sm" disabled={pendente} onClick={onRestaurar}>
        Confirmar
      </Button>
      <Button variant="outline" size="sm" onClick={() => setConfirmando(false)}>
        Voltar
      </Button>
    </div>
  );
}

interface EditorProps {
  edicao: Edicao;
  onClose: () => void;
  onSucesso: (mensagem: string) => void;
  onErro: (mensagem: string) => void;
}

function useAcoesDoEditor({ edicao, onClose, onSucesso, onErro }: EditorProps, form: FormularioModelo) {
  const salvar = useSalvarModelo();
  const remover = useRemoverModelo();
  const gravar = () =>
    salvar.mutate(form, {
      onSuccess: () => {
        onSucesso("Modelo salvo");
        onClose();
      },
      onError: (erro) => onErro(erro instanceof Error ? erro.message : "Não foi possível salvar o modelo"),
    });
  const restaurar = () => {
    if (!edicao.salvo) return;
    remover.mutate(edicao.salvo.id, {
      onSuccess: () => {
        onSucesso("Texto padrão restaurado");
        onClose();
      },
      onError: () => onErro("Não foi possível restaurar o texto padrão"),
    });
  };
  return { gravar, restaurar, salvando: salvar.isPending, removendo: remover.isPending };
}

export function EditorDialog(props: EditorProps) {
  const { evento, canal, salvo } = props.edicao;
  // `key` no pai recria o estado a cada abertura: o inicial vem do modelo salvo ou do padrão.
  const [titulo, setTitulo] = useState(salvo?.title_template ?? evento.padrao.title);
  const [mensagem, setMensagem] = useState(salvo?.message_template ?? evento.padrao.message);
  const form: FormularioModelo = {
    system: evento.system,
    event_type: evento.event_type,
    channel: canal,
    title_template: titulo,
    message_template: mensagem,
  };
  const { gravar, restaurar, salvando, removendo } = useAcoesDoEditor(props, form);
  const erros = validarModelo(form);
  const exemplos = Object.fromEntries(evento.variaveis.map((v) => [v.nome, v.exemplo]));
  const previa = erros.length === 0 ? renderizarModelo(evento, form, exemplos) : null;

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && props.onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{evento.rotulo}</DialogTitle>
          <DialogDescription>Canal: {ROTULO_CANAL[canal]}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <CamposDoModelo titulo={titulo} mensagem={mensagem} onTitulo={setTitulo} onMensagem={setMensagem} />
          <VariaveisDoEvento evento={evento} onInserir={(nome) => setMensagem((atual) => `${atual}{{${nome}}}`)} />
          <ErrosOuPrevia erros={erros} previa={previa} />
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          {salvo ? <RestaurarPadrao pendente={removendo} onRestaurar={restaurar} /> : <span />}
          <div className="flex gap-2">
            <Button variant="outline" onClick={props.onClose}>
              Cancelar
            </Button>
            <Button disabled={erros.length > 0 || salvando} onClick={gravar}>
              Salvar modelo
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
