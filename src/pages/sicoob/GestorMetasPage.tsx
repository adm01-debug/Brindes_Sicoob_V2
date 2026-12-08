import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Target, Save, Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/EmptyState';
import { useToast } from '@/hooks/use-toast';
import { formatCurrency } from '@/lib/format';
import { GoalProgressBody } from '@/components/sicoob/MonthlyGoalCard';
import {
  computeGoalProgress,
  fetchMonthlyGoalsFor,
  upsertMonthlyGoal,
  salesGoalsMonthKey,
} from '@/services/sicoob/salesGoalService';
import { supabase } from '@/integrations/supabase/client';

interface TeamMember { id: string; name: string }

function useTeamMembers() {
  return useQuery({
    queryKey: ['sales-goals', 'team-members'],
    queryFn: async (): Promise<TeamMember[]> => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .order('full_name', { ascending: true })
        .limit(500);
      if (error) throw error;
      return (data ?? []).map((row) => ({
        id: row.id,
        name: row.full_name || row.email || row.id,
      }));
    },
  });
}

function GoalRow({ userId, name, month }: { userId: string; name: string; month: Date }) {
  const monthKey = month.toISOString().slice(0, 10);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: goals } = useQuery({
    queryKey: salesGoalsMonthKey(monthKey),
    queryFn: () => fetchMonthlyGoalsFor(month),
  });
  const goal = useMemo(
    () => goals?.find((row) => row.user_id === userId) ?? null,
    [goals, userId],
  );
  const [value, setValue] = useState<string>('');

  const mutation = useMutation({
    mutationFn: (targetValue: number) => upsertMonthlyGoal({ userId, targetValue, month }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: salesGoalsMonthKey(monthKey) });
      void queryClient.invalidateQueries({ queryKey: ['sales-goals', 'month', userId] });
      toast({ title: 'Meta salva', description: `Meta de ${name} atualizada.` });
    },
    onError: (error: Error) => toast({ title: 'Não foi possível salvar', description: error.message, variant: 'destructive' }),
  });

  const effectiveValue = value !== '' ? Number(value) : Number(goal?.target_value ?? 0);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{name}</CardTitle>
        <CardDescription>
          {goal ? `Meta atual: ${formatCurrency(Number(goal.target_value))}` : 'Sem meta definida neste mês'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {goal ? <GoalProgressBody progress={computeGoalProgress(goal)} /> : null}
        <div className="flex items-end gap-2">
          <div className="flex-1 space-y-1">
            <Label htmlFor={`goal-${userId}`}>Meta do mês (R$)</Label>
            <Input
              id={`goal-${userId}`}
              type="number"
              min={0}
              step="100"
              placeholder={goal ? String(goal.target_value) : '0'}
              value={value}
              onChange={(event) => setValue(event.target.value)}
            />
          </div>
          <Button
            onClick={() => mutation.mutate(effectiveValue)}
            disabled={mutation.isPending || effectiveValue <= 0}
          >
            {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span className="ml-2">Salvar</span>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function GestorMetasPage() {
  const now = new Date();
  const [monthOffset, setMonthOffset] = useState(0);
  const month = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const { data: members, isLoading } = useTeamMembers();

  return (
    <div className="container mx-auto animate-fade-in space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 font-display text-3xl font-bold tracking-tight text-sicoob-green-dark">
            <Target className="h-7 w-7" /> Metas de Vendas
          </h1>
          <p className="italic text-muted-foreground">Defina e acompanhe a meta mensal de cada vendedor.</p>
        </div>
        <Select value={String(monthOffset)} onValueChange={(value) => setMonthOffset(Number(value))}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="-1">Mês anterior</SelectItem>
            <SelectItem value="0">Mês atual</SelectItem>
            <SelectItem value="1">Próximo mês</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((key) => <Skeleton key={key} className="h-56 w-full" />)}
        </div>
      ) : !members?.length ? (
        <EmptyState
          variant="generic"
          title="Nenhum usuário encontrado"
          description="Cadastre vendedores para definir metas individuais."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {members.map((member) => (
            <GoalRow key={member.id} userId={member.id} name={member.name} month={month} />
          ))}
        </div>
      )}
    </div>
  );
}