import { useEffect, useState } from 'react';
import { PageSEO } from '@/components/seo/PageSEO';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Activity,
  Terminal,
  FileCode,
} from 'lucide-react';
// QA-33: snapshot servido da raiz, fora do bundle publico.
const snapshotUrl = new URL('../../ci-health.json', import.meta.url).href;
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

/**
 * FE-191 - os numeros desta tela vem de `ci-health.json` (raiz, QA-33), gerado por
 * `scripts/ci-health-snapshot.mjs` a partir das fontes versionadas do repo
 * (`scripts/coverage-baseline.json` e `docs/E2E_SMOKE_COVERAGE.md`).
 *
 * Antes eram constantes inventadas na tela (754 testes, 78% de cobertura,
 * "Pipeline: Sucesso"), o que dava falsa sensacao de qualidade a quem audita.
 * Dado ausente aparece como "sem dados" - nunca como numero ficticio.
 */

interface SnapshotCI {
  gerado_em: string;
  cobertura: {
    fonte: string;
    medido_em: string | null;
    medida_atual: Record<string, number> | null;
    piso: Record<string, number> | null;
  } | null;
  smoke: {
    rotas_no_catalogo: number | null;
    rotas_com_smoke: number | null;
    features_autenticadas: number | null;
    smoke_publico: number | null;
    gerado_em: string | null;
  } | null;
  gates: {
    cobertura_minima_global: number | null;
    cobertura_minima_criticos: number;
    erros_de_tipagem: number;
    falhas_e2e_permitidas: number;
  };
}

const REPO_ACTIONS = 'https://github.com/adm01-debug/Brindes_Sicoob_V2/actions';

function formatarData(valor: string | null | undefined): string {
  if (!valor) return 'sem dados';
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? valor : data.toLocaleString('pt-BR');
}

export function percentual(valor: number | null | undefined): string {
  return typeof valor === 'number' ? `${valor}%` : 'sem dados';
}

/** Busca o snapshot estatico; `null` enquanto carrega ou se faltar. */
function useSnapshotCI(): { snapshot: SnapshotCI | null; erro: string | null } {
  const [snapshot, setSnapshot] = useState<SnapshotCI | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    fetch(snapshotUrl, { cache: 'no-cache' })
      .then((resposta) => {
        if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
        return resposta.json() as Promise<SnapshotCI>;
      })
      .then((dados) => {
        if (ativo) setSnapshot(dados);
      })
      .catch((causa: unknown) => {
        if (ativo) setErro(causa instanceof Error ? causa.message : 'falha ao carregar');
      });
    return () => {
      ativo = false;
    };
  }, []);

  return { snapshot, erro };
}

function SeloEstado({ erro, saudavel }: { erro: string | null; saudavel: boolean }) {
  if (erro) {
    return (
      <Badge variant="destructive" className="h-7 px-4 text-sm font-bold">
        <AlertTriangle className="h-4 w-4 mr-2" /> Snapshot indisponivel
      </Badge>
    );
  }
  if (saudavel) {
    return (
      <Badge className="bg-success text-success-foreground h-7 px-4 text-sm font-bold">
        <CheckCircle2 className="h-4 w-4 mr-2" /> Cobertura acima do piso
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="h-7 px-4 text-sm font-bold">
      <AlertTriangle className="h-4 w-4 mr-2" /> Sem execucao confirmada
    </Badge>
  );
}

function CartaoResumo({ titulo, valor, rodape }: { titulo: string; valor: string; rodape: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-xs font-bold uppercase text-muted-foreground">{titulo}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-end justify-between gap-2">
          <div className="text-2xl font-bold">{valor}</div>
          <div className="text-xs text-muted-foreground mb-1 text-right">{rodape}</div>
        </div>
      </CardContent>
    </Card>
  );
}

/** `number` vira texto; ausente vira "sem dados". Nunca inventa valor. */
export function textoOuSemDados(valor: number | null | undefined): string {
  return typeof valor === 'number' ? String(valor) : 'sem dados';
}

/** "33/80" quando total existe; s? a contagem quando não; "sem dados" se vazia. */
export function rotasComSmoke(comSmoke: number | null | undefined, total: number | null | undefined): string {
  const contagem = textoOuSemDados(comSmoke);
  return typeof total === 'number' ? `${contagem}/${total}` : contagem;
}

/** Uma passada s? de navegacao, tolerante a bloco ausente. */
function semNulos<T extends object>(valor: T | null | undefined): Partial<T> {
  return valor ?? {};
}

export function partes(snapshot: SnapshotCI | null) {
  const cabecalho = semNulos(snapshot);
  const cobertura = semNulos(cabecalho.cobertura);
  return {
    geradoEm: cabecalho.gerado_em ?? null,
    medidoEm: cobertura.medido_em ?? null,
    fonte: cobertura.fonte ?? null,
    medida: cobertura.medida_atual,
    piso: cobertura.piso,
    smoke: cabecalho.smoke,
    gates: cabecalho.gates,
  };
}

/** Fatos que os cartoes de resumo exibem. */
export function resumoDoSnapshot(snapshot: SnapshotCI | null) {
  const visto = partes(snapshot);
  return {
    linhas: percentual(visto.medida?.lines),
    pisoLinhas: percentual(visto.piso?.lines),
    smoke: rotasComSmoke(visto.smoke?.rotas_com_smoke, visto.smoke?.rotas_no_catalogo),
    features: textoOuSemDados(visto.smoke?.features_autenticadas),
    publico: textoOuSemDados(visto.smoke?.smoke_publico),
    medidoEm: formatarData(visto.medidoEm),
    fonte: visto.fonte ?? 'sem dados',
  };
}

function Resumos({ snapshot }: { snapshot: SnapshotCI | null }) {
  const r = resumoDoSnapshot(snapshot);
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <CartaoResumo titulo="Cobertura de linhas" valor={r.linhas} rodape={`Piso: ${r.pisoLinhas}`} />
      <CartaoResumo titulo="Smoke E2E" valor={r.smoke} rodape="rotas com smoke" />
      <CartaoResumo titulo="Features cobertas" valor={r.features} rodape={`+${r.publico} publico`} />
      <CartaoResumo titulo="Ultima medicao" valor={r.medidoEm} rodape={r.fonte} />
    </div>
  );
}

const METRICAS_COBERTURA = ['Linhas', 'Branches', 'Funcoes', 'Statements'] as const;

function LinhaProgresso({ rotulo, valor }: { rotulo: string; valor?: number }) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-sm">
        <span>{rotulo}</span>
        <span className="font-bold">{percentual(valor)}</span>
      </div>
      <Progress value={valor ?? 0} className="h-2" />
    </div>
  );
}

function DetalheCobertura({ snapshot }: { snapshot: SnapshotCI | null }) {
  const { medida: cobertura, gates } = partes(snapshot);
  const minimoCriticos = gates?.cobertura_minima_criticos ?? 80;
  const pisoGlobal = percentual(gates?.cobertura_minima_global);
  const valores = METRICAS_COBERTURA.map((rotulo) => ({ rotulo, valor: cobertura?.[rotulo.toLowerCase()] }));

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-primary" /> Cobertura global (Vitest)
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {valores.map((item) => <LinhaProgresso key={item.rotulo} {...item} />)}
        <p className="text-xs text-muted-foreground border-t pt-4">
          O gate de {minimoCriticos}% vale para os arquivos criticos; a cobertura global e
          vigiada pelo piso do ratchet ({pisoGlobal}), que so sobe.
        </p>
      </CardContent>
    </Card>
  );
}

function RelatoriosCI({ snapshot }: { snapshot: SnapshotCI | null }) {
  const { gates } = partes(snapshot);
  const errosTipagem = gates?.erros_de_tipagem ?? 'sem dados';
  const falhasE2E = gates?.falhas_e2e_permitidas ?? 'sem dados';
  const minimoCriticos = gates?.cobertura_minima_criticos ?? 'sem dados';
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Terminal className="h-5 w-5" /> Relatorios do CI
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="p-4 rounded-xl border border-dashed text-center space-y-3">
          <FileCode className="h-8 w-8 mx-auto text-muted-foreground opacity-50" />
          <p className="text-sm text-muted-foreground">
            Os relatorios HTML/JUnit sao gerados a cada commit no GitHub Actions.
          </p>
          <Button variant="outline" size="sm" className="w-full gap-2" asChild>
            <a href={REPO_ACTIONS} target="_blank" rel="noreferrer noopener">
              Abrir runs do CI
            </a>
          </Button>
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase text-muted-foreground">Fail-gates</h4>
          <ul className="text-xs space-y-1">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3 w-3 text-success" /> Erros de tipagem (tsc): {errosTipagem}
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3 w-3 text-success" /> Falhas de E2E permitidas: {falhasE2E}
            </li>
            <li className="flex items-center gap-2">
              <Activity className="h-3 w-3 text-primary" /> Arquivos criticos &gt;={' '}
              {minimoCriticos}%
            </li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}

export function coberturaAcimaDoPiso(snapshot: SnapshotCI | null): boolean {
  const { medida, piso } = partes(snapshot);
  const medido = medida?.lines;
  const pisoLinhas = piso?.lines;
  if (typeof medido !== 'number' || typeof pisoLinhas !== 'number') return false;
  return medido >= pisoLinhas;
}

export default function TestDashboard() {
  const { snapshot, erro } = useSnapshotCI();
  const saudavel = coberturaAcimaDoPiso(snapshot);
  const visto = partes(snapshot);
  const geradoEm = formatarData(visto.geradoEm);
  const medidoEm = formatarData(visto.medidoEm);

  return (
    <>
      <PageSEO title="Test Health Dashboard" noIndex />
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold font-display">Saude dos Testes &amp; CI</h1>
            <p className="text-muted-foreground">
              Snapshot de {geradoEm} - cobertura medida em {medidoEm}
            </p>
          </div>
          <SeloEstado erro={erro} saudavel={saudavel} />
        </div>

        <Resumos snapshot={snapshot} />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <DetalheCobertura snapshot={snapshot} />
          <RelatoriosCI snapshot={snapshot} />
        </div>
      </div>
    </>
  );
}
