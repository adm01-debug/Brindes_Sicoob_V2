import React, { useState } from 'react';
import { PageSEO } from "@/components/seo/PageSEO";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  FileCode, Shield, CheckCircle2, Search,
  ChevronDown, ChevronRight, Activity, Clock, ShieldAlert, AlertTriangle,
  Wallet, KeyRound
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface AuditEvidence {
  id: string;
  feature: string;
  category: string;
  evidence_path: string;
  evidence_snippet: string;
  acceptance_criterion: string;
  priority: 'P0' | 'P1' | 'P2' | 'P3';
  status: 'validado' | 'pendente' | 'descartado';
  reviewed_at: string | null;
  notes: string | null;
}

const STATUS_LABEL: Record<AuditEvidence['status'], string> = {
  validado: 'Validado',
  pendente: 'Pendente',
  descartado: 'Descartado',
};

const STATUS_CLASS: Record<AuditEvidence['status'], string> = {
  validado: 'bg-green-100 text-green-800',
  pendente: 'bg-yellow-100 text-yellow-800',
  descartado: 'bg-muted text-muted-foreground',
};

const PRIORITY_ORDER: Record<AuditEvidence['priority'], number> = { P0: 0, P1: 1, P2: 2, P3: 3 };

function StatCard({ label, value, className }: { label: string; value: number; className: string }) {
  return (
    <Card className={className}>
      <CardHeader className="p-4 pb-2">
        <CardTitle className="text-xs font-medium uppercase text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0"><div className="text-2xl font-bold">{value}</div></CardContent>
    </Card>
  );
}

