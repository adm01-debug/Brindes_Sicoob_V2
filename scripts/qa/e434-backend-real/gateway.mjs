// Gateway local no formato da Supabase; registra cada chamada com o status real.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const destinos = { '/auth/v1': process.env.E434_AUTH, '/rest/v1': process.env.E434_REST, '/functions/v1': process.env.E434_EDGE };
const registro = path.join(process.env.E434_SAIDA, 'chamadas.jsonl');

http.createServer((req, res) => {
  const cors = {
    'access-control-allow-origin': req.headers.origin ?? '*',
    'access-control-allow-credentials': 'true',
    'access-control-allow-headers': req.headers['access-control-request-headers'] ?? '*',
    'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,HEAD,OPTIONS',
    'access-control-expose-headers': 'content-range,content-profile',
  };
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); res.end(); return; }
  const corpo = [];
  req.on('data', (parte) => corpo.push(parte));
  // Numa recusa, o pedido (de usuário fictício) fica no registro para achar a tela que o fez.
  const anotar = (status) => fs.appendFileSync(registro, `${JSON.stringify({ t: Date.now(), metodo: req.method, rota: req.url.split('?')[0], status, ...(status === 403 && { pedido: Buffer.concat(corpo).toString().slice(0, 300) }) })}\n`);
  const prefixo = Object.keys(destinos).find((p) => req.url.startsWith(`${p}/`));
  if (!prefixo) { anotar(501); res.writeHead(501, cors); res.end(); return; }
  const alvo = new URL(req.url.slice(prefixo.length), destinos[prefixo]);
  const ida = http.request(alvo, { method: req.method, headers: { ...req.headers, host: alvo.host } }, (volta) => {
    anotar(volta.statusCode);
    const cabecalhos = Object.fromEntries(Object.entries(volta.headers).filter(([k]) => !k.startsWith('access-control-')));
    res.writeHead(volta.statusCode, { ...cabecalhos, ...cors });
    volta.pipe(res);
  });
  ida.on('error', () => { anotar(502); res.writeHead(502, cors); res.end(); });
  req.pipe(ida);
}).listen(Number(process.env.E434_GATEWAY_PORT), '0.0.0.0');
