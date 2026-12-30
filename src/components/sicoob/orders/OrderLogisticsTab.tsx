import { useEffect, useRef, useState, type ChangeEvent, type RefObject } from 'react';
import { Calendar, Camera, Info, Loader2, Package, Plus, Truck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useSicoobShipment, useUpdateSicoobShipment } from '@/hooks/sicoob/useSicoobFulfillment';
import type { OrderStatus } from '@/types/sicoob/orders';
import { sicoobDocumentIngestService } from '@/services/sicoob/documentIngestService';
import { OrderDeliveryDetailsCard } from '@/components/sicoob/orders/OrderDeliveryDetailsCard';
import { OrderDestinationDistributionCard } from '@/components/sicoob/orders/OrderDestinationDistributionCard';
import { OrderReceiptCard } from '@/components/sicoob/orders/OrderReceiptCard';

interface OrderLogisticsTabProps {
  orderId: string;
  orderStatus: OrderStatus;
  canManage: boolean;
  cooperativeId?: string | null;
}

const DELIVERY_IMAGE_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function useDeliveryPhoto(path: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    if (!path) { setUrl(null); return undefined; }
    void supabase.storage.from("sicoob-order-documents").createSignedUrl(path, 10 * 60).then(({ data, error }) => {
      if (active && !error) setUrl(data.signedUrl);
    });
    return () => { active = false; };
  }, [path]);
  return url;
}

// `estimated_delivery` é uma data sem hora (YYYY-MM-DD): formatar em UTC para não voltar um dia no Brasil.
function formatForecast(value: string | null | undefined): string {
  if (!value) return "N/A";
  const date = new Date(`${value}T00:00:00Z`);
  // Ano com mais de quatro dígitos gera data inválida, e `format` lançaria no render.
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" }).format(date);
}

const FORECAST_MIN = "2000-01-01";
const FORECAST_MAX = "9999-12-31";

function forecastError(value: string, incomplete: boolean): string | null {
  if (incomplete) return "Data incompleta ou inválida. Corrija para confirmar o rastreio.";
  if (!value || (/^\d{4}-\d{2}-\d{2}$/.test(value) && value >= FORECAST_MIN)) return null;
  return "Informe o ano com quatro dígitos, a partir de 2000.";
}

function useShipmentForm(shipment: ReturnType<typeof useSicoobShipment>["data"]) {
  const [trackingCode, setTrackingCode] = useState("");
  const [carrier, setCarrier] = useState("");
  const [estimatedDelivery, setEstimatedDelivery] = useState("");
  const [incompleteDate, setIncompleteDate] = useState(false);
  useEffect(() => { setTrackingCode(shipment?.tracking_code || ""); setCarrier(shipment?.carrier_name || ""); setEstimatedDelivery(shipment?.estimated_delivery || ""); setIncompleteDate(false); }, [shipment]);
  // Data pela metade ou inexistente chega como value="" (às vezes sem `change`): só `badInput` a revela.
  const readEstimatedDelivery = (input: HTMLInputElement) => { setEstimatedDelivery(input.value); setIncompleteDate(input.validity.badInput); };
  return { trackingCode, setTrackingCode, carrier, setCarrier, estimatedDelivery, incompleteDate, readEstimatedDelivery, savedEstimatedDelivery: shipment?.estimated_delivery ?? null };
}

interface LogisticsActionsContext {
  orderId: string;
  orderStatus: OrderStatus;
  canManageTracking: boolean;
  canConfirmDelivery: boolean;
  form: ReturnType<typeof useShipmentForm>;
  updateShipment: ReturnType<typeof useUpdateSicoobShipment>;
}

