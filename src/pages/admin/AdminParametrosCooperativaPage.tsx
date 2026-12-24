import { useEffect, useState } from 'react';
import { PageSEO } from '@/components/seo/PageSEO';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useCooperativeParameters, useSaveCooperativeParameters } from '@/hooks/sicoob/useCooperativeParameters';
import {
  CAMPOS_PARAMETRO,
  comPadroes,
  validarMotivo,
  validarParametros,
  type ParametrosCooperativa,
} from '@/lib/sicoob/cooperative-parameters';

const SUFIXO: Record<string, string> = { dias: 'dias', horas: 'horas', moeda: 'R$' };

function useCooperativas() {
  return useQuery({
    queryKey: ['admin', 'cooperativas-ativas'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('cooperativas')
        .select('id, nome, codigo')
        .eq('is_active', true)
        .order('nome');
      if (error) throw new Error(error.message);
      return data ?? [];
    },
  });
}

function CampoNumero({
  campo,
  valor,
  onChange,
  erro,
}: {
  campo: (typeof CAMPOS_PARAMETRO)[number];
  valor: number;
  onChange: (v: string) => void;
  erro?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={campo.chave}>{campo.rotulo}</Label>
      <div className="flex items-center gap-2">
        <Input
          id={campo.chave}
          inputMode="decimal"
          value={Number.isFinite(valor) ? String(valor) : ''}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={Boolean(erro)}
          aria-describedby={`${campo.chave}-ajuda`}
        />
        <span className="text-xs text-muted-foreground">{SUFIXO[campo.unidade]}</span>
      </div>
      <p id={`${campo.chave}-ajuda`} className={erro ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}>
        {erro ?? campo.descricao}
      </p>
    </div>
  );
}

function ParametrosForm({ cooperativaId }: { cooperativaId: string }) {
  const { data, isLoading, error } = useCooperativeParameters(cooperativaId);
  const salvar = useSaveCooperativeParameters();
  const [valores, setValores] = useState<ParametrosCooperativa>(comPadroes(null));
  const [motivo, setMotivo] = useState('');
  const [erros, setErros] = useState<Array<{ campo: string; mensagem: string }>>([]);

  useEffect(() => {
    if (data) setValores(data.valores);
  }, [data]);

  const alterar = (chave: keyof ParametrosCooperativa, bruto: string) => {
    setValores((v) => ({ ...v, [chave]: bruto === '' ? Number.NaN : Number(bruto) }));
  };

  const submeter = () => {
    const encontrados = validarParametros(valores as unknown as Record<string, unknown>);
    const motivoErro = validarMotivo(motivo);
    const comMotivo = motivoErro ? [...encontrados, { campo: 'motivo', mensagem: motivoErro }] : encontrados;
    setErros(comMotivo);
    if (comMotivo.length > 0) return;

    salvar.mutate(
      { cooperativaId, valores, motivo: motivo.trim() },
      {
        onSuccess: () => {
          toast.success('Parâmetros atualizados. A versão anterior ficou no histórico.');
          setMotivo('');
        },
        onError: (e) => toast.error(`Não foi possível salvar: ${e.message}`),
      },
    );
  };

  if (isLoading) return <p className="text-sm text-muted-foreground">Carregando parâmetros…</p>;
  if (error) {
    return (
      <p className="text-sm text-destructive">
        Não foi possível carregar os parâmetros desta cooperativa: {error.message}
      </p>
    );
  }

  const erroDe = (chave: string) => erros.find((e) => e.campo === chave)?.mensagem;

  return (
    <div className="space-y-6">
      {!data?.configurado && (
        <p className="rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground">
          Esta cooperativa ainda usa os parâmetros padrão do sistema. Salvar cria a primeira
          versão própria.
        </p>
      )}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {CAMPOS_PARAMETRO.map((campo) => (
          <CampoNumero
            key={campo.chave}
            campo={campo}
            valor={valores[campo.chave]}
            onChange={(v) => alterar(campo.chave, v)}
            erro={erroDe(campo.chave)}
          />
        ))}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="motivo">Motivo da alteração</Label>
        <Textarea
          id="motivo"
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          placeholder="Ex.: nova política aprovada em assembleia, vigente a partir deste mês."
          maxLength={500}
          aria-invalid={Boolean(erroDe('motivo'))}
        />
        <p className={erroDe('motivo') ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}>
          {erroDe('motivo') ?? 'Fica registrado no histórico — a auditoria usa este texto.'}
        </p>
      </div>
      <Button onClick={submeter} disabled={salvar.isPending}>
        {salvar.isPending ? 'Salvando…' : 'Salvar nova versão'}
      </Button>
    </div>
  );
}

export default function AdminParametrosCooperativaPage() {
  const { data: cooperativas, isLoading, error } = useCooperativas();
  const [selecionada, setSelecionada] = useState<string>('');

  useEffect(() => {
    if (!selecionada && cooperativas && cooperativas.length > 0) setSelecionada(cooperativas[0]!.id);
  }, [cooperativas, selecionada]);

  return (
    <>
      <PageSEO
        title="Parâmetros Operacionais por Cooperativa"
        description="Janela de pedido, prazo de ocorrência, pedido mínimo e SLA de cada cooperativa."
        path="/admin/parametros-cooperativa"
        noIndex
      />
      <div className="mx-auto w-full max-w-[1280px] space-y-6 px-4 py-6">
        <Card className="border-[1.5px]">
          <CardHeader>
            <CardTitle>Parâmetros Operacionais</CardTitle>
            <CardDescription>
              Cada cooperativa pode operar com política própria. Alterar cria uma nova versão — o
              histórico nunca é apagado.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {error ? (
              <p className="text-sm text-destructive">Não foi possível carregar as cooperativas: {error.message}</p>
            ) : isLoading ? (
              <p className="text-sm text-muted-foreground">Carregando cooperativas…</p>
            ) : !cooperativas || cooperativas.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma cooperativa ativa cadastrada.</p>
            ) : (
              <>
                <div className="max-w-sm space-y-1.5">
                  <Label>Cooperativa</Label>
                  <Select value={selecionada} onValueChange={setSelecionada}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      {cooperativas.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.nome} <Badge variant="outline" className="ml-2">{c.codigo}</Badge>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {selecionada && <ParametrosForm cooperativaId={selecionada} />}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
