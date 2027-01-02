/**
 * E434 - cada papel do banco faz login de verdade e abre todos os menus e links internos que vê.
 * Sem papel, permissão ou resposta simulada. Falha com 404, 403, tela de acesso negado,
 * volta ao login ou chamada de dados com 403/404. E434_INJETAR=1 planta dois links ruins.
 */
import { execFileSync } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import { expect, type Page, test } from '@playwright/test';

const env = (nome: string): string => {
  const valor = process.env[nome];
  if (!valor) throw new Error(`falta ${nome} (rode subir.sh e carregue ambiente.sh)`);
  return valor;
};
const PAPEIS = ['admin', 'manager', 'dev', 'supervisor', 'gestor_compras', 'comprador_singular', 'gerente_pa', 'comprador_pac', 'vendedor'];
const GATEWAY = `http://127.0.0.1:${env('E434_GATEWAY_PORT')}`;
const sql = (comando: string) => execFileSync('psql', [env('E434_ADMIN_URL'), '-v', 'ON_ERROR_STOP=1', '-qAtc', comando]).toString().trim();

function totp(segredo: string): string {
  const alfabeto = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = [...segredo.replace(/=/g, '')].map((c) => alfabeto.indexOf(c).toString(2).padStart(5, '0')).join('');
  const chave = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
  const contador = Buffer.alloc(8);
  contador.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const h = createHmac('sha1', chave).update(contador).digest();
  return String((h.readUInt32BE(h[h.length - 1]! & 0xf) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

async function auth<T>(rota: string, token: string, corpo: unknown): Promise<T> {
  const r = await fetch(`${env('E434_AUTH')}${rota}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  if (!r.ok) throw new Error(`${rota}: ${r.status} ${await r.text()}`);
  return r.json() as Promise<T>;
}

// Vínculo fictício de cooperativa e PA, como o de qualquer usuário real; as telas continuam vazias.
const COOPERATIVA = 'e4340000-0000-4000-8000-000000000001';
const PA = 'e4340000-0000-4000-8000-000000000002';

async function criarUsuario(papel: string) {
  const email = `${papel.replace(/_/g, '-')}-${randomBytes(4).toString('hex')}@e434.invalid`;
  const senha = `E434!${randomBytes(12).toString('base64url')}`;
  const { id } = await auth<{ id: string }>('/admin/users', env('E434_SERVICO'), { email, password: senha, email_confirm: true });
  sql(`insert into public.profiles (user_id, full_name, email, is_active) values ('${id}', 'Teste ${papel}', '${email}', true)
       on conflict (user_id) do update set is_active = true, deleted_at = null;
       delete from public.user_roles where user_id = '${id}';
       insert into public.user_roles (user_id, role) values ('${id}', '${papel}');
       insert into public.cooperativas (id, nome, codigo) values ('${COOPERATIVA}', 'Cooperativa de teste', 'E434') on conflict do nothing;
       insert into public.postos_atendimento (id, cooperativa_id, nome, codigo) values ('${PA}', '${COOPERATIVA}', 'PA de teste', 'E434') on conflict do nothing;
       update public.profiles set cooperativa_id = '${COOPERATIVA}', pa_id = '${PA}' where user_id = '${id}';`);
  const { access_token } = await auth<{ access_token: string }>('/token?grant_type=password', env('E434_ANON'), { email, password: senha });
  const fator = await auth<{ id: string; totp: { secret: string } }>('/factors', access_token, { factor_type: 'totp' });
  const desafio = await auth<{ id: string }>(`/factors/${fator.id}/challenge`, access_token, {});
  await auth(`/factors/${fator.id}/verify`, access_token, { challenge_id: desafio.id, code: totp(fator.totp.secret) });
  return { email, senha, segredo: fator.totp.secret };
}

async function assentar(page: Page) {
  await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => undefined);
  await page.locator('[data-route-pending]').first().waitFor({ state: 'detached', timeout: 15_000 }).catch(() => undefined);
}

// O tour de boas-vindas cobre a tela no primeiro acesso: dispensado como a pessoa faria.
async function dispensarTour(page: Page) {
  const pular = page.getByRole('button', { name: 'Pular', exact: true });
  await page.addLocatorHandler(pular, () => pular.click());
}

async function entrar(page: Page, u: Awaited<ReturnType<typeof criarUsuario>>) {
  await dispensarTour(page);
  // Telas de gestor podem pedir o segundo fator de novo: a pessoa digita o código e segue.
  const pedido = page.getByRole('dialog').filter({ has: page.getByRole('button', { name: /verificar/i }) });
  await page.goto('/login');
  await page.getByTestId('login-email-input').fill(u.email);
  await page.getByTestId('login-password-input').fill(u.senha);
  await page.getByTestId('login-submit').click();
  const codigo = page.getByRole('dialog').locator('input');
  const menu = page.locator('[data-tour="sidebar"]');
  await expect(codigo.or(menu).first()).toBeVisible();
  await assentar(page);
  if (await codigo.count()) {
    await codigo.first().fill(totp(u.segredo));
    const verificar = page.getByRole('dialog').getByRole('button', { name: /verificar/i });
    if (await verificar.isEnabled().catch(() => false)) await verificar.click().catch(() => undefined);
  }
  await expect(menu).toBeVisible();
  await assentar(page);
  await page.addLocatorHandler(pedido, async () => {
    await pedido.locator('input').first().fill(totp(u.segredo));
    await pedido.getByRole('button', { name: /verificar/i }).click({ timeout: 3_000 }).catch(() => undefined);
  });
}

async function classificar(page: Page): Promise<string> {
  const { pathname } = new URL(page.url());
  if (pathname === '/403') return '403';
  if (pathname === '/login') return 'login';
  if (await page.getByTestId('app-not-found').count()) return '404';
  if (await page.getByTestId('app-forbidden').count()) return '403';
  if (await page.getByRole('dialog').filter({ hasText: /dois fatores|autentica|MFA/i }).count()) return 'mfa';
  const texto = await page.locator('body').innerText();
  // Só título: a tela /status cita "Acesso negado (403)" numa tabela de rotas.
  if (await page.getByRole('heading', { name: /Acesso (Negado|Restrito)|sem permissão/i }).count()) return '403';
  if (/Página não encontrada/i.test(texto)) return '404';
  if (/Algo deu errado|Erro ao carregar a página/i.test(texto)) return 'erro';
  return 'ok';
}

// Abre grupos e submenus recolhidos e devolve os hrefs internos visíveis na tela atual.
async function links(page: Page): Promise<string[]> {
  const recolhidos = page.locator('[data-tour="sidebar"] button[aria-expanded="false"]:visible');
  for (let i = 0; i < 40 && (await recolhidos.count()); i += 1) {
    if (!(await recolhidos.first().click({ timeout: 2_000 }).then(() => true, () => false))) break;
    await page.waitForTimeout(150);
  }
  return page.locator('a[href^="/"]:visible').evaluateAll((els) => els.map((el) => el.getAttribute('href')!.split('#')[0]!).filter(Boolean));
}

interface Linha { origem: string; item: string; destino: string; aberta: string; resultado: string }

for (const papel of PAPEIS) {
  test(papel, async ({ page, browser }) => {
    const linhas: Linha[] = [];
    const chamadas: { pagina: string; metodo: string; rota: string; status: number }[] = [];
    let total = 0;
    const observar = (alvo: Page) => alvo.on('response', (r) => {
      if (!r.url().startsWith(GATEWAY) || r.request().method() === 'OPTIONS') return;
      total += 1;
      if (r.status() >= 400) chamadas.push({ pagina: new URL(alvo.url()).pathname, metodo: r.request().method(), rota: new URL(r.url()).pathname, status: r.status() });
    });
    observar(page);
    const usuario = await criarUsuario(papel);
    await entrar(page, usuario);
    console.log(`  ${papel} entrou`);

    const fila = new Map<string, string>(); // destino -> tela onde o link apareceu
    const colher = async (alvo: Page, origem: string) => {
      for (const href of await links(alvo)) if (!fila.has(href)) fila.set(href, origem);
    };
    if (process.env.E434_INJETAR) {
      fila.set('/rota-que-nao-existe-e434', 'link plantado');
      if (papel === 'vendedor') fila.set('/admin/usuarios', 'link plantado');
    }
    await colher(page, '/');

    // Menus suspensos do topo: cada item é clicado, inclusive os que não são <a>.
    const gatilhos = page.locator('header [aria-haspopup="menu"]:visible');
    for (let g = 0; g < (await gatilhos.count()); g += 1) {
      await gatilhos.nth(g).click();
      const itens = await page.getByRole('menuitem').allInnerTexts();
      await page.keyboard.press('Escape');
      for (let i = 0; i < itens.length; i += 1) {
        if (/sair|tema|claro|escuro/i.test(itens[i]!)) continue;
        await page.goto('/');
        await assentar(page);
        await gatilhos.nth(g).click();
        await page.getByRole('menuitem').nth(i).click();
        await assentar(page);
        const url = new URL(page.url());
        linhas.push({ origem: 'menu do topo', item: itens[i]!.replace(/\s+/g, ' ').trim(), destino: url.pathname, aberta: url.pathname, resultado: await classificar(page) });
      }
      await page.goto('/');
      await assentar(page);
    }

    console.log(`  ${papel} menus do topo: ${linhas.length}`);
    // Celular: a navegação móvel tem itens próprios.
    const celular = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState: await page.context().storageState() });
    const telefone = await celular.newPage();
    observar(telefone);
    await dispensarTour(telefone);
    await telefone.goto('/');
    await assentar(telefone);
    await colher(telefone, '/ (celular)');
    const hamburguer = telefone.getByRole('button', { name: /abrir menu|^menu$|mais/i }).first();
    if (await hamburguer.isVisible().catch(() => false)) {
      await hamburguer.click();
      await telefone.waitForTimeout(500);
      await colher(telefone, 'menu do celular');
    }
    await celular.close();

    // Percurso em largura: todo link que aparecer em qualquer tela aberta também é aberto.
    for (const [destino, origem] of fila) {
      expect(fila.size, 'percurso sem fim').toBeLessThan(400);
      const noMenu = page.locator(`[data-tour="sidebar"] a[href="${destino}"]:visible`).first();
      const clicou = (await noMenu.count()) > 0 && (await noMenu.click({ timeout: 3_000 }).then(() => true, () => false));
      if (!clicou) await page.goto(destino);
      await assentar(page);
      const segundoFator = page.getByRole('dialog').filter({ has: page.getByRole('button', { name: /verificar/i }) });
      if (destino.startsWith('/gestor')) await segundoFator.waitFor({ timeout: 6_000 }).catch(() => undefined);
      const pediu = (await segundoFator.count()) > 0;
      if (await segundoFator.count()) {
        await segundoFator.locator('input').first().fill(totp(usuario.segredo));
        await segundoFator.getByRole('button', { name: /verificar/i }).click({ timeout: 3_000 }).catch(() => undefined);
        await segundoFator.waitFor({ state: 'hidden', timeout: 15_000 }).catch(() => undefined);
        await assentar(page);
      }
      const url = new URL(page.url());
      if (pediu) console.log(`CODIGO ${papel} ${destino} digitado -> aberta=${url.pathname} resultado=${await classificar(page)} titulo=${(await page.locator('main h1, main h2, h1').first().innerText().catch(() => '-')).slice(0, 50)}`);
      linhas.push({ origem, item: clicou ? 'clique no menu' : 'link aberto', destino, aberta: url.pathname + url.search, resultado: await classificar(page) });
      console.log(`  ${papel} ${linhas.length}/${fila.size} ${destino} ${linhas.at(-1)!.resultado}`);
      await colher(page, url.pathname);
    }

    const ruins = linhas.filter((l) => l.resultado !== 'ok');
    const proibidas = chamadas.filter((c) => c.status === 403 || c.status === 404);
    fs.writeFileSync(`${env('E434_SAIDA')}/${papel}.json`, JSON.stringify({ papel, total, linhas, chamadas }, null, 1));
    console.log(`E434 ${papel}: links=${linhas.length} ok=${linhas.length - ruins.length} ruins=${ruins.length} chamadas=${total} 403/404=${proibidas.length} outros>=400=${chamadas.length - proibidas.length}`);
    expect.soft(ruins, `links ruins de ${papel}`).toEqual([]);
    expect.soft(proibidas, `chamadas 403/404 de ${papel}`).toEqual([]);
  });
}
