import { Bell, CheckCheck, Info, ShieldAlert, ShoppingCart } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useOrderNotifications,
  useUnreadNotificationsCount,
} from "@/hooks/orders/useOrderNotifications";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Alertas gravados em `notifications` (status de pedido e segurança) — a outra metade da
 * central, que `workspace_notifications` não cobre. Leitura e marcação passam pelas RPCs
 * `get_unread_count`, `mark_notification_read` e `mark_all_notifications_read`.
 */
function iconeDaCategoria(categoria: string | null) {
  if (categoria === "status") return <Info className="h-5 w-5 text-primary" />;
  if (categoria === "order") return <ShoppingCart className="h-5 w-5 text-blue-500" />;
  if (categoria === "security") return <ShieldAlert className="h-5 w-5 text-destructive" />;
  return <Bell className="h-5 w-5 text-warning" />;
}

export function SystemAlertsSection() {
  const navigate = useNavigate();
  const { data: alertas, isLoading } = useOrderNotifications();
  const { data: naoLidas = 0 } = useUnreadNotificationsCount();
  const marcarUma = useMarkNotificationRead();
  const marcarTodas = useMarkAllNotificationsRead();

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold">Alertas do sistema</h2>
          {naoLidas > 0 && <Badge variant="default">{naoLidas} não lidas</Badge>}
        </div>
        <Button
          variant="outline"
          size="sm"
          className="gap-2"
          disabled={naoLidas === 0 || marcarTodas.isPending}
          onClick={() => marcarTodas.mutate()}
        >
          <CheckCheck className="h-4 w-4" /> Marcar alertas como lidos
        </Button>
      </div>

      {isLoading ? (
        <Skeleton className="h-24 w-full rounded-xl" />
      ) : !alertas?.length ? (
        <div className="py-10 text-center bg-card rounded-2xl border border-dashed border-border/60">
          <Bell className="h-8 w-8 mx-auto text-muted-foreground/20 mb-2" />
          <p className="text-sm text-muted-foreground">Nenhum alerta de pedido ou segurança no momento.</p>
        </div>
      ) : (
        alertas.map((alerta) => (
          <div
            key={alerta.id}
            className={`p-4 rounded-xl border flex gap-4 items-start ${alerta.is_read ? "bg-background border-border/40 opacity-70" : "bg-primary/5 border-primary/20 shadow-sm"}`}
          >
            <div className="mt-1">{iconeDaCategoria(alerta.category)}</div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="text-sm font-bold truncate">{alerta.title}</h3>
                {!alerta.is_read && <Badge variant="default" className="h-2 w-2 p-0 rounded-full" />}
              </div>
              <p className="text-xs text-muted-foreground mb-2 line-clamp-2">{alerta.message}</p>
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-muted-foreground">
                  {alerta.created_at
                    ? formatDistanceToNow(new Date(alerta.created_at), { addSuffix: true, locale: ptBR })
                    : ""}
                </span>
                <div className="flex items-center gap-2">
                  {!alerta.is_read && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-[10px]"
                      disabled={marcarUma.isPending}
                      onClick={() => marcarUma.mutate(alerta.id)}
                    >
                      Marcar como lida
                    </Button>
                  )}
                  {alerta.action_url && (
                    <Button variant="secondary" size="sm" className="h-7 text-[10px]" onClick={() => navigate(alerta.action_url as string)}>
                      Ver Detalhes
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))
      )}
    </section>
  );
}
