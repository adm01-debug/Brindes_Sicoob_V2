import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useState } from 'react';
import { toast } from 'sonner';
import { PageSEO } from '@/components/seo/PageSEO';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useEvidenciaAprovacao,
  useRotacionarChaveEvidencia,
  validarNomeDaVersao,
  type ChaveEvidenciaAtiva,
  type EvidenciaAprovacao,
} from '@/hooks/useQuoteEvidence';

function DataHora({ valor }: { valor: string | null }) {
  if (!valor) return <span className="text-muted-foreground">—</span>;
  return <span>{format(new Date(valor), 'dd/MM/yyyy HH:mm', { locale: ptBR })}</span>;
}

function CartaoChave({ chave }: { chave: ChaveEvidenciaAtiva }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>Chave ativa (Vault)</CardDescription>
        <CardTitle className="break-all text-lg">{chave.vault_secret_name}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p>
          Ativa há <strong>{chave.dias_ativa}</strong> dias · vence em{' '}
          <strong>{chave.vence_em_dias}</strong> dias
        </p>
        <p className="text-muted-foreground">
          Ativada em <DataHora valor={chave.ativada_em} />
        </p>
        <div className="flex flex-wrap gap-2">
          <Badge variant={chave.segredo_existe ? 'secondary' : 'destructive'}>
            {chave.segredo_existe ? 'Segredo presente' : 'Segredo ausente'}
          </Badge>
          <Badge variant={chave.segredo_valido ? 'secondary' : 'destructive'}>
            {chave.segredo_valido ? 'Comprimento válido' : 'Curto demais'}
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}

function CartaoUso({ dados }: { dados: EvidenciaAprovacao }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>Aceites assinados</CardDescription>
        <CardTitle className="text-3xl">{dados.respostas_assinadas}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm text-muted-foreground">
        <p>
          Último aceite assinado: <DataHora valor={dados.ultima_resposta_assinada_em} />
        </p>
        <p>
          Última rotação: <DataHora valor={dados.ultima_rotacao_em} />
        </p>
      </CardContent>
    </Card>
  );
}

function AlertaRotacao({ dados }: { dados: EvidenciaAprovacao }) {
  if (!dados.precisa_rotacionar) return null;
  return (
    <Alert variant="destructive" role="alert">
      <AlertTitle>Rotação necessária</AlertTitle>
      <AlertDescription>
        A chave de evidência está vencida, ausente ou curta demais. Crie o novo segredo no Vault com o nome
        {' '}
        <code>quote_approval_evidence_hmac_vN</code> e ative pela rotação abaixo; até lá os aceites públicos
        continuam sendo recusados.
      </AlertDescription>
    </Alert>
  );
}

function CampoVersao({ nome, erro, onChange }: { nome: string; erro: string | null; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1">
      <Label htmlFor="nome-versao-chave">Nome do segredo no Vault</Label>
      <Input
        id="nome-versao-chave"
        placeholder="quote_approval_evidence_hmac_v2"
        value={nome}
        onChange={(evento) => onChange(evento.target.value)}
        aria-invalid={Boolean(erro)}
        aria-describedby={erro ? 'erro-nome-versao' : undefined}
      />
      {erro && (
        <p id="erro-nome-versao" className="text-sm text-destructive">
          {erro}
        </p>
      )}
    </div>
  );
}

function FormularioRotacao({ onRotacionar }: { onRotacionar: (nome: string) => Promise<void> }) {
  const [nome, setNome] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const submeter = async () => {
    const problema = validarNomeDaVersao(nome);
    if (problema) {
      setErro(problema);
      return;
    }
    setErro(null);
    setEnviando(true);
    try {
      await onRotacionar(nome.trim());
      setNome('');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Ativar nova versão da chave</CardTitle>
        <CardDescription>
          O segredo precisa existir no Vault. A versão ativa é aposentada na mesma transação, com registro de
          quem rotacionou.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <CampoVersao nome={nome} erro={erro} onChange={setNome} />
        <Button onClick={() => void submeter()} disabled={enviando}>
          {enviando ? 'Ativando…' : 'Rotacionar chave'}
        </Button>
      </CardContent>
    </Card>
  );
}

function Carregando() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}

function Cabecalho({ onAtualizar, isFetching }: { onAtualizar: () => void; isFetching: boolean }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Evidência de aceite</h1>
        <p className="text-muted-foreground">
          Assinatura canônica das respostas de aprovação pública do orçamento. A chave vive no Vault.
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={onAtualizar} disabled={isFetching}>
        Atualizar
      </Button>
    </div>
  );
}

function Conteudo({ dados }: { dados: EvidenciaAprovacao }) {
  return (
    <>
      <AlertaRotacao dados={dados} />
      <div className="grid gap-3 sm:grid-cols-2">
        {dados.chave_ativa ? (
          <CartaoChave chave={dados.chave_ativa} />
        ) : (
          <Alert variant="destructive" role="alert">
            <AlertTitle>Nenhuma chave ativa</AlertTitle>
            <AlertDescription>Aceites públicos ficam bloqueados até uma chave ser ativada.</AlertDescription>
          </Alert>
        )}
        <CartaoUso dados={dados} />
      </div>
    </>
  );
}

export default function AdminEvidenciaAprovacaoPage() {
  const { data, isLoading, isError, error, refetch, isFetching } = useEvidenciaAprovacao();
  const rotacionar = useRotacionarChaveEvidencia();

  const handleRotacionar = async (nome: string) => {
    try {
      await rotacionar.mutateAsync(nome);
      toast.success(`Chave ${nome} ativada.`);
    } catch (falha) {
      toast.error(falha instanceof Error ? falha.message : 'Falha ao rotacionar a chave.');
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1920px] animate-fade-in space-y-3 px-3 py-3 pb-24 sm:space-y-4 sm:px-4 sm:py-4 md:pb-6 lg:px-6 xl:px-8">
      <PageSEO
        title="Evidência de aceite"
        description="Chave HMAC que assina a evidência de aceite do orçamento público: validade, uso e rotação."
        path="/admin/evidencia-aceite"
        noIndex
      />
      <Cabecalho onAtualizar={() => void refetch()} isFetching={isFetching} />
      {isLoading ? (
        <Carregando />
      ) : isError || !data ? (
        <Alert variant="destructive" role="alert">
          <AlertTitle>Não foi possível consultar a chave</AlertTitle>
          <AlertDescription>
            {error instanceof Error ? error.message : 'Erro desconhecido.'}
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <Conteudo dados={data} />
          <FormularioRotacao onRotacionar={handleRotacionar} />
        </>
      )}
    </div>
  );
}
