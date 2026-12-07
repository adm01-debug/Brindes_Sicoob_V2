import { useQuery } from '@tanstack/react-query';
import { Target, TrendingUp, TrendingDown, AlertTriangle, CalendarClock } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { computeGoalProgress, fetchCurrentMonthlyGoal, salesGoalsQueryKey, type GoalProgress } from '@/services/sicoob/salesGoalService';

export function GoalProgressBody({ progress }: { progress: GoalProgress }) {
  const { goal, percent, remaining, daysLeft, elapsedPercent, behindPace } = progress;
  const achieved = Boolean(goal.is_achieved) || percent >= 100;
  const showAlert = [behindPace, !achieved].every(Boolean);
  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Realizado</p>
          <p className="font-display text-2xl font-bold text-sicoob-green-dark">{formatCurrency(Number(goal.current_value))}</p>
        </div>
        <div className="text-right">
          <p className="text-sm text-muted-foreground">Meta</p>
          <p className="font-medium">{formatCurrency(Number(goal.target_value))}</p>
        </div>
      </div>
      <Progress value={percent} className="h-2" aria-label={`Meta mensal ${percent}% atingida`} />
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={achieved ? 'default' : behindPace ? 'destructive' : 'secondary'} className="gap-1">
          {achieved ? <TrendingUp className="h-3 w-3" /> : behindPace ? <TrendingDown className="h-3 w-3" /> : <Target className="h-3 w-3" />}
          {percent}% da meta
        </Badge>
        <Badge variant="outline" className="gap-1">
          <CalendarClock className="h-3 w-3" /> {daysLeft} dia{daysLeft === 1 ? '' : 's'} restante{daysLeft === 1 ? '' : 's'}
        </Badge>
        {achieved ? null : <span className="text-xs text-muted-foreground">Faltam {formatCurrency(remaining)}</span>}
      </div>
      {showAlert ? (
        <p className={cn('flex items-start gap-2 rounded-md bg-destructive/10 p-2 text-xs text-destructive')}>
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Ritmo abaixo do necessário: {elapsedPercent}% do mês decorrido e {percent}% da meta alcançada.
        </p>
      ) : null}
    </div>
  );
}

/** Card de meta mensal do vendedor logado, no dashboard dele. */
export function MonthlyGoalCard() {
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const { data, isLoading } = useQuery({
    queryKey: salesGoalsQueryKey(userId),
    queryFn: () => fetchCurrentMonthlyGoal(userId),
    enabled: Boolean(userId),
  });

  return (
    <Card className="border-[1.5px]">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Target className="h-5 w-5 text-sicoob-green" /> Minha Meta do Mês
        </CardTitle>
        <CardDescription>Acompanhe o quanto falta para bater a meta.</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? <Skeleton className="h-32 w-full" /> : data ? <GoalProgressBody progress={computeGoalProgress(data)} /> : (
          <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma meta definida para este mês.</p>
        )}
      </CardContent>
    </Card>
  );
}

export default MonthlyGoalCard;