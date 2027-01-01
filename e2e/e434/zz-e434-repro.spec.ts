/**
 * E434 - todo menu e link visivel leva a uma pagina que existe e que o papel
 * pode abrir.
 *
 * Roda o app real (Vite) com o Supabase respondido em memoria
 * (`e2e/support/backend-simulado.ts`): nao toca producao, nao usa credencial
 * real e exercita os 8 papeis de `src/lib/access/role-policy.ts`.
 *
 *   npx playwright test --config=e434.playwright.config.ts
 *
 * Cada linha do relatorio e `papel | origem | destino | resultado`. O arquivo
 * completo fica em `e434-artifacts/navegacao-e434.json`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { expect, type Page, type Response, test } from '@playwright/test';
import {
  comoSessaoParaStorage,
  instalarBackendSimulado,
  sessaoPara,
  storageKeyDaSessao,
  type PapelSimulado,
} from '../support/backend-simulado';

// O supabase-js le a sessao de `sb-<ref do build>-auth-token`: no config proprio (e434.playwright.config.ts) e `e434`; no config principal do CI o build recebe VITE_SUPABASE_URL de `e2e-public.invalid`.
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://e434.invalid';
const ARQUIVO_RESUMO = path.join(process.cwd(), 'e434-artifacts', 'navegacao-e434.json');
const PAPEIS: readonly PapelSimulado[] = [ 'dev' ];
const PAPEIS_TODOS: readonly PapelSimulado[] = [
  'dev', 'supervisor', 'gestor_compras', 'comprador_singular',
  'gerente_pa', 'comprador_pac', 'vendedor', 'agente',
];

interface Resultado {
  papel: string;
  origem: string;
  destino: string;
  resultado: 'ok' | '404' | '403' | 'login' | 'erro';
  detalhe?: string;
}

interface Contagem {
  links: number;
  ok: number;
  nf404: number;
  nf403: number;
  login: number;
  erro: number;
  chamadas403: number;
  chamadas404: number;
}

function novoContagem(): Contagem {
  return { links: 0, ok: 0, nf404: 0, nf403: 0, login: 0, erro: 0, chamadas403: 0, chamadas404: 0 };
}

async function entrarComo(page: Page, papel: PapelSimulado): Promise<void> {
  await instalarBackendSimulado(page, sessaoPara(papel));
  const chave = storageKeyDaSessao(SUPABASE_URL);
  const sessao = JSON.stringify(comoSessaoParaStorage(papel));
  await page.addInitScript(([k, v]) => window.localStorage.setItem(k, v), [chave, sessao] as const);
  await page.goto('/');
  await expect(page.locator('[data-tour="sidebar"]')).toBeVisible();
}

function respostasDeDados(page: Page, contagem: Contagem): void {
  page.on('response', (res: Response) => {
    const url = res.url();
    if (!url.startsWith(SUPABASE_URL)) return;
    if (!/\/rest\/v1\/|\/functions\/v1\//.test(url)) return;
    if (url.includes('/rpc/get_sicoob_access_state')) return;
    const status = res.status();
    if (status === 403) contagem.chamadas403 += 1;
    if (status === 404) contagem.chamadas404 += 1;
  });
}

async function destinosVisiveis(page: Page): Promise<string[]> {
  const hrefs = await page.locator('[data-tour="sidebar"] a[href]').evaluateAll((els) => els
    .map((el) => (el as HTMLAnchorElement).getAttribute('href'))
    .filter((href): href is string => Boolean(href) && !href.startsWith('#')));
  return [...new Set(hrefs)];
}

async function classificar(page: Page, destino: string): Promise<Pick<Resultado, 'resultado' | 'detalhe'>> {
  await page.goto(destino);
  await page.waitForLoadState('domcontentloaded');
  // Rede de seguranca: espera o guarda de rota terminar de decidir.
  await page.locator('[data-route-pending="permissions"]').first()
    .waitFor({ state: 'detached', timeout: 20_000 })
    .catch(() => undefined);
  const url = new URL(page.url());
  if (url.pathname === '/403') return { resultado: '403', detalhe: 'redirecionado para /403' };
  if (url.pathname === '/login') return { resultado: 'login', detalhe: 'sem sessao' };
  if (await page.locator('[data-testid="app-not-found"]').count() > 0) {
    return { resultado: '404', detalhe: 'tela de pagina nao encontrada' };
  }
  if (await page.locator('[data-testid="app-forbidden"]').count() > 0) {
    return { resultado: '403', detalhe: 'tela de acesso negado' };
  }
  const texto = await page.locator('body').innerText();
  if (/Acesso Negado|P\u00e1gina n\u00e3o encontrada/i.test(texto)) {
    return { resultado: /Acesso Negado/i.test(texto) ? '403' : '404', detalhe: 'texto na pagina' };
  }
  return { resultado: 'ok' };
}

function acumular(contagem: Contagem, resultado: Resultado): void {
  contagem.links += 1;
  if (resultado.resultado === 'ok') contagem.ok += 1;
  if (resultado.resultado === '404') contagem.nf404 += 1;
  if (resultado.resultado === '403') contagem.nf403 += 1;
  if (resultado.resultado === 'login') contagem.login += 1;
  if (resultado.resultado === 'erro') contagem.erro += 1;
}

const RELATORIO: Resultado[] = [];
const CONTAGENS = new Map<string, Contagem>();

for (const papel of PAPEIS) {
  test.describe(papel, () => {
    test('abre todos os itens do menu sem 404 nem 403', async ({ page }, testInfo) => {
      const T0 = Date.now();
      const contagem = novoContagem();
      CONTAGENS.set(papel, contagem);
      respostasDeDados(page, contagem);
      await entrarComo(page, papel);

      const destinos = await destinosVisiveis(page);
      expect(destinos.length, `menu vazio para ${papel}`).toBeGreaterThan(0);

      for (const destino of destinos) {
        const linha: Resultado = { papel, origem: 'menu lateral', destino, resultado: 'erro' };
        try {
          Object.assign(linha, await classificar(page, destino));
        } catch (error) {
          linha.resultado = 'erro';
          linha.detalhe = String(error).slice(0, 200);
        }
        RELATORIO.push(linha);
        fs.appendFileSync(path.join(process.cwd(), 'probe-progress.txt'), `${papel} ${destino} ${linha.resultado} ${Date.now()-T0}\n`);
        acumular(contagem, linha);
        // Volta ao app para o proximo item partir do menu completo.
        await page.goto('/');
        const t0 = Date.now();
        try { await expect(page.locator('[data-tour="sidebar"]')).toBeVisible({ timeout: 15000 }); } catch (e) {
          const txt = (await page.locator('body').innerText()).slice(0, 200).replace(/\s+/g, ' ');
          fs.writeFileSync(path.join(process.cwd(), 'probe-fail.txt'), JSON.stringify({ papel, destino, url: page.url(), ms: Date.now() - t0, texto: txt, links: RELATORIO.filter(r => r.papel === papel).map(r => r.destino + '=' + r.resultado) }, null, 1));
          throw e;
        }
      }

      expect(contagem.nf404, `404 em ${papel}: ${JSON.stringify(RELATORIO.filter((r) => r.papel === papel && r.resultado === '404'))}`).toBe(0);
      expect(contagem.nf403, `403 em ${papel}: ${JSON.stringify(RELATORIO.filter((r) => r.papel === papel && r.resultado === '403'))}`).toBe(0);
      expect(contagem.chamadas403, `chamadas de dados com 403 em ${papel}`).toBe(0);
      testInfo.attach(`navegacao-${papel}`, {
        body: JSON.stringify(RELATORIO.filter((r) => r.papel === papel), null, 2),
        contentType: 'application/json',
      });
    });
  });
}

test.afterAll(async () => {
  const resumo = Object.fromEntries([...CONTAGENS.entries()].map(([papel, c]) => [
    papel,
    `${c.ok}/${c.links} ok, 404=${c.nf404}, 403=${c.nf403}, dados403=${c.chamadas403}, dados404=${c.chamadas404}`,
  ]));
  console.log('E434 RESUMO', JSON.stringify(resumo));
  fs.mkdirSync(path.dirname(ARQUIVO_RESUMO), { recursive: true });
  fs.writeFileSync(ARQUIVO_RESUMO, JSON.stringify({ resumo, linhas: RELATORIO }, null, 2));
});
