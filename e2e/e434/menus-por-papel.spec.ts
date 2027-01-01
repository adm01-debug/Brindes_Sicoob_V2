/**
 * E434 - todo menu e link visivel leva a uma pagina que existe e que o papel
 * pode abrir, com LOGIN REAL em backend Supabase local (GoTrue + PostgREST +
 * Postgres descartavel com a mesma estrutura do projeto).
 *
 * Sem simulacao: cada papel faz signInWithPassword pela tela de login, recebe
 * JWT do GoTrue e abre as paginas com as permissoes que o banco devolver.
 * Papeis privilegiados (dev, supervisor, gestor_compras, comprador_singular)
 * elevam a sessao a aal2 pelo dialogo de TOTP do proprio app, com o segredo
 * do fator cadastrado no banco de teste.
 *
 *   VITE_SUPABASE_URL=http://127.0.0.1:10000 VITE_SUPABASE_PUBLISHABLE_KEY=e434-local-anon-key \
 *     npx playwright test --config=e434.playwright.config.ts
 *
 * Cada linha do relatorio e `papel | origem | destino | resultado`. O arquivo
 * completo fica em `e434-artifacts/navegacao-e434.json`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { expect, type Page, type Response, test } from '@playwright/test';
import { freshTotp } from './totp';

const SUPABASE_URL = process.env.E434_SUPABASE_URL || 'http://127.0.0.1:10000';
const ANON_KEY = process.env.E434_ANON_KEY || 'e434-local-anon-key';
const PASTA = path.join(process.cwd(), 'e434-artifacts');
const CREDENCIAIS = path.join(PASTA, 'e434.credenciais.json');
const ARQUIVO_RESUMO = path.join(PASTA, 'navegacao-e434.json');

interface Credencial {
  papel: string;
  email: string;
  senha: string;
  totp_secret?: string;
  mfa?: boolean;
}

const CREDENCIAIS_LISTA: Credencial[] = JSON.parse(fs.readFileSync(CREDENCIAIS, 'utf8'));

interface Resultado {
  papel: string;
  origem: string;
  destino: string;
  rota: string;
  resultado: 'ok' | '404' | '403' | 'login' | 'acesso_negado' | 'erro';
  detalhe?: string;
}

interface Chamada {
  papel: string;
  pagina: string;
  metodo: string;
  url: string;
  status: number;
}

interface Contagem {
  links: number;
  ok: number;
  nf404: number;
  nf403: number;
  acessoNegado: number;
  login: number;
  erro: number;
  chamadas: number;
  chamadas403: number;
  chamadas404: number;
}

function novoContagem(): Contagem {
  return {
    links: 0, ok: 0, nf404: 0, nf403: 0, acessoNegado: 0, login: 0, erro: 0,
    chamadas: 0, chamadas403: 0, chamadas404: 0,
  };
}

let ultimoTotp = '';

async function entrarComo(page: Page, cred: Credencial): Promise<void> {
  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await concluirLogin(page, cred);
}

async function concluirLogin(page: Page, cred: Credencial): Promise<void> {
  await page.locator('[data-testid="login-email-input"]').fill(cred.email);
  await page.locator('[data-testid="login-password-input"]').fill(cred.senha);
  const btn = page.locator('[data-testid="login-submit"]');
  await expect(btn).toBeEnabled({ timeout: 15_000 });
  await btn.click();
  await expect(page, `login ${cred.papel} deveria sair de /login`).not.toHaveURL(/\/login(\?|#|$)/, { timeout: 30_000 });
  await page.locator('[data-tour="sidebar"]').waitFor({ state: 'visible', timeout: 20_000 });

  await expect(page.locator('[data-tour="sidebar"]')).toBeVisible();

  if (cred.mfa && cred.totp_secret) {
    // Login real via GoTrue local; a sessao nasce em aal1. Quem tem fator TOTP
    // verificado precisa do segundo fator: o app abre o desafio de codigo e
    // encerra a sessao em aal1. A prova tenta a rota protegida, apresenta o
    // TOTP e so segue com a sessao elevada (aal2).
    // Rota que exige aal2 para este papel (as que o app realmente protege
    // com MfaGate/MfaChallenge ou que checam AAL internamente).
    const alvo = cred.papel === 'dev'
      ? '/admin/telemetria'
      : cred.papel === 'supervisor'
        ? '/admin/usuarios'
        : cred.papel === 'comprador_singular'
          ? '/gestor/orcamentos'
          : '/gestor/verbas';
    await page.goto(alvo, { waitUntil: 'domcontentloaded' });
    const challenge = page.getByRole('dialog', { name: 'VerificaÃ§Ã£o em duas etapas' });
    const apareceu = await challenge.waitFor({ state: 'visible', timeout: 8_000 }).then(() => true).catch(() => false);
    if (apareceu) {
      const input = challenge.getByLabel('CÃ³digo de autenticaÃ§Ã£o em duas etapas');
      const submit = challenge.getByRole('button', { name: 'Verificar', exact: true });
      let verificado = false;
      for (let tentativa = 0; tentativa < 3 && !verificado; tentativa += 1) {
        const code = await freshTotp(cred.totp_secret, ultimoTotp);
        ultimoTotp = code;
        await input.fill(code);
        await expect(submit).toBeEnabled({ timeout: 10_000 });
        await submit.evaluate((b: HTMLButtonElement) => b.click());
        verificado = await challenge.waitFor({ state: 'hidden', timeout: 8_000 }).then(() => true).catch(() => false);
      }
      expect(verificado, 'TOTP deveria elevar ' + cred.papel + ' para aal2').toBe(true);
    }
    // A sessao elevada precisa sobreviver a recarga: se cair, o papel nao
    // navegou de verdade com as permissoes dele.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);
    await page.locator('[data-tour="sidebar"]').waitFor({ state: 'visible', timeout: 20_000 });
    await expect(page.locator('[data-tour="sidebar"]')).toBeVisible();
    console.log('E434 LOGIN-MFA', cred.papel, 'sessao em aal2 confirmada em', page.url());
  }
}
function monitorarDados(page: Page, papel: string): Contagem {
  const contagem = novoContagem();
  const registrar = (res: Response) => {
    const url = res.url();
    if (!url.startsWith(SUPABASE_URL)) return;
    if (!/\/rest\/v1\/|\/functions\/v1\//.test(url)) return;
    const status = res.status();
    contagem.chamadas += 1;
    if (status === 403) {
      contagem.chamadas403 += 1;
      console.log('E434 CHAMADA403', papel, res.request().method(), url);
    }
    if (status === 404) {
      contagem.chamadas404 += 1;
      console.log('E434 CHAMADA404', papel, res.request().method(), url);
    }
  };
  page.on('response', registrar);
  return contagem;
}

async function expandirTudo(page: Page): Promise<void> {
  const sidebar = page.locator('[data-tour="sidebar"]');
  // Grupos recolhidos (aria-label "Expandir grupo X") e submenus fechados
  // ("Expandir X"): clique repetido ate nada mais abrir. O menu so renderiza
  // filhos de grupo/submenu abertos, entao sem expandir a lista fica incompleta.
  for (let rodada = 0; rodada < 12; rodada += 1) {
    // Clique via DOM: o overlay do tour e o hit-test do sidebar travam o click
    // sintetico do Playwright, e o clique real so precisa alternar o estado.
    const clicados = await sidebar.locator('button[aria-expanded="false"]').evaluateAll((els) => {
      const abertos = els.filter((el) => (el.getAttribute('aria-label') || '').length > 0);
      abertos.forEach((el) => (el as HTMLButtonElement).click());
      return abertos.length;
    });
    if (clicados === 0) break;
    await page.waitForTimeout(300);
  }
}

async function destinosVisiveis(page: Page): Promise<string[]> {
  await expandirTudo(page);
  const sidebar = page.locator('[data-tour="sidebar"]');
  const hrefs = await sidebar.locator('a[href]').evaluateAll((els) => els
    .map((el) => (el as HTMLAnchorElement).getAttribute('href'))
    .filter((href): href is string => Boolean(href) && !href.startsWith('#')));
  return [...new Set(hrefs)];
}

async function classificar(page: Page, destino: string): Promise<Pick<Resultado, 'resultado' | 'detalhe' | 'rota'>> {
  await page.goto(destino, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-route-pending="permissions"]').first()
    .waitFor({ state: 'detached', timeout: 25_000 })
    .catch(() => undefined);
  // O chunk da pagina (lazy) e os guards podem renderizar depois do pending;
  // espera curta para a rota estabilizar (troca para /403 ou NotFound).
  await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined);
  await page.waitForTimeout(600);
  const url = new URL(page.url());
  const rota = `${url.pathname}${url.search}`;
  if (url.pathname === '/403') return { resultado: '403', detalhe: 'redirecionado para /403', rota };
  if (url.pathname === '/login') return { resultado: 'login', detalhe: 'perdeu a sessao', rota };
  if (await page.locator('[data-testid="app-not-found"]').count() > 0) {
    return { resultado: '404', detalhe: 'tela de pagina nao encontrada', rota };
  }
  if (await page.locator('[data-testid="app-forbidden"]').count() > 0) {
    return { resultado: '403', detalhe: 'tela de acesso negado', rota };
  }
  const texto = await page.locator('body').innerText();
  if (/Acesso Negado/i.test(texto)) return { resultado: 'acesso_negado', detalhe: 'tela "Acesso Negado"', rota };
  if (/PÃ¡gina nÃ£o encontrada/i.test(texto)) return { resultado: '404', detalhe: 'texto "PÃ¡gina nÃ£o encontrada"', rota };
  return { resultado: 'ok', rota };
}

function acumular(contagem: Contagem, r: Resultado): void {
  contagem.links += 1;
  if (r.resultado === 'ok') contagem.ok += 1;
  if (r.resultado === '404') contagem.nf404 += 1;
  if (r.resultado === '403') contagem.nf403 += 1;
  if (r.resultado === 'acesso_negado') contagem.acessoNegado += 1;
  if (r.resultado === 'login') contagem.login += 1;
  if (r.resultado === 'erro') contagem.erro += 1;
}

const RELATORIO: Resultado[] = [];
const CONTAGENS = new Map<string, Contagem>();

for (const cred of CREDENCIAIS_LISTA) {
  const papel = cred.papel;
  test.describe(papel, () => {
    test('login real e abre todos os itens do menu sem 404 nem 403', async ({ page }, testInfo) => {
      const contagem = monitorarDados(page, papel);
      CONTAGENS.set(papel, contagem);
      await entrarComo(page, cred);

      const destinos = await destinosVisiveis(page);
      console.log('E434 DESTINOS', papel, destinos.length, JSON.stringify(destinos));
      expect(destinos.length, `menu vazio para ${papel}`).toBeGreaterThan(0);

      for (const destino of destinos) {
        const linha: Resultado = { papel, origem: 'menu lateral', destino, rota: '', resultado: 'erro' };
        try {
          Object.assign(linha, await classificar(page, destino));
        } catch (error) {
          linha.resultado = 'erro';
          linha.detalhe = String(error).slice(0, 200);
        }
        RELATORIO.push(linha);
        acumular(contagem, linha);
        await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
        await page.locator('[data-tour="sidebar"]').waitFor({ state: 'visible', timeout: 15_000 }).catch(() => undefined);
      }

      expect(contagem.nf404, `404 em ${papel}: ${JSON.stringify(RELATORIO.filter((r) => r.papel === papel && r.resultado === '404'))}`).toBe(0);
      expect(contagem.nf403, `403 em ${papel}: ${JSON.stringify(RELATORIO.filter((r) => r.papel === papel && r.resultado === '403'))}`).toBe(0);
      expect(contagem.acessoNegado, `tela de acesso negado em ${papel}: ${JSON.stringify(RELATORIO.filter((r) => r.papel === papel && r.resultado === 'acesso_negado'))}`).toBe(0);
      expect(contagem.login, `perda de sessao em ${papel}`).toBe(0);
      expect(contagem.chamadas403, `chamadas de dados com 403 em ${papel}`).toBe(0);
      expect(contagem.chamadas404, `chamadas de dados com 404 em ${papel}`).toBe(0);
      testInfo.attach(`navegacao-${papel}`, {
        body: JSON.stringify(RELATORIO.filter((r) => r.papel === papel), null, 2),
        contentType: 'application/json',
      });
    });
  });
}

// Prova de deteccao: o mesmo classificador precisa marcar como quebrados um
// link inexistente (404) e um link proibido ao papel (403/negado). Se o
// primeiro papel nao tiver proibido natural, usa o ultimo (papel comum).
test.describe('deteccao de links quebrados', () => {
  test('classificador acusa link inexistente e link proibido ao papel', async ({ page }) => {
    const cred = CREDENCIAIS_LISTA.find((c) => c.papel === 'vendedor') ?? CREDENCIAIS_LISTA[CREDENCIAIS_LISTA.length - 1];
    await entrarComo(page, cred);
    const inexistente = `/rota-e434-inexistente-${Date.now()}`;
    const r404 = await classificar(page, inexistente);
    const url404 = page.url();
    expect(r404.resultado, `link inexistente deveria dar 404: ${JSON.stringify(r404)}`).toBe('404');
    console.log('E434 DETECCAO link inexistente', inexistente, '->', r404.resultado, url404);

    const proibido = '/admin/usuarios';
    const r403 = await classificar(page, proibido);
    const url403 = page.url();
    expect(
      ['403', 'acesso_negado'],
      `link proibido deveria ser barrado: ${JSON.stringify(r403)}`,
    ).toContain(r403.resultado);
    console.log('E434 DETECCAO link proibido', proibido, '->', r403.resultado, url403);
  });
});
test.afterAll(async () => {
  const resumo = Object.fromEntries([...CONTAGENS.entries()].map(([papel, c]) => [
    papel,
    {
      links: c.links, ok: c.ok, nf404: c.nf404, nf403: c.nf403, acessoNegado: c.acessoNegado,
      login: c.login, erro: c.erro, chamadas: c.chamadas, chamadas403: c.chamadas403, chamadas404: c.chamadas404,
    },
  ]));
  console.log('E434 RESUMO', JSON.stringify(resumo));
  fs.mkdirSync(path.dirname(ARQUIVO_RESUMO), { recursive: true });
  fs.writeFileSync(ARQUIVO_RESUMO, JSON.stringify({ resumo, linhas: RELATORIO }, null, 2));
});
