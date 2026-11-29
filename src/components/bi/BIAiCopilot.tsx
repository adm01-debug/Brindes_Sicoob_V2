/**
 * BIAiCopilot — chat lateral grounded nos dados do BI.
 * "Pergunte ao BI" — chama edge function `bi-copilot` (Lovable AI · gemini-flash).
 */
import { type RefObject, useState, useRef, useEffect } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Sparkles, Send, Bot, User as UserIcon, Lightbulb, AlertCircle, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { getAvailableHealthScore, useClientHealthScore, type ClientHealthScoreResult } from "@/hooks/bi/useClientHealthScore";
import { getAvailableClientHistory, useClientBI, type ClientBI } from "@/hooks/bi/useClientBI";
import { useClientAffinity } from "@/hooks/bi/useClientAffinity";
import { useIndustryTrends } from "@/hooks/bi/useIndustryTrends";
import { useClientSeasonality } from "@/hooks/bi/useClientSeasonality";
import { useClientVsIndustry } from "@/hooks/bi/useClientVsIndustry";
import { toast } from "sonner";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clientId: string;
  clientName: string;
  ramoAtividade: string | null;
}

const SUGGESTED_QUESTIONS = [
  "Por que a frequência caiu?",
  "Qual produto tem maior chance de fechar?",
  "Quando devo abordar esse cliente?",
  "Qual o melhor pitch para hoje?",
];

export function canSendQuestion(question: string, loading: boolean, contextReady = true) {
  return question.length > 0 && !loading && contextReady;
}

async function requestCopilot(question: string, context: object, history: Message[]) {
  const { data, error } = await supabase.functions.invoke("bi-copilot", { body: { question, context, history } });
  if (error) throw error;
  return (data as { answer?: string })?.answer ?? "Não consegui processar agora.";
}

export function buildCopilotHealthContext(health: ClientHealthScoreResult) {
  const isAvailable = health.tier !== "unknown";
  return {
    score: getAvailableHealthScore(health),
    tier: health.tier,
    crossZoneInsight: health.crossZoneInsight,
    nextAction: health.nextActionLabel,
    windowLabel: health.windowLabel,
    shareOfWalletPct: isAvailable ? health.shareOfWalletPct : null,
    potentialUntappedBRL: isAvailable ? health.potentialUntappedBRL : null,
  };
}

export function buildCopilotHistoryContext(bi: ClientBI) {
  const history = getAvailableClientHistory(bi);
  return {
    historyAvailable: history !== null,
    ltv: history?.ltv ?? null,
    avgTicket: history?.avgTicket ?? null,
    ordersCount: history?.ordersCount ?? null,
    daysSinceLastOrder: history?.daysSinceLastOrder ?? null,
  };
}

interface ContextSource {
  label: string;
  isLoading: boolean;
  isError: boolean;
  refetch: () => Promise<unknown>;
}

/**
 * Quais blocos do contexto vieram do cenário fictício. O copiloto recebe isso
 * junto do payload para não apresentar número de demonstração como dado do
 * cliente — antes o contexto misturava os dois e a IA respondia como se fosse
 * tudo real.
 */
function mockFlagsFromHooks(hooks: {
  bi: ClientBI;
  affinity: { data?: { isMock?: boolean } };
  trends: { data?: { isMock?: boolean } };
  seas: { isMock: boolean };
  vs: { isMock: boolean };
}) {
  return buildCopilotMockFlags({
    biIsMock: hooks.bi.isMock,
    affinityIsMock: Boolean(hooks.affinity.data?.isMock),
    trendsIsMock: Boolean(hooks.trends.data?.isMock),
    seasonalityIsMock: hooks.seas.isMock,
    vsIsMock: hooks.vs.isMock,
  });
}

export function buildCopilotMockFlags(sources: {
  biIsMock: boolean;
  affinityIsMock: boolean;
  trendsIsMock: boolean;
  seasonalityIsMock: boolean;
  vsIsMock: boolean;
}): { isMock: boolean; mockedSources: string[] } {
  const labels: Record<string, string> = {
    biIsMock: "histórico",
    affinityIsMock: "afinidade",
    trendsIsMock: "tendências do setor",
    seasonalityIsMock: "sazonalidade",
    vsIsMock: "comparativo com o setor",
  };
  const mockedSources = Object.entries(sources)
    .filter(([key, mocked]) => mocked && key in labels)
    .map(([key]) => labels[key] as string);
  return { isMock: mockedSources.length > 0, mockedSources };
}

