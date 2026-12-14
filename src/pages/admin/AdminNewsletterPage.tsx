import { useState, useEffect, useMemo } from 'react';
// import { MainLayout } from "@/components/layout/MainLayout";
import { PageSEO } from "@/components/seo/PageSEO";
import { Mail, Trash2, Send, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AdminDataTable, type Column } from "@/components/admin/common/AdminDataTable";
import { ImportExportManager } from "@/components/admin/common/ImportExportManager";
// XLSX will be loaded dynamically when needed
import { logAdminAction } from "@/utils/adminAudit";
import type { Tables, TablesInsert } from "@/integrations/supabase/types";
import { askConfirm } from '@/stores/useConfirmDialogStore';
import { useSystemFeature } from '@/contexts/SystemFeaturesContext';
import { FeatureDisabledPage } from '@/components/common/FeatureDisabledPage';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type NewsletterSubscriber = Tables<"newsletter_subscribers">;
type NewsletterImportRow = Record<string, unknown>;

const readText = (row: NewsletterImportRow, ...keys: string[]): string | undefined => {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
};

export default function AdminNewsletterPage() {
  // ADM-19: "Módulo de captura de newsletter" desligado = área fechada.
  const newsletterLigado = useSystemFeature('feature_marketing_newsletter');
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('newsletter_subscribers')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setSubscribers(data || []);
    } catch (error) {
      console.error("Error fetching subscribers:", error);
      toast.error("Erro ao carregar assinantes da newsletter");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const handleDelete = async (id: string, email: string) => {
    if (!(await askConfirm({ title: 'Excluir assinante?', description: `Você está prestes a excluir ${email}. Esta ação não pode ser desfeita.`, variant: 'destructive', confirmLabel: 'Excluir' }))) return;
    try {
      const { error } = await supabase.from('newsletter_subscribers').delete().eq('id', id);
      if (error) throw error;
      
      await logAdminAction({
        event_type: 'DELETE',
        entity_type: 'newsletter_subscribers',
        entity_id: id,
        metadata: { email }
      });

      toast.success("Assinante excluído com sucesso");
      fetchData();
    } catch (error) {
      console.error("Error deleting subscriber:", error);
      toast.error("Erro ao excluir assinante");
    }
  };

  const handleImport = async (data: NewsletterImportRow[]) => {
    const records: TablesInsert<"newsletter_subscribers">[] = data.map(item => ({
      email: readText(item, "Email", "email") ?? "",
      full_name: readText(item, "Nome Completo", "full_name", "name"),
      source: readText(item, "Origem", "source") ?? "Importação Manual",
      is_active: true
    }));

    const { error } = await supabase.from('newsletter_subscribers').upsert(records, { 
      onConflict: 'email',
      ignoreDuplicates: false 
    });

    if (error) throw error;

    await logAdminAction({
      event_type: 'IMPORT',
      entity_type: 'newsletter_subscribers',
      payload: { count: records.length }
    });

    fetchData();
  };

  const handleExport = async () => {
    try {
      const XLSX = await import('@e965/xlsx');
      const exportData = subscribers.map(s => ({
        'Email': s.email,
        'Nome Completo': s.full_name || '',
        'Data de Inscrição': s.created_at ? new Date(s.created_at).toLocaleDateString('pt-BR') : '',
        'Origem': s.source || 'Geral',
        'Status': s.is_active ? 'Ativo' : 'Inativo'
      }));

      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Assinantes");
      XLSX.writeFile(workbook, `newsletter_subscribers_${new Date().toISOString().split('T')[0]}.xlsx`);

      logAdminAction({
        event_type: 'EXPORT',
        entity_type: 'newsletter_subscribers',
        metadata: { count: exportData.length }
      });
      toast.success("Lista exportada com sucesso");
    } catch (error) {
      console.error("Error exporting newsletter:", error);
      toast.error("Erro ao carregar módulo de exportação");
    }
  };

  const [sendOpen, setSendOpen] = useState(false);
  const [sendSubject, setSendSubject] = useState('');
  const [sendMessage, setSendMessage] = useState('');
  const [sending, setSending] = useState(false);
  const activeCount = useMemo(() => subscribers.filter((s) => s.is_active).length, [subscribers]);
  const subjectInvalid = sendSubject.trim().length < 3;
  const messageInvalid = sendMessage.trim().length < 10;

  const avisarResultado = (sent: number, failed: number, remaining: number) => {
    if (failed > 0) {
      toast.warning(`${sent} e-mail(s) enviados, ${failed} falharam`, {
        description: 'Os destinatarios que falharam continuam na lista; rode o disparo de novo para eles.',
      });
      return;
    }
    toast.success(`${sent} e-mail(s) enviados`, {
      description: remaining > 0
        ? `Ainda restam ${remaining} assinantes ativos: rode o disparo novamente para alcancar o resto.`
        : 'Lista completa alcancada.',
    });
  };

  const enviarNewsletter = async (assunto: string, mensagem: string) => {
    const { data, error } = await supabase.functions.invoke('send-newsletter', {
      body: { subject: assunto, message: mensagem, batchSize: 200 },
    });
    if (error) throw error;
    const result = data as { sent?: number; failed?: number; remaining?: number; error?: string } | null;
    if (result?.error) throw new Error(result.error);
    const sent = result?.sent ?? 0;
    const failed = result?.failed ?? 0;
    const remaining = result?.remaining ?? 0;
    await logAdminAction({
      event_type: 'NEWSLETTER_SEND',
      entity_type: 'newsletter_subscribers',
      metadata: { subject: assunto, sent, failed, remaining },
    });
    avisarResultado(sent, failed, remaining);
  };

  const handleSendNewsletter = async () => {
    if (sending) return;
    if (subjectInvalid || messageInvalid) {
      toast.error('Preencha o assunto (min. 3) e a mensagem (min. 10 caracteres)');
      return;
    }
    if (!(await askConfirm({
      title: 'Disparar newsletter?',
      description: `O e-mail sera enviado agora para ate ${Math.min(activeCount, 200)} assinantes ativos. Esta acao nao pode ser desfeita.`,
      confirmLabel: 'Enviar agora',
    }))) return;

    setSending(true);
    try {
      await enviarNewsletter(sendSubject.trim(), sendMessage.trim());
      setSendOpen(false);
      setSendSubject('');
      setSendMessage('');
    } catch (err) {
      console.error('Error sending newsletter:', err);
      toast.error('Erro ao disparar a newsletter', {
        description: err instanceof Error ? err.message : 'Verifique se a funcao send-newsletter esta publicada.',
      });
    } finally {
      setSending(false);
    }
  };

  const columns: Column<NewsletterSubscriber>[] = [
    { 
      header: "Email", 
      accessorKey: "email",
      sortable: true
    },
    { 
      header: "Nome Completo", 
      accessorKey: "full_name",
      sortable: true
    },
    { 
      header: "Data de Inscrição", 
      accessorKey: "created_at",
      cell: (row) => row.created_at
        ? new Date(row.created_at).toLocaleDateString('pt-BR')
        : "-",
      sortable: true
    },
    { 
      header: "Origem", 
      accessorKey: "source",
      sortable: true
    },
    { 
      header: "Status", 
      accessorKey: "is_active",
      cell: (row) => (
        <Badge variant={row.is_active ? "default" : "secondary"}>
          {row.is_active ? "Ativo" : "Inativo"}
        </Badge>
      ),
      sortable: true
    },
    {
      header: "Ações",
      accessorKey: "id",
      cell: (row) => (
        <div className="flex justify-end">
          <Button 
            variant="ghost" 
            size="icon" 
            className="text-destructive hover:text-destructive hover:bg-destructive/10" 
            onClick={() => handleDelete(row.id, row.email)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      )
    }
  ];

  if (!newsletterLigado) return <FeatureDisabledPage module="Newsletter" />;

  return (
    <>
      <PageSEO title="Assinantes Newsletter" description="Gerencie a lista de assinantes da newsletter." path="/admin/newsletter" noIndex />
      <div className="w-full max-w-[1920px] mx-auto px-4 py-6 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-primary/10">
              <Mail className="h-8 w-8 text-primary" />
            </div>
            <div>
              <h1 className="font-display text-3xl font-bold tracking-tight">Newsletter</h1>
              <p className="text-muted-foreground">Gerencie a lista de e-mails para envio de novidades e campanhas</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={() => setSendOpen(true)} disabled={activeCount === 0}>
              <Send className="mr-2 h-4 w-4" />
              Enviar campanha
            </Button>
            <ImportExportManager
              entityName="Assinantes"
            onImport={handleImport}
            onExport={handleExport}
            expectedColumns={[
              { key: 'email', label: 'Email', required: true, type: 'email' },
              { key: 'full_name', label: 'Nome Completo', required: false },
              { key: 'source', label: 'Origem', required: false }
            ]}
            templateData={[
              { Email: 'exemplo@sicoob.com.br', 'Nome Completo': 'João Silva', Origem: 'Site Principal' }
            ]}
            />
          </div>
        </div>

        <AdminDataTable
          data={subscribers}
          columns={columns}
          isLoading={isLoading}
          searchPlaceholder="Buscar por email ou nome..."
          searchKey="email"
        />
      </div>

      <Dialog open={sendOpen} onOpenChange={(open) => { if (!sending) setSendOpen(open); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enviar campanha para a lista</DialogTitle>
            <DialogDescription>
              {activeCount} assinante(s) ativo(s). Cada disparo alcanca ate 200 por vez.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="newsletter-subject">Assunto</Label>
              <Input
                id="newsletter-subject"
                value={sendSubject}
                maxLength={120}
                onChange={(event) => setSendSubject(event.target.value)}
                placeholder="Novidades de dezembro"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newsletter-message">Mensagem</Label>
              <Textarea
                id="newsletter-message"
                value={sendMessage}
                maxLength={5000}
                rows={8}
                onChange={(event) => setSendMessage(event.target.value)}
                placeholder={'Escreva o texto da campanha. Linha em branco separa paragrafos.'}
              />
              <p className="text-xs text-muted-foreground">
                Texto puro: o e-mail e montado e escapado no servidor, entao tags HTML aparecem como texto.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSendOpen(false)} disabled={sending}>Cancelar</Button>
            <Button onClick={handleSendNewsletter} disabled={sending || activeCount === 0}>
              {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
              Enviar agora
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