function useLogisticsActions(context: LogisticsActionsContext) {
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const queryClient = useQueryClient();
  const updateTracking = async () => {
    if (!context.canManageTracking) return;
    try {
      await context.updateShipment.mutateAsync({ orderId: context.orderId, expectedOrderStatus: context.orderStatus, carrierName: context.form.carrier, trackingCode: context.form.trackingCode, estimatedDelivery: context.form.estimatedDelivery || undefined });
      // O relatório de logística não refaz a busca ao montar (`refetchOnMount: false`): descartar o cache dele.
      queryClient.removeQueries({ queryKey: ['sicoob-logistics'] });
      toast.success("Rastreio salvo e pedido encaminhado para logística.");
    } catch (error) { toast.error("Não foi possível salvar o rastreio.", { description: error instanceof Error ? error.message : undefined }); }
  };
  const uploadPhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    if (!context.canConfirmDelivery) { event.target.value = ""; return; }
    const file = event.target.files?.[0];
    if (!file) return;
    if (!DELIVERY_IMAGE_EXTENSIONS[file.type]) { toast.error("Envie o comprovante em JPEG, PNG ou WebP."); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error("O comprovante deve ter no máximo 5 MB."); return; }
    setIsUploadingPhoto(true);
    try {
      const document = await sicoobDocumentIngestService.ingest(context.orderId, "delivery_proof", file);
      await context.updateShipment.mutateAsync({ orderId: context.orderId, expectedOrderStatus: context.orderStatus, deliveryPhotoPath: document.path });
      toast.success("Comprovante enviado e entrega concluída.");
    } catch (error) { toast.error("Não foi possível registrar o comprovante.", { description: error instanceof Error ? error.message : undefined }); }
    finally { setIsUploadingPhoto(false); event.target.value = ""; }
  };
  return { isUploadingPhoto, updateTracking, uploadPhoto };
}

function LogisticsInfo() {
  return <div className="bg-info/10 border border-info/20 p-4 rounded-xl flex items-start gap-3"><Info className="h-5 w-5 text-foreground mt-0.5" /><div className="space-y-1"><p className="text-xs font-bold text-foreground">Gestão de fluxo logístico</p><p className="text-[10px] text-foreground leading-relaxed">O rastreio move o pedido da separação para o trânsito. O comprovante privado confirma a entrega; pedidos legados em logística continuam aceitos.</p></div></div>;
}

function ShipmentSummary({ shipment }: { shipment: ReturnType<typeof useSicoobShipment>["data"] }) {
  const forecast = formatForecast(shipment?.estimated_delivery);
  return <div className="grid grid-cols-1 md:grid-cols-3 gap-4"><Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium flex items-center gap-2"><Truck className="h-4 w-4 text-muted-foreground" />Transportadora</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold">{shipment?.carrier_name || "Não informada"}</p></CardContent></Card><Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium flex items-center gap-2"><Package className="h-4 w-4 text-muted-foreground" />Código de rastreio</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold font-mono">{shipment?.tracking_code || "---"}</p></CardContent></Card><Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium flex items-center gap-2"><Calendar className="h-4 w-4 text-muted-foreground" />Previsão de entrega</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold">{forecast}</p></CardContent></Card></div>;
}

function ShipmentLoadError({ onRetry }: { onRetry: () => void }) {
  return <div className="space-y-3 py-6"><p className="text-sm text-destructive">Não foi possível carregar a remessa deste pedido.</p><Button variant="outline" size="sm" onClick={onRetry}>Tentar novamente</Button></div>;
}

function TrackingCard({ form, canManage, pending, onSave }: { form: ReturnType<typeof useShipmentForm>; canManage: boolean; pending: boolean; onSave: () => void }) {
  const dateError = forecastError(form.estimatedDelivery, form.incompleteDate);
  const disabled = !canManage || pending || !form.trackingCode.trim() || !form.carrier.trim() || Boolean(dateError);
  // O banco mantém a data salva quando o envio vai vazio: avisar em vez de sugerir que ela foi apagada.
  const forecastHint = dateError ?? (form.savedEstimatedDelivery && !form.estimatedDelivery
    ? `A previsão salva (${formatForecast(form.savedEstimatedDelivery)}) não pode ser apagada, só trocada. Ao confirmar, ela é mantida.`
    : "Salva junto com transportadora e rastreio.");
  return <Card><CardHeader><CardTitle className="text-lg">Atualizar informações de rastreio</CardTitle></CardHeader><CardContent className="space-y-4"><div className="grid grid-cols-1 md:grid-cols-3 gap-4"><div className="space-y-2"><Label htmlFor="carrier">Transportadora</Label><Input id="carrier" placeholder="Ex.: Braspress, Correios" value={form.carrier} onChange={event => form.setCarrier(event.target.value)} disabled={!canManage} /></div><div className="space-y-2"><Label htmlFor="tracking">Código de rastreio</Label><Input id="tracking" placeholder="Código de rastreamento" value={form.trackingCode} onChange={event => form.setTrackingCode(event.target.value)} disabled={!canManage} /></div><div className="space-y-2"><Label htmlFor="estimated-delivery">Previsão de entrega</Label><Input id="estimated-delivery" type="date" min={FORECAST_MIN} max={FORECAST_MAX} value={form.estimatedDelivery} onChange={event => form.readEstimatedDelivery(event.currentTarget)} onKeyUp={event => form.readEstimatedDelivery(event.currentTarget)} onBlur={event => form.readEstimatedDelivery(event.currentTarget)} disabled={!canManage} aria-invalid={Boolean(dateError)} aria-describedby="estimated-delivery-hint" /><p id="estimated-delivery-hint" className={dateError ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>{forecastHint}</p></div></div><Button className="bg-sicoob-green hover:bg-sicoob-green-dark text-white" onClick={onSave} disabled={disabled}>{pending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Salvando...</> : "Confirmar rastreio"}</Button></CardContent></Card>;
}

function DeliveryProofCard({ url, canUpload, uploading, inputRef, onUpload }: { url: string | null; canUpload: boolean; uploading: boolean; inputRef: RefObject<HTMLInputElement>; onUpload: (event: ChangeEvent<HTMLInputElement>) => void }) {
  const openPicker = () => inputRef.current?.click();
  return <Card><CardHeader><CardTitle className="text-lg flex items-center gap-2"><Camera className="h-5 w-5" />Comprovante de entrega</CardTitle></CardHeader><CardContent><div className="flex flex-col items-center justify-center p-6 border-2 border-dashed rounded-lg bg-muted/30">{url ? <div className="space-y-4 text-center"><img src={url} alt="Comprovante de entrega" className="max-w-xs rounded-lg border shadow-sm mx-auto" /><Button variant="outline" size="sm" onClick={openPicker} disabled={!canUpload || uploading}>Alterar comprovante</Button></div> : <div className="text-center space-y-3"><div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto"><Camera className="h-6 w-6 text-primary" /></div><div className="space-y-1"><p className="text-sm font-medium">Nenhum comprovante enviado</p><p className="text-xs text-muted-foreground">Envie uma imagem de até 5 MB quando o pedido estiver em trânsito.</p></div><Button onClick={openPicker} disabled={!canUpload || uploading}>{uploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Plus className="h-4 w-4 mr-2" />}Enviar comprovante</Button></div>}<input type="file" ref={inputRef} className="hidden" accept="image/jpeg,image/png,image/webp" onChange={onUpload} /></div></CardContent></Card>;
}

export function OrderLogisticsTab({ orderId, orderStatus, canManage, cooperativeId }: OrderLogisticsTabProps) {
  const { data: shipment, isLoading, isLoadingError, refetch } = useSicoobShipment(orderId);
  const updateShipment = useUpdateSicoobShipment();
  const form = useShipmentForm(shipment);
  const deliveryPhotoUrl = useDeliveryPhoto(shipment?.delivery_photo_path);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canManageTracking = canManage && ['in_separation', 'in_transit', 'logistic'].includes(orderStatus);
  const canConfirmDelivery = canManage && (orderStatus === 'in_transit' || orderStatus === 'logistic');
  const actions = useLogisticsActions({ orderId, orderStatus, canManageTracking, canConfirmDelivery, form, updateShipment });

  if (isLoading) return <div className="p-8 text-center">Carregando dados logísticos...</div>;

  return (
    <div className="space-y-6">
      <LogisticsInfo />
      {isLoadingError ? <ShipmentLoadError onRetry={() => void refetch()} /> : (
        <>
          <ShipmentSummary shipment={shipment} />
          <TrackingCard form={form} canManage={canManageTracking} pending={updateShipment.isPending} onSave={actions.updateTracking} />
          <DeliveryProofCard url={deliveryPhotoUrl} canUpload={canConfirmDelivery} uploading={actions.isUploadingPhoto} inputRef={fileInputRef} onUpload={actions.uploadPhoto} />
        </>
      )}
      <OrderReceiptCard orderId={orderId} orderStatus={orderStatus} canManage={canManage} />
      <OrderDeliveryDetailsCard orderId={orderId} canManage={canManage} />
      <OrderDestinationDistributionCard orderId={orderId} orderStatus={orderStatus} cooperativeId={cooperativeId ?? null} canManage={canManage} />
    </div>
  );
}
