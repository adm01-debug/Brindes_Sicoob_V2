import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertTriangle, BellRing } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import {
  DEFAULT_MANAGER_NOTIFICATION_CONFIG,
  managerNotificationConfigService,
  validateSlackWebhookUrl,
  type ManagerNotificationConfig,
} from '@/services/sicoob/managerNotificationConfigService';

export const MANAGER_NOTIFICATION_CONFIG_QUERY_KEY = 'manager-notification-config';

type LinhaDeCanalProps = {
  titulo: string;
  descricao: string;
  ativo: boolean;
  disabled: boolean;
  onChange: (ativo: boolean) => void;
};

function LinhaDeCanal({ titulo, descricao, ativo, disabled, onChange }: LinhaDeCanalProps) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="space-y-0.5">
        <Label>{titulo}</Label>
        <p className="text-xs text-muted-foreground">{descricao}</p>
      </div>
      <Switch checked={ativo} onCheckedChange={onChange} disabled={disabled} aria-label={titulo} />
    </div>
  );
}

type CampoWebhookProps = {
  valor: string;
  erro: string | null;
  disabled: boolean;
  onChange: (valor: string) => void;
};

function CampoWebhookSlack({ valor, erro, disabled, onChange }: CampoWebhookProps) {
  return (
    <div className="space-y-2 border-t pt-2">
      <Label className="text-xs" htmlFor="slack-webhook-url">Webhook URL (Slack)</Label>
      <Input
        id="slack-webhook-url"
        value={valor}
        onChange={(evento) => onChange(evento.target.value)}
        placeholder="https://hooks.slack.com/services/..."
        className="h-9 text-xs"
        disabled={disabled}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? 'slack-webhook-url-erro' : undefined}
      />
      {erro ? (
        <p id="slack-webhook-url-erro" className="flex items-center gap-1 text-[11px] text-destructive">
          <AlertTriangle className="h-3 w-3" />
          {erro}
        </p>
      ) : (
        <p className="text-[10px] italic text-muted-foreground">
          Use webhooks de entrada do Slack para disparar mensagens em canais específicos.
        </p>
      )}
    </div>
  );
}

type FormularioProps = {
  inicial: ManagerNotificationConfig;
  salvando: boolean;
  onSalvar: (config: ManagerNotificationConfig) => void;
};

function FormularioDeCanais({ inicial, salvando, onSalvar }: FormularioProps) {
  const [emailEnabled, setEmailEnabled] = useState(inicial.emailEnabled);
  const [slackEnabled, setSlackEnabled] = useState(inicial.slackEnabled);
  const [slackWebhookUrl, setSlackWebhookUrl] = useState(inicial.slackWebhookUrl ?? '');
  const [erroUrl, setErroUrl] = useState<string | null>(null);

  const submit = () => {
    const erro = validateSlackWebhookUrl(slackWebhookUrl);
    setErroUrl(erro);
    if (erro) return;
    onSalvar({ emailEnabled, slackEnabled, slackWebhookUrl });
  };

  return (
    <div className="space-y-6">
      <LinhaDeCanal
        titulo="Alertas via E-mail"
        descricao="Receba um e-mail imediato quando um pedido exceder a alçada."
        ativo={emailEnabled}
        disabled={salvando}
        onChange={setEmailEnabled}
      />
      <LinhaDeCanal
        titulo="Integração com Slack"
        descricao="Envie alertas automáticos para um canal do Slack."
        ativo={slackEnabled}
        disabled={salvando}
        onChange={setSlackEnabled}
      />
      <CampoWebhookSlack
        valor={slackWebhookUrl}
        erro={erroUrl}
        disabled={salvando}
        onChange={setSlackWebhookUrl}
      />
      <Button onClick={submit} disabled={salvando} className="bg-sicoob-green hover:bg-sicoob-green-dark text-white">
        {salvando ? 'Salvando...' : 'Salvar preferências'}
      </Button>
    </div>
  );
}

function SkeletonDeCanais() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
    </div>
  );
}

function useCanaisDoGestor() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id ?? null;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: [MANAGER_NOTIFICATION_CONFIG_QUERY_KEY, userId],
    enabled: userId !== null,
    queryFn: () => {
      if (!userId) throw new Error('Usuário não autenticado');
      return managerNotificationConfigService.getConfig(userId);
    },
  });

  const salvar = useMutation({
    mutationFn: (config: ManagerNotificationConfig) => {
      if (!userId) throw new Error('Usuário não autenticado');
      return managerNotificationConfigService.saveConfig(userId, config);
    },
    onSuccess: () => {
      toast.success('Preferências de notificação salvas.');
      queryClient.invalidateQueries({ queryKey: [MANAGER_NOTIFICATION_CONFIG_QUERY_KEY, userId] });
    },
    onError: (erro: Error) => toast.error(erro.message || 'Não foi possível salvar as preferências.'),
  });

  return { consulta: { data, isLoading, isError, refetch }, salvar };
}

export function ManagerNotificationChannelsCard() {
  const { consulta, salvar } = useCanaisDoGestor();
  const { data, isLoading, isError, refetch } = consulta;

  return (
    <Card className="border-[1.5px]">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BellRing className="h-5 w-5 text-sicoob-green" />
          Canais de Notificação
        </CardTitle>
        <CardDescription>Escolha onde deseja ser alertado sobre pedidos que aguardam sua aprovação.</CardDescription>
      </CardHeader>
      <CardContent>
        {isError ? (
          <div className="space-y-3 py-6 text-center">
            <p className="text-sm text-destructive">Não foi possível ler suas preferências de notificação.</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>Tentar de novo</Button>
          </div>
        ) : isLoading ? (
          <SkeletonDeCanais />
        ) : (
          <FormularioDeCanais
            key={`${data?.emailEnabled}-${data?.slackEnabled}-${data?.slackWebhookUrl ?? ''}`}
            inicial={data ?? DEFAULT_MANAGER_NOTIFICATION_CONFIG}
            salvando={salvar.isPending}
            onSalvar={salvar.mutate}
          />
        )}
      </CardContent>
    </Card>
  );
}