function EvidenceRow({ evidence }: { evidence: AuditEvidence }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <React.Fragment key={evidence.id}>
      <TableRow className="cursor-pointer hover:bg-muted/50" onClick={() => setExpanded((v) => !v)}>
        <TableCell>{expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</TableCell>
        <TableCell className="font-medium">{evidence.feature}</TableCell>
        <TableCell><Badge variant="outline" className="text-[10px]">{evidence.category}</Badge></TableCell>
        <TableCell>
          <Badge variant={evidence.priority === 'P0' ? 'destructive' : 'secondary'} className="text-[10px]">
            {evidence.priority}
          </Badge>
        </TableCell>
        <TableCell className="text-right">
          <Badge className={STATUS_CLASS[evidence.status]}>{STATUS_LABEL[evidence.status]}</Badge>
        </TableCell>
      </TableRow>
      {expanded && (
        <TableRow className="bg-muted/20">
          <TableCell colSpan={5} className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase text-muted-foreground">Critério de Aceite</p>
                <p className="text-sm">{evidence.acceptance_criterion}</p>
                {evidence.reviewed_at && (
                  <p className="text-xs text-muted-foreground">
                    Revisado em {format(new Date(evidence.reviewed_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                  </p>
                )}
                {evidence.notes && <p className="text-xs text-muted-foreground">{evidence.notes}</p>}
              </div>
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase text-muted-foreground">Evidência Técnica</p>
                <div className="flex items-center gap-2 text-xs font-mono text-primary mb-1">
                  <FileCode className="h-3.5 w-3.5" /> {evidence.evidence_path}
                </div>
                <code className="text-[10px] bg-background border rounded p-2 block overflow-x-auto whitespace-pre-wrap">
                  {evidence.evidence_snippet}
                </code>
              </div>
            </div>
          </TableCell>
        </TableRow>
      )}
    </React.Fragment>
  );
}

function MatrixPlaceholder() {
  return <div className="flex items-center justify-center p-8 text-muted-foreground">Carregando matriz de evidências...</div>;
}

function MatrixError({ error }: { error: Error }) {
  return (
    <Card className="border-red-200">
      <CardContent className="flex flex-col items-center gap-2 p-8 text-center">
        <AlertTriangle className="h-8 w-8 text-red-600" />
        <p className="font-medium">Não foi possível carregar a matriz de evidências.</p>
        <p className="text-sm text-muted-foreground">{error.message}</p>
      </CardContent>
    </Card>
  );
}

function EvidenceTable({ evidences, emptyLabel }: { evidences: AuditEvidence[]; emptyLabel: string }) {
  return (
    <Card>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10"></TableHead>
              <TableHead>Funcionalidade</TableHead>
              <TableHead>Módulo</TableHead>
              <TableHead>Prioridade</TableHead>
              <TableHead className="text-right">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {evidences.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="p-8 text-center text-muted-foreground">{emptyLabel}</TableCell>
              </TableRow>
            ) : (
              evidences.map((ev) => <EvidenceRow key={ev.id} evidence={ev} />)
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

interface EvidenceStatsProps {
  evidences: AuditEvidence[];
  validated: number;
  pending: number;
  criticalOpen: number;
}

function SearchBar({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex justify-end">
      <div className="relative w-full md:w-72">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Filtrar por módulo ou feature..."
          className="pl-9"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    </div>
  );
}

function EvidenceStats({ evidences, validated, pending, criticalOpen }: EvidenceStatsProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
      <StatCard label="Total Evidências" value={evidences.length} className="bg-primary/5" />
      <StatCard label="Achados Validados" value={validated} className="bg-green-50" />
      <StatCard label="Pendentes" value={pending} className="bg-yellow-50" />
      <StatCard label="Riscos Críticos Abertos" value={criticalOpen} className="bg-red-50" />
    </div>
  );
}

function EvidenceMatrix() {
  const [searchTerm, setSearchTerm] = useState("");

  const { data: evidences = [], isLoading, error } = useQuery({
    queryKey: ["audit-evidence-matrix"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("audit_evidence")
        .select("id, feature, category, evidence_path, evidence_snippet, acceptance_criterion, priority, status, reviewed_at, notes")
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as AuditEvidence[];
    },
  });

  const term = searchTerm.toLowerCase();
  const filtered = evidences
    .filter((ev) => ev.feature.toLowerCase().includes(term) || ev.category.toLowerCase().includes(term))
    .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);

  const validated = evidences.filter((e) => e.status === 'validado').length;
  const pending = evidences.filter((e) => e.status === 'pendente').length;
  const criticalOpen = evidences.filter((e) => e.priority === 'P0' && e.status !== 'validado').length;

  if (isLoading) return <MatrixPlaceholder />;
  if (error) return <MatrixError error={error} />;

  return (
    <div className="space-y-6">
      <SearchBar value={searchTerm} onChange={setSearchTerm} />
      <EvidenceStats evidences={evidences} validated={validated} pending={pending}
        criticalOpen={criticalOpen} />
      <EvidenceTable
        evidences={filtered}
        emptyLabel={evidences.length === 0
          ? 'Nenhuma evidência cadastrada ainda.'
          : 'Nenhuma evidência corresponde ao filtro.'}
      />
    </div>
  );
}

interface RlsDenial {
  id: string;
  created_at: string;
  table_name: string | null;
  operation: string | null;
  error_code: string | null;
  error_message: string | null;
  policy_hint: string | null;
  query_summary: string | null;
}

function NoDenials() {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center space-y-3">
      <CheckCircle2 className="h-10 w-10 text-green-500" />
      <p className="font-medium">Nenhuma violação de RLS registrada recentemente.</p>
      <p className="text-sm text-muted-foreground">A integridade multi-tenant não teve bloqueio novo.</p>
    </div>
  );
}

function DenialCard({ denial }: { denial: RlsDenial }) {
  return (
    <div className="flex gap-4 p-4 border rounded-lg bg-red-50/20 border-red-100 hover:bg-red-50/40 transition-colors">
      <div className="h-10 w-10 rounded-full bg-red-100 flex items-center justify-center shrink-0">
        <ShieldAlert className="h-5 w-5 text-red-600" />
      </div>
      <div className="flex-1 space-y-1">
        <div className="flex items-center justify-between">
          <p className="font-bold text-red-900">Acesso Negado: {denial.table_name || 'Desconhecido'}</p>
          <span className="text-xs text-muted-foreground flex items-center gap-1">
            <Clock className="h-3 w-3" /> {format(new Date(denial.created_at), "HH:mm:ss", { locale: ptBR })}
          </span>
        </div>
        <p className="text-sm text-red-800/80 font-medium">Operação: {denial.operation || 'SELECT'}</p>
        <div className="mt-2 text-xs font-mono bg-white p-2 border border-red-100 rounded overflow-x-auto">
          {JSON.stringify({
            code: denial.error_code,
            message: denial.error_message,
            policy: denial.policy_hint,
            query: denial.query_summary,
          }, null, 2)}
        </div>
      </div>
    </div>
  );
}

function SecurityTimeline() {
  const { data: rlsDenials, isLoading } = useQuery({
    queryKey: ["rls-denials-timeline"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("rls_denial_log")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
    refetchInterval: 30000,
  });

  return (
    <Card className="border-red-200">
      <CardHeader className="bg-red-50/50">
        <CardTitle className="text-red-800 flex items-center gap-2">
          <Activity className="h-5 w-5" /> Timeline Técnica de Violações (RLS)
        </CardTitle>
        <CardDescription>Monitoramento em tempo real de tentativas de acesso bloqueadas pelo banco.</CardDescription>
      </CardHeader>
      <CardContent className="pt-6">
        {isLoading ? (
          <div className="flex items-center justify-center p-8 text-muted-foreground">Carregando telemetria de segurança...</div>
        ) : (rlsDenials?.length ?? 0) === 0 ? (
          <NoDenials />
        ) : (
          <div className="space-y-4">{rlsDenials?.map((denial) => <DenialCard key={denial.id} denial={denial} />)}</div>
        )}
      </CardContent>
    </Card>
  );
}

interface BudgetAuditRow {
  pa_id: string;
  pa_nome: string;
  ano: number;
  mes: number;
  verba_total: number;
  verba_registrada: number;
  verba_calculada_pedidos: number;
  discrepancia: number;
}

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

function BudgetAuditPanel() {
  const { data: rows = [], isLoading, error } = useQuery({
    queryKey: ['sicoob-budget-audit'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sicoob_budget_audit')
        .select('pa_id, pa_nome, ano, mes, verba_total, verba_registrada, verba_calculada_pedidos, discrepancia')
        .order('ano', { ascending: false })
        .order('mes', { ascending: false });
      if (error) throw error;
      return (data ?? []) as BudgetAuditRow[];
    },
  });

  const divergentes = rows.filter((r) => Math.abs(r.discrepancia) > 0.01);
  const totalDiscrepancia = divergentes.reduce((acc, r) => acc + r.discrepancia, 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard label="Competências auditadas" value={rows.length} className="bg-primary/5" />
        <StatCard label="Com divergência" value={divergentes.length} className="bg-red-50" />
        <StatCard label="Discrepância acumulada" value={Number(totalDiscrepancia.toFixed(2))} className="bg-yellow-50" />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Reconciliação por Posto de Atendimento</CardTitle>
          <CardDescription>
            Compara a verba gravada em <code>pa_budgets</code> com a soma dos pedidos Sicoob que consomem verba.
            Diferença diferente de zero indica verba lançada à mão ou pedido fora do status esperado.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Carregando verbas...</div>
          ) : error ? (
            <div className="p-8 text-center text-red-600">Não foi possível carregar a reconciliação de verba.</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Posto</TableHead>
                  <TableHead>Competência</TableHead>
                  <TableHead className="text-right">Verba total</TableHead>
                  <TableHead className="text-right">Verba gravada</TableHead>
                  <TableHead className="text-right">Pedidos</TableHead>
                  <TableHead className="text-right">Divergência</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="p-8 text-center text-muted-foreground">
                      Nenhuma verba registrada ainda.
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((row) => {
                    const diverge = Math.abs(row.discrepancia) > 0.01;
                    return (
                      <TableRow key={`${row.pa_id}-${row.ano}-${row.mes}`} className={diverge ? 'bg-red-50/40' : undefined}>
                        <TableCell className="font-medium">{row.pa_nome}</TableCell>
                        <TableCell>{String(row.mes).padStart(2, '0')}/{row.ano}</TableCell>
                        <TableCell className="text-right">{brl.format(row.verba_total)}</TableCell>
                        <TableCell className="text-right">{brl.format(row.verba_registrada)}</TableCell>
                        <TableCell className="text-right">{brl.format(row.verba_calculada_pedidos)}</TableCell>
                        <TableCell className={`text-right font-semibold ${diverge ? 'text-red-600' : 'text-green-600'}`}>
                          {brl.format(row.discrepancia)}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

interface FullScopeGrantRow {
  audit_id: string;
  granted_at: string;
  granted_to_name: string | null;
  granted_to_email: string | null;
  step_up_action: string;
  operation: string | null;
  key_prefix: string | null;
  key_expires_at: string | null;
  justification: string | null;
  ip_address: string | null;
}

function FullScopeGrantsPanel() {
  const { data: grants = [], isLoading, error } = useQuery({
    queryKey: ['full-scope-grants'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('v_full_scope_grants')
        .select('audit_id, granted_at, granted_to_name, granted_to_email, step_up_action, operation, key_prefix, key_expires_at, justification, ip_address')
        .order('granted_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data ?? []) as FullScopeGrantRow[];
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Concessões de escopo total (chave MCP com escopo *)</CardTitle>
        <CardDescription>
          Toda chave com escopo curinga exige step-up autenticado. Esta lista mostra quem recebeu, quando,
          por quanto tempo e com qual justificativa registrada.
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        {isLoading ? (
          <div className="p-8 text-center text-muted-foreground">Carregando concessões...</div>
        ) : error ? (
          <div className="p-8 text-center text-red-600">Não foi possível carregar as concessões de escopo total.</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Concedida em</TableHead>
                <TableHead>Usuário</TableHead>
                <TableHead>Operação</TableHead>
                <TableHead>Chave</TableHead>
                <TableHead>Expira em</TableHead>
                <TableHead>Justificativa</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {grants.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="p-8 text-center text-muted-foreground">
                    Nenhuma concessão de escopo total registrada.
                  </TableCell>
                </TableRow>
              ) : (
                grants.map((g) => (
                  <TableRow key={g.audit_id}>
                    <TableCell className="whitespace-nowrap">{format(new Date(g.granted_at), 'dd/MM/yyyy HH:mm', { locale: ptBR })}</TableCell>
                    <TableCell>
                      <div className="font-medium">{g.granted_to_name || '—'}</div>
                      <div className="text-xs text-muted-foreground">{g.granted_to_email || '—'}</div>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{g.operation || g.step_up_action}</TableCell>
                    <TableCell className="font-mono text-xs">{g.key_prefix ? `${g.key_prefix}…` : '—'}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {g.key_expires_at ? format(new Date(g.key_expires_at), 'dd/MM/yyyy HH:mm', { locale: ptBR }) : '—'}
                    </TableCell>
                    <TableCell className="max-w-[280px] truncate" title={g.justification ?? undefined}>
                      {g.justification || '—'}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

export default function AuditEvidenceDashboard() {
  return (
    <>
      <PageSEO title="Dashboard de Evidências" description="Rastreabilidade para auditoria." path="/admin/auditoria/evidencias" noIndex />
      <div className="space-y-6 p-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Portal de Evidências Técnicas</h1>
          <p className="text-muted-foreground mt-1">
            Achados registrados no banco, com critério de aceite e data de revisão
          </p>
        </div>

        <Tabs defaultValue="evidencias" className="space-y-6">
          <TabsList className="bg-muted/50 p-1">
            <TabsTrigger value="evidencias" className="gap-2">
              <Shield className="h-4 w-4" /> Matriz de Evidências
            </TabsTrigger>
            <TabsTrigger value="security-timeline" className="gap-2 text-red-600 data-[state=active]:bg-red-50">
              <ShieldAlert className="h-4 w-4" /> Timeline de Segurança (RLS)
            </TabsTrigger>
            <TabsTrigger value="budget-audit" className="gap-2">
              <Wallet className="h-4 w-4" /> Reconciliação de Verba
            </TabsTrigger>
            <TabsTrigger value="full-scope" className="gap-2">
              <KeyRound className="h-4 w-4" /> Escopo Total
            </TabsTrigger>
          </TabsList>

          <TabsContent value="evidencias" className="space-y-6">
            <EvidenceMatrix />
          </TabsContent>

          <TabsContent value="security-timeline">
            <SecurityTimeline />
          </TabsContent>

          <TabsContent value="budget-audit">
            <BudgetAuditPanel />
          </TabsContent>

          <TabsContent value="full-scope">
            <FullScopeGrantsPanel />
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}