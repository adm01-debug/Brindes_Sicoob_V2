import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldAlert, Truck } from 'lucide-react';
import { FreightTableEditor } from '@/components/admin/FreightTableEditor';
import { PageSEO } from '@/components/seo/PageSEO';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useAuth } from '@/contexts/AuthContext';

/**
 * PLB-09: a tabela de frete deixou de morar numa aba de "Usuarios". Quem ajusta
 * preco de frete e compras/administracao, nao gestao de acesso.
 */
export default function AdminFretePage() {
  const { isAdmin } = useAuth();
  return (
    <div className="container mx-auto space-y-6 p-4 sm:p-6">
      <PageSEO
        title="Tabela de frete"
        description="Edite a tabela de referencia de frete por metodo e faixa de peso."
        path="/admin/frete"
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Truck className="h-6 w-6 text-primary" /> Tabela de frete
          </h1>
          <p className="text-sm text-muted-foreground">
            O valor salvo aqui e o que o montador de kit usa para estimar o frete do orcamento.
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link to="/admin/usuarios">
            <ArrowLeft className="mr-2 h-4 w-4" /> Voltar para usuarios
          </Link>
        </Button>
      </div>
      {/* Mesmo gate de antes: o editor so aparecia para isAdmin dentro da aba. */}
      {isAdmin ? (
        <FreightTableEditor />
      ) : (
        <Alert variant="destructive" className="border-destructive/20 bg-destructive/5">
          <ShieldAlert className="h-4 w-4" />
          <AlertTitle>Acesso restrito</AlertTitle>
          <AlertDescription>
            A tabela de frete e mantida pela administracao. Peca a um administrador para ajustar.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
