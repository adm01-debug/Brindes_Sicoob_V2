import { PageSEO } from "@/components/seo/PageSEO";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CanaisTab } from "./notificacoes/CanaisTab";
import { ModelosTab } from "./notificacoes/ModelosTab";

export default function AdminNotificacoesPage() {
  return (
    <div className="container mx-auto max-w-5xl space-y-6 py-6">
      <PageSEO title="Hub de notificações" description="Canais de entrega e modelos de texto das notificações" />
      <div>
        <h1 className="text-2xl font-bold">Hub de notificações</h1>
        <p className="text-muted-foreground">Canais de entrega e modelos de texto das notificações.</p>
      </div>
      <Tabs defaultValue="canais">
        <TabsList>
          <TabsTrigger value="canais">Canais</TabsTrigger>
          <TabsTrigger value="modelos">Modelos</TabsTrigger>
        </TabsList>
        <TabsContent value="canais">
          <CanaisTab />
        </TabsContent>
        <TabsContent value="modelos">
          <ModelosTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