function CopilotMockNotice({ mockedSources }: { readonly mockedSources: string[] }) {
  if (mockedSources.length === 0) return null;
  return (
    <p
      role="note"
      className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-xs text-amber-700 dark:text-amber-400"
    >
      Respostas sobre {mockedSources.join(", ")} usam o cenário de demonstração, não o histórico
      real deste cliente.
    </p>
  );
}

function CopilotSourcesStatus({ loading, failedSources, onRetry }: {
  readonly loading: boolean;
  readonly failedSources: ContextSource[];
  readonly onRetry: () => void;
}) {
  return (
    <>
      {loading && <p role="status" className="text-xs text-muted-foreground">Carregando dados do BI para preparar o contexto…</p>}
      {failedSources.length > 0 && (
        <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 space-y-2">
          <div className="flex items-start gap-2 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <p>Não foi possível carregar {failedSources.map((source) => source.label).join(", ")}. O copiloto ficará indisponível até os dados serem atualizados.</p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onRetry} disabled={loading}>
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Tentar novamente
          </Button>
        </div>
      )}
    </>
  );
}

interface CopilotContextArgs {
  clientName: string;
  ramoAtividade: string | null;
  mockFlags: ReturnType<typeof buildCopilotMockFlags>;
  health: ReturnType<typeof useClientHealthScore>;
  bi: ClientBI;
  affinity: ReturnType<typeof useClientAffinity>;
  trends: ReturnType<typeof useIndustryTrends>;
  seas: ReturnType<typeof useClientSeasonality>;
  vs: ReturnType<typeof useClientVsIndustry>;
}

function buildCopilotContext(args: CopilotContextArgs) {
  return {
    clientName: args.clientName,
    ramoAtividade: args.ramoAtividade,
    ...args.mockFlags,
    ...buildCopilotHealthContext(args.health),
    ...buildCopilotHistoryContext(args.bi),
    topCategories: args.affinity.data?.categories?.slice(0, 3).map((c) => ({
      category: c.category,
      count: c.count,
      revenue: c.revenue,
    })),
    industryTrends: args.trends.data?.trends?.slice(0, 5).map((t) => ({
      name: t.productName,
      category: t.category,
      unitsSold: t.unitsSold,
    })),
    seasonality: {
      topClientMonths: args.seas.topClientMonths.map((m) => `${m.monthLabel} (${Math.round(m.sharePercent)}%)`),
      nextPeakMonth: args.seas.nextPeakMonth,
      daysToNextPeak: args.seas.daysToNextPeak,
    },
    clientVsIndustry: args.vs.metrics.map((m) => ({
      label: m.label,
      delta: Math.round(m.deltaPercent),
    })),
  };
}

export function BIAiCopilot({ open, onOpenChange, clientId, clientName, ramoAtividade }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const health = useClientHealthScore(clientId, ramoAtividade);
  const bi = useClientBI(clientId);
  const affinity = useClientAffinity(clientId);
  const trends = useIndustryTrends(ramoAtividade, clientId);
  const seas = useClientSeasonality(clientId, ramoAtividade);
  const vs = useClientVsIndustry(clientId, ramoAtividade);
  const contextSources = [
    { label: "histórico do cliente", isLoading: bi.isLoading, isError: bi.isUnavailable, refetch: bi.refetch },
    { label: "afinidade de produtos", isLoading: affinity.isFetching || affinity.isLoading, isError: affinity.isError, refetch: affinity.refetch },
    { label: "tendências do setor", isLoading: trends.isFetching || trends.isLoading, isError: trends.isError, refetch: trends.refetch },
    { label: "sazonalidade", isLoading: seas.isLoading, isError: seas.isError || Boolean(seas.industryError), refetch: () => seas.refetch?.() ?? Promise.resolve() },
    { label: "comparativo com o setor", isLoading: vs.isLoading, isError: vs.isError, refetch: vs.refetch },
  ];
  const contextLoading = health.isLoading || contextSources.some((source) => source.isLoading);
  const failedContextSources = contextSources.filter((source) => source.isError);
  const contextReady = !contextLoading && failedContextSources.length === 0;
  const mockFlags = mockFlagsFromHooks({ bi, affinity, trends, seas, vs });

  const retryFailedContextSources = async () => {
    await Promise.all(failedContextSources.map((source) => source.refetch()));
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const handleSend = async (text?: string) => {
    const question = (text ?? input).trim();
    if (!canSendQuestion(question, loading, contextReady)) return;
    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: question }]);
    setLoading(true);

    try {
      const context = buildCopilotContext({
        clientName,
        ramoAtividade,
        mockFlags,
        health,
        bi,
        affinity,
        trends,
        seas,
        vs,
      });

      const answer = await requestCopilot(question, context, messages.slice(-6));
      setMessages((prev) => [...prev, { role: "assistant", content: answer }]);
    } catch {
      toast.error("Erro ao consultar o copiloto. Tente novamente.");
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Desculpe, tive um problema para responder. Tente novamente." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md p-0 flex flex-col">
        <SheetHeader className="p-5 pb-3 border-b bg-gradient-to-r from-violet-500/10 to-fuchsia-500/10">
          <SheetTitle className="flex items-center gap-2 font-display">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            Pergunte ao BI
          </SheetTitle>
          <SheetDescription className="text-xs">
            IA grounded nos dados de <strong>{clientName}</strong>. Pergunte qualquer coisa.
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className="flex-1" ref={scrollRef as RefObject<HTMLDivElement>}>
          <div className="p-4 space-y-3">
            <CopilotSourcesStatus loading={contextLoading} failedSources={failedContextSources} onRetry={() => void retryFailedContextSources()} />
            {mockFlags.isMock && <CopilotMockNotice mockedSources={mockFlags.mockedSources} />}
            {messages.length === 0 && (
              <div className="space-y-3">
                <div className="rounded-lg border border-dashed p-4 text-center space-y-2">
                  <Bot className="h-8 w-8 text-muted-foreground mx-auto" />
                  <p className="text-xs text-muted-foreground">
                    Faça uma pergunta sobre este cliente. Eu uso todos os dados do BI para responder.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                    <Lightbulb className="h-3 w-3" /> Sugestões
                  </p>
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      onClick={() => handleSend(q)}
                      disabled={!contextReady || loading}
                      className="w-full text-left text-xs p-2.5 rounded-lg border bg-card hover:bg-muted/60 hover:border-primary/30 transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) => (
              <div
                key={i}
                className={cn("flex gap-2", m.role === "user" ? "justify-end" : "justify-start")}
              >
                {m.role === "assistant" && (
                  <div className="h-7 w-7 rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="h-3.5 w-3.5 text-white" />
                  </div>
                )}
                <div
                  className={cn(
                    "max-w-[80%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap leading-relaxed",
                    m.role === "user"
                      ? "bg-primary text-primary-foreground rounded-br-sm"
                      : "bg-muted rounded-bl-sm",
                  )}
                >
                  {m.content}
                </div>
                {m.role === "user" && (
                  <div className="h-7 w-7 rounded-full bg-muted flex items-center justify-center shrink-0 mt-0.5">
                    <UserIcon className="h-3.5 w-3.5 text-muted-foreground" />
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex gap-2">
                <div className="h-7 w-7 rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="h-3.5 w-3.5 text-white" />
                </div>
                <div className="bg-muted rounded-2xl rounded-bl-sm px-3 py-2 space-y-1.5 max-w-[80%]">
                  <Skeleton className="h-3 w-32" />
                  <Skeleton className="h-3 w-48" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-3 border-t bg-card flex gap-2"
        >
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Pergunte algo sobre este cliente..."
            disabled={loading || !contextReady}
            className="flex-1"
          />
          <Button type="submit" size="icon" disabled={!canSendQuestion(input.trim(), loading, contextReady)}>
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
