import { useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PageSEO } from "@/components/seo/PageSEO";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Download, FileSearch, ShieldCheck } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";

const PAGE_SIZE = 100;
const PLACEHOLDER_BUSCA = "E-mail, recurso ou registro";
const FORMATO_DATA = "dd/MM/yyyy HH:mm";

const FINALIDADES = [
  { value: "operacao", label: "Operação" },
  { value: "suporte", label: "Suporte" },
  { value: "auditoria", label: "Auditoria" },
  { value: "exportacao", label: "Exportação" },
] as const;

function labelFinalidade(valor: string): string {
  return FINALIDADES.find((f) => f.value === valor)?.label ?? valor;
}

function paraCsv(linhas: Array<Record<string, unknown>>, colunas: string[]): string {
  const escapa = (v: unknown) => {
    const texto = v === null || v === undefined ? "" : String(v);
    return /[";\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
  };
  const cabecalho = colunas.join(";");
  const corpo = linhas.map((l) => colunas.map((c) => escapa(l[c])).join(";"));
  return [cabecalho, ...corpo].join("\n");
}

function baixarArquivo(nome: string, conteudo: string) {
  const blob = new Blob([`\uFEFF${conteudo}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nome;
  link.style.visibility = "hidden";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

interface AcessoRow {
  id: string;
  user_email: string | null;
  recurso: string;
  registro_id: string | null;
  campos: string[];
  finalidade: string;
  created_at: string;
}

interface ResumoRow {
  user_email: string;
  recurso: string;
  acessos: number;
  ultimo_acesso: string;
}

interface AcessosRecentesCardProps {
  query: { isLoading: boolean; isError: boolean; refetch: () => unknown };
  linhas: AcessoRow[];
  busca: string;
}

function AcessosRecentesCard({ query, linhas, busca }: AcessosRecentesCardProps) {
  let corpo: ReactNode;
  if (query.isLoading) {
    corpo = <Skeleton className="h-40 w-full" />;
  } else if (query.isError) {
    corpo = (
      <p role="alert" className="text-sm text-muted-foreground">
        Não foi possível carregar os acessos.{" "}
        <Button variant="link" size="sm" className="h-auto p-0" onClick={() => void query.refetch()}>
          Tentar novamente
        </Button>
      </p>
    );
  } else if (linhas.length === 0) {
    corpo = (
      <p className="text-sm text-muted-foreground">
        {busca ? "Nenhum acesso corresponde à busca." : "Nenhum acesso registrado no período."}
      </p>
    );
  } else {
    corpo = (
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data</TableHead>
              <TableHead>Usuário</TableHead>
              <TableHead>Recurso</TableHead>
              <TableHead>Registro</TableHead>
              <TableHead>Campos</TableHead>
              <TableHead>Finalidade</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {linhas.map((l) => (
              <TableRow key={l.id}>
                <TableCell className="whitespace-nowrap text-sm">
                  {format(new Date(l.created_at), FORMATO_DATA, { locale: ptBR })}
                </TableCell>
                <TableCell className="text-sm">{l.user_email ?? "desconhecido"}</TableCell>
                <TableCell><Badge variant="outline">{l.recurso}</Badge></TableCell>
                <TableCell className="max-w-[160px] truncate text-xs text-muted-foreground">
                  {l.registro_id ?? "—"}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {(l.campos ?? []).join(", ") || "—"}
                </TableCell>
                <TableCell className="text-sm">{labelFinalidade(l.finalidade)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  }

  return (
    <Card>
      <CardHeader className="gap-1">
        <CardTitle className="text-base flex items-center gap-2">
          <FileSearch className="h-4 w-4" /> Acessos recentes
        </CardTitle>
        <CardDescription>Últimos {PAGE_SIZE} registros do período, do mais novo para o mais antigo.</CardDescription>
      </CardHeader>
      <CardContent>{corpo}</CardContent>
    </Card>
  );
}

export default function AdminLgpdAcessoPage() {
  const [dias, setDias] = useState(30);
  const [busca, setBusca] = useState("");

  const detalhe = useQuery({
    queryKey: ["lgpd-acesso-detalhe", dias],
    queryFn: async (): Promise<AcessoRow[]> => {
      const desde = new Date(Date.now() - dias * 86_400_000).toISOString();
      const { data, error } = await supabase
        .from("sensitive_access_logs")
        .select("id,user_email,table_name,record_id,columns_accessed,purpose,access_time")
        .gte("access_time", desde)
        .order("access_time", { ascending: false })
        .limit(PAGE_SIZE);
      if (error) throw error;
      return (data ?? []).map((r) => ({
        id: r.id,
        user_email: r.user_email,
        recurso: r.table_name,
        registro_id: r.record_id,
        campos: r.columns_accessed ?? [],
        finalidade: r.purpose,
        created_at: r.access_time ?? "",
      }));
    },
  });

  const resumo = useQuery({
    queryKey: ["lgpd-acesso-resumo", dias],
    queryFn: async (): Promise<ResumoRow[]> => {
      const { data, error } = await supabase.rpc("lgpd_resumo_acesso", { _dias: dias });
      if (error) throw error;
      return data ?? [];
    },
  });

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return detalhe.data ?? [];
    return (detalhe.data ?? []).filter((l) =>
      [l.user_email, l.recurso, l.registro_id, l.finalidade]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(termo)),
    );
  }, [detalhe.data, busca]);

  const exportar = () => {
    if (filtrados.length === 0) {
      toast.error("Nada para exportar no período.");
      return;
    }
    const linhas = filtrados.map((l) => ({
      data: format(new Date(l.created_at), FORMATO_DATA, { locale: ptBR }),
      usuario: l.user_email ?? "desconhecido",
      recurso: l.recurso,
      registro: l.registro_id ?? "",
      campos: (l.campos ?? []).join(" "),
      finalidade: labelFinalidade(l.finalidade),
    }));
    baixarArquivo(
      `lgpd-acesso-${dias}d-${format(new Date(), "yyyyMMdd-HHmm")}.csv`,
      paraCsv(linhas, ["data", "usuario", "recurso", "registro", "campos", "finalidade"]),
    );
    toast.success(`${linhas.length} acessos exportados.`);
  };

  return (
    <>
      <PageSEO
        title="LGPD — Acesso a dados pessoais"
        description="Quem consultou dado pessoal de cooperado, quando e com qual finalidade."
        noIndex
      />
      <div className="container mx-auto max-w-6xl space-y-6 p-4 md:p-6">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
            <ShieldCheck className="h-5 w-5 text-primary" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-xl font-bold">LGPD — Acesso a dados pessoais</h1>
            <p className="text-sm text-muted-foreground">
              Trilha exigida pelo art. 37 da LGPD: quem consultou, o quê e com qual finalidade.
            </p>
          </div>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={exportar}>
            <Download className="h-3.5 w-3.5" /> Exportar CSV
          </Button>
        </div>

        <Card>
          <CardHeader className="gap-1">
            <CardTitle className="text-base">Filtros</CardTitle>
            <CardDescription>O resumo agrega por usuário e recurso; a tabela mostra os acessos recentes.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground" htmlFor="lgpd-dias">Período</label>
              <Select value={String(dias)} onValueChange={(v) => setDias(Number(v))}>
                <SelectTrigger id="lgpd-dias" className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7">Últimos 7 dias</SelectItem>
                  <SelectItem value="30">Últimos 30 dias</SelectItem>
                  <SelectItem value="90">Últimos 90 dias</SelectItem>
                  <SelectItem value="365">Último ano</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-[220px] flex-1 space-y-1">
              <label className="text-xs text-muted-foreground" htmlFor="lgpd-busca">Buscar</label>
              <Input
                id="lgpd-busca"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder={PLACEHOLDER_BUSCA}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="gap-1">
            <CardTitle className="text-base">Resumo por usuário</CardTitle>
            <CardDescription>Quantos acessos cada pessoa fez em cada recurso.</CardDescription>
          </CardHeader>
          <CardContent>
            {resumo.isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : resumo.isError ? (
              <p role="alert" className="text-sm text-muted-foreground">
                Não foi possível carregar o resumo.{" "}
                <Button variant="link" size="sm" className="h-auto p-0" onClick={() => void resumo.refetch()}>
                  Tentar novamente
                </Button>
              </p>
            ) : (resumo.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum acesso registrado no período.</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Usuário</TableHead>
                      <TableHead>Recurso</TableHead>
                      <TableHead className="text-right">Acessos</TableHead>
                      <TableHead>Último acesso</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(resumo.data ?? []).map((r) => (
                      <TableRow key={`${r.user_email}-${r.recurso}`}>
                        <TableCell className="font-medium">{r.user_email}</TableCell>
                        <TableCell><Badge variant="outline">{r.recurso}</Badge></TableCell>
                        <TableCell className="text-right tabular-nums">{r.acessos}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {format(new Date(r.ultimo_acesso), FORMATO_DATA, { locale: ptBR })}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <AcessosRecentesCard
          query={detalhe}
          linhas={filtrados}
          busca={busca}
        />
      </div>
    </>
  );
}
