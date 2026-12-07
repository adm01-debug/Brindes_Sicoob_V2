import { Truck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MultiLevelTracker } from './MultiLevelTracker';
import { ORDER_STATUS_FLOW, ORDER_STATUS_LABELS } from '@/constants/orders';

interface OrderTrackingTimelineProps {
  orderId: string;
  status: string;
}

interface TrackingStep {
  id: string;
  label: string;
  status: 'pending' | 'current' | 'completed' | 'failed';
}

/** Fluxo operacional real do pedido (`ORDER_STATUS_FLOW` sem o estado terminal de cancelamento). */
const TRACKING_STATUSES = ORDER_STATUS_FLOW.filter((flowStatus) => flowStatus !== 'cancelado');

export function OrderTrackingTimeline({ status }: OrderTrackingTimelineProps) {
  const currentStepIndex =
    status === 'cancelado'
      ? -1
      : TRACKING_STATUSES.indexOf(status as (typeof TRACKING_STATUSES)[number]);

  const steps: TrackingStep[] = TRACKING_STATUSES.map((flowStatus, index) => ({
    id: flowStatus,
    label: ORDER_STATUS_LABELS[flowStatus],
    status: index < currentStepIndex ? 'completed' : index === currentStepIndex ? 'current' : 'pending',
  }));

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Truck className="h-4 w-4" /> Status de Rastreamento
        </CardTitle>
      </CardHeader>
      <CardContent>
        <MultiLevelTracker steps={steps} />
      </CardContent>
    </Card>
  );
}
