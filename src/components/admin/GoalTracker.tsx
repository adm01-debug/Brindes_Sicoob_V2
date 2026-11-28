import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { useState } from 'react';
import { Target, TrendingUp, Pencil, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DEFAULT_MONTHLY_GOAL,
  parseGoalAmount,
  useMonthlySalesGoal,
} from '@/hooks/useMonthlySalesGoal';

async function fetchGoalStats() {
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const { data: orders } = await supabase
    // rls-allow: indicador administrativo; RLS aplica papel e organização
    .from('orders')
    .select('total')
    .gte('created_at', startOfMonth.toISOString());
  const { data: setting } = await supabase
    .from('admin_settings')
    .select('value')
    .eq('key', 'monthly_sales_goal')
    .maybeSingle();
  const currentSales = orders?.reduce((sum, order) => sum + (order.total || 0), 0) || 0;
  const goal = parseGoalAmount(setting?.value) ?? DEFAULT_MONTHLY_GOAL;
  return { currentSales, goal };
}

export function GoalTracker() {
  const { saving, save } = useMonthlySalesGoal();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const { data: stats } = useQuery({
    queryKey: ['admin_goal_tracker'],
    queryFn: fetchGoalStats,
  });

  if (!stats) return null;

  const percentage = Math.min(100, (stats.currentSales / stats.goal) * 100);

  return (
    <Card className="border-border/50">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <Target className="h-3 w-3" /> Meta Mensal de Vendas
          {!editing && (
            <Button
              variant="ghost"
              size="icon"
              className="ml-auto h-6 w-6"
              aria-label="Definir meta mensal"
              onClick={() => {
                setDraft(String(stats.goal));
                setEditing(true);
              }}
            >
              <Pencil className="h-3 w-3" />
            </Button>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <div className="mb-1 flex items-end justify-between">
            <span className="font-display text-2xl font-bold">
              R$ {stats.currentSales.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}
            </span>
            <span className="text-[10px] text-muted-foreground">
              Meta: R$ {stats.goal.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}
            </span>
          </div>
          <Progress value={percentage} className="h-2" />
        </div>

        {editing && (
          <div className="flex items-center gap-2">
            <Input
              type="number"
              min={1}
              step={1000}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              aria-label="Nova meta mensal"
              className="h-8 text-sm"
            />
            <Button
              size="icon"
              className="h-8 w-8 shrink-0"
              disabled={saving}
              aria-label="Salvar meta"
              onClick={async () => {
                const ok = await save(Number(draft));
                if (ok) setEditing(false);
              }}
            >
              <Check className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0"
              aria-label="Cancelar"
              onClick={() => setEditing(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}

        <div className="flex items-center gap-2 text-[10px] font-bold text-sicoob-green">
          <TrendingUp className="h-3 w-3" />
          {percentage.toFixed(1)}% atingido
          <span className="ml-1 font-normal text-muted-foreground">
            Faltam R${' '}
            {(stats.goal - stats.currentSales).toLocaleString('pt-BR', {
              maximumFractionDigits: 0,
            })}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
