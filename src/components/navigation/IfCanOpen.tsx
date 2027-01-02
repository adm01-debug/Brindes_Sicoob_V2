import type { ReactNode } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { canNavigateTo } from '@/lib/navigation/restricted-routes';

/** Só oferece o atalho a quem pode abrir o destino; a rota e o banco continuam decidindo o acesso. */
export function IfCanOpen({ to, fallback = null, children }: { to: string; fallback?: ReactNode; children: ReactNode }) {
  const auth = useAuth();
  return canNavigateTo(to, auth) ? <>{children}</> : <>{fallback}</>;
}
