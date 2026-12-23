import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { PageSEO } from '@/components/seo/PageSEO';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Palette, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { askConfirm } from '@/stores/useConfirmDialogStore';
import { brandCompetenceService, type BrandCompetence } from '@/services/sicoob/brandCompetenceService';
import {
  rotuloUsuarioMarca as rotuloUsuario,
  rotuloCooperativaMarca as rotuloCooperativa,
  type BrandProfileOption as ProfileOption,
  type BrandCooperativaOption as CooperativaOption,
} from '@/lib/sicoob/brandCompetenceLabels';

const getErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'Erro desconhecido';

async function listarProfisAtivos(): Promise<ProfileOption[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('user_id, full_name, email')
    .eq('is_active', true)
    .order('full_name');
  if (error) throw error;
  return data ?? [];
}

async function listarCooperativas(): Promise<CooperativaOption[]> {
  const { data, error } = await supabase.from('cooperativas').select('id, nome').order('nome');
  if (error) throw error;
  return data ?? [];
}

function CompetenceTable({
  competences,
  isLoading,
  profiles,
  cooperatives,
  onRevoke,
}: {
  competences: BrandCompetence[] | undefined;
  isLoading: boolean;
  profiles: ProfileOption[] | undefined;
  cooperatives: CooperativaOption[] | undefined;
  onRevoke: (row: BrandCompetence) => void;
}) {
  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Carregando...</p>;
  }
  if ((competences ?? []).length === 0) {
    return <p className="text-sm text-muted-foreground">Nenhuma competência de marca concedida.</p>;
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Responsável</TableHead>
          <TableHead>Escopo</TableHead>
          <TableHead>Concedida em</TableHead>
          <TableHead className="sticky right-0 bg-card bg-gradient-to-r from-primary/5 to-primary/5 px-2 text-right">Ações</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {(competences ?? []).map((row) => (
          <TableRow key={row.id}>
            <TableCell className="font-medium">
              {rotuloUsuario(profiles?.find((p) => p.user_id === row.user_id), row.user_id)}
            </TableCell>
            <TableCell>
              <Badge variant={row.cooperative_id ? 'secondary' : 'default'}>
                {rotuloCooperativa(row.cooperative_id, cooperatives)}
              </Badge>
            </TableCell>
            <TableCell>{new Date(row.granted_at).toLocaleDateString('pt-BR')}</TableCell>
            <TableCell className="sticky right-0 bg-card px-2 text-right">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Revogar competência"
                onClick={() => onRevoke(row)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export default function BrandCompetencesPage() {
  const queryClient = useQueryClient();
  const [userId, setUserId] = useState('');
  const [cooperativeId, setCooperativeId] = useState('__global__');

  const { data: competences, isLoading } = useQuery({
    queryKey: ['sicoob_brand_competences'],
    queryFn: () => brandCompetenceService.list(),
  });

  const { data: profiles } = useQuery({
    queryKey: ['profiles_ativos_marca'],
    queryFn: listarProfisAtivos,
  });

  const { data: cooperatives } = useQuery({
    queryKey: ['cooperativas_options_marca'],
    queryFn: listarCooperativas,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['sicoob_brand_competences'] });

  const grantMutation = useMutation({
    mutationFn: () =>
      brandCompetenceService.grant(userId, cooperativeId === '__global__' ? null : cooperativeId),
    onSuccess: () => {
      toast.success('Competência de marca concedida');
      setUserId('');
      setCooperativeId('__global__');
      void invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const revokeMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      brandCompetenceService.revoke(id, reason),
    onSuccess: () => {
      toast.success('Competência revogada');
      void invalidate();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const handleRevoke = async (row: BrandCompetence) => {
    const confirmed = await askConfirm({
      title: 'Revogar competência de marca',
      description: `Remover a competência de ${rotuloUsuario(
        profiles?.find((p) => p.user_id === row.user_id),
        row.user_id,
      )} para ${rotuloCooperativa(row.cooperative_id, cooperatives)}?`,
    });
    if (confirmed) {
      revokeMutation.mutate({ id: row.id, reason: 'Revogada pela central via tela de competências de marca' });
    }
  };

  const options = useMemo(() => profiles ?? [], [profiles]);

  return (
    <>
      <PageSEO
        title="Competência de marca"
        description="Quem decide a arte das campanhas e dos pedidos, separado da alçada financeira"
      />
      <div className="space-y-6">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <Palette className="h-6 w-6" /> Competência de marca
          </h1>
          <p className="text-sm text-muted-foreground">
            Quem aprova o gasto não decide mais a marca por padrão: conceda aqui quem tem o
            crivo do marketing por cooperativa (ou globalmente).
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Conceder competência</CardTitle>
            <CardDescription>
              Selecione o responsável e o escopo. Uma nova concessão substitui a anterior no
              mesmo escopo.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div className="space-y-2">
              <Label htmlFor="marca-usuario">Responsável</Label>
              <Select value={userId} onValueChange={setUserId}>
                <SelectTrigger id="marca-usuario">
                  <SelectValue placeholder="Selecione o responsável" />
                </SelectTrigger>
                <SelectContent>
                  {options.map((p) => (
                    <SelectItem key={p.user_id} value={p.user_id}>
                      {rotuloUsuario(p, p.user_id)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="marca-cooperativa">Escopo</Label>
              <Select value={cooperativeId} onValueChange={setCooperativeId}>
                <SelectTrigger id="marca-cooperativa">
                  <SelectValue placeholder="Todas as cooperativas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__global__">Todas as cooperativas (global)</SelectItem>
                  {(cooperatives ?? []).map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={() => grantMutation.mutate()} disabled={!userId || grantMutation.isPending}>
              {grantMutation.isPending ? 'Concedendo...' : 'Conceder'}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Competências concedidas</CardTitle>
          </CardHeader>
          <CardContent>
            <CompetenceTable
              competences={competences}
              isLoading={isLoading}
              profiles={profiles}
              cooperatives={cooperatives}
              onRevoke={(row) => void handleRevoke(row)}
            />
          </CardContent>
        </Card>
      </div>
    </>
  );
}