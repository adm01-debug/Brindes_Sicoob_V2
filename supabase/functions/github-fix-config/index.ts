import { getCorsHeaders } from '../_shared/cors.ts';
import { authorize } from '../_shared/authorize.ts';
import { getCredential } from '../_shared/credentials.ts';
import { withStructuredLogging } from '../_shared/structured-logger.ts';
import { abrirPr, conferir, ErroGitHub, resumirConferencia, type ContextoGitHub } from './fluxo.ts';
import { podeAbrirNovaPr, repoValido } from './verificacoes.ts';
import { contractResponseHeaders, parseContractBody } from '../_shared/contract-envelope.ts';
import { EDGE_CONTRACT_LEGACY_MESSAGES, EDGE_CONTRACTS } from '../_shared/edge-contracts.ts';
import { z } from '../_shared/zod-validate.ts';

// Ferramenta dev: confere (somente leitura) tsconfig.node.json e o script
// build:dev do repositório e, se houver divergência, abre uma PR de correção.
// Nunca escreve na branch padrão. O repositório vem SEMPRE da configuração
// (GITHUB_FIX_REPO / GITHUB_REPO); o corpo da requisição não escolhe repo.

const REPO_PADRAO = 'adm01-debug/Brindes_Sicoob_V2';
const ACAO_AUDITORIA = 'github_config_pr_opened';

interface CorpoFixConfig {
  action?: 'check' | 'open_pr' | null;
}

Deno.serve(withStructuredLogging('github-fix-config', async (req) => {
  const cors = getCorsHeaders(req);
  const json = (corpo: unknown, status = 200, extras: Record<string, string> = {}) =>
    new Response(JSON.stringify(corpo), {
      status,
      headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extras },
    });

  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ ok: false, error: 'metodo_nao_permitido' }, 405);

  // Escreve no GitHub com PAT: só dev, com segundo fator quando cadastrado.
  const auth = await authorize(req, { requireRole: 'dev', enforceServerSide: true, requireAal2: true });
  if (!auth.ok) return auth.response;

  // Contrato depois da autorizacao: quem nao e dev recebe 401/403 e nao aprende
  // a forma do corpo. `allowEmptyBody` porque a chamada sem corpo ja e valida
  // hoje (o `?? 'check'` abaixo) e e como o botao de conferencia chama.
  const contrato = await parseContractBody<CorpoFixConfig>(
    req,
    z,
    EDGE_CONTRACTS['github-fix-config'],
    {
      corsHeaders: cors,
      allowEmptyBody: true,
      legacyMessages: EDGE_CONTRACT_LEGACY_MESSAGES['github-fix-config'],
    },
  );
  if (!contrato.ok) return contrato.response;
  const acao = contrato.data.action ?? 'check';
  if (acao !== 'check' && acao !== 'open_pr') return json({ ok: false, error: 'acao_invalida' }, 400);

  // EDG-14: banco (tela de conexões) -> env legada GITHUB_PAT -> env GITHUB_TOKEN.
  const token =
    (await getCredential('GITHUB_TOKEN')) ?? Deno.env.get('GITHUB_PAT') ?? Deno.env.get('GITHUB_TOKEN');
  if (!token) {
    return json({ ok: false, error: 'token_ausente', message: 'Cadastre o GITHUB_TOKEN em /admin/conexoes.' }, 412);
  }
  const repo = (Deno.env.get('GITHUB_FIX_REPO') ?? (await getCredential('GITHUB_REPO')) ?? REPO_PADRAO).trim();
  if (!repoValido(repo)) {
    return json({ ok: false, error: 'repo_invalido', message: 'GITHUB_REPO deve estar no formato owner/repo.' }, 412);
  }

  const ctx: ContextoGitHub = { fetchFn: fetch, token, repo };
  try {
    if (acao === 'check') {
      return json(
        { ok: true, action: 'check', ...resumirConferencia(await conferir(ctx)) },
        200,
        contractResponseHeaders(contrato.version),
      );
    }

    // Teto: 1 PR a cada 5 min por usuário (a trilha de auditoria é o contador).
    const { data: ultima } = await auth.supabaseAdmin
      .from('admin_audit_log')
      .select('created_at')
      .eq('user_id', auth.user.id)
      .eq('action', ACAO_AUDITORIA)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!podeAbrirNovaPr((ultima as { created_at?: string } | null)?.created_at ?? null, Date.now())) {
      return json({ ok: false, error: 'limite_de_pr', message: 'Aguarde 5 minutos entre duas PRs de correção.' }, 429);
    }

    // A tentativa é gravada ANTES de criar a branch: o teto conta tentativas (inclusive as
    // que falham no meio) e, sem auditoria, nada é escrito no GitHub. O registro é
    // completado depois com o resultado (PR) ou o código do erro.
    let idAuditoria: string | null = null;
    const registrarTentativa = async () => {
      const { data, error } = await auth.supabaseAdmin
        .from('admin_audit_log')
        .insert({
          user_id: auth.user.id,
          action: ACAO_AUDITORIA,
          resource_type: 'github_repo',
          resource_id: repo,
          details: { status: 'tentativa' },
        })
        .select('id')
        .single();
      if (error) throw new ErroGitHub('auditoria_indisponivel', 503, 'Não foi possível gravar a auditoria; nada foi alterado no GitHub.');
      idAuditoria = (data as { id: string }).id;
    };
    const completarAuditoria = async (details: Record<string, unknown>) => {
      if (!idAuditoria) return false;
      const { error } = await auth.supabaseAdmin.from('admin_audit_log').update({ details }).eq('id', idAuditoria);
      return !error;
    };

    try {
      const resultado = await abrirPr(ctx, new Date(), registrarTentativa);
      const completa = await completarAuditoria({
        status: 'pr_aberta',
        branch: resultado.branch,
        pr_url: resultado.pr_url,
        arquivos: resultado.arquivos,
      });
      return json(
        { ok: true, action: 'open_pr', ...resultado, auditoria_registrada: completa },
        200,
        contractResponseHeaders(contrato.version),
      );
    } catch (erro) {
      if (erro instanceof ErroGitHub) await completarAuditoria({ status: 'falhou', erro: erro.codigo });
      throw erro;
    }
  } catch (erro) {
    if (erro instanceof ErroGitHub) return json({ ok: false, error: erro.codigo, message: erro.message }, erro.http);
    throw erro;
  }
}));
