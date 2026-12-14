// Rotas registradas sem nenhum link/menu/navigate vindo de código vivo.
const fs = require('fs'), path = require('path')
const REPO = process.argv[2]
const scan = JSON.parse(fs.readFileSync(path.join(REPO, '.orfaos/scan.json'), 'utf8'))
const orf = new Set(scan.orfaos.map(o => o.arquivo))
const walk = (d, a = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? walk(p, a) : /\.(ts|tsx)$/.test(e.name) && a.push(p) } return a }
const files = walk(path.join(REPO, 'src')).map(f => path.relative(REPO, f)).filter(f => !f.startsWith('src/routes/') && !orf.has(f) && !/\.(test|spec)\./.test(f))
const REG = new Set(["src/lib/rbac/route-matrix.ts","src/lib/access/role-policy.ts","src/lib/navigation/restricted-routes.ts","src/components/common/PersistentBreadcrumbs.tsx","src/components/layout/SkeletonLoaders.tsx","src/hooks/useCurrentSection.ts","src/components/admin/connections/secretImpactMap.ts"])
const NAV = /(to=|to:|navigate|href|url:|path:|<Link|location|push\(|redirect|route:|link:)/
const texts = files.filter(f => !REG.has(f)).map(f => [f, fs.readFileSync(path.join(REPO, f), 'utf8')])
const dir = 'src/routes/config'
const routes = []
for (const f of [...fs.readdirSync(path.join(REPO, dir)).map(x => dir + '/' + x), 'src/routes/clientRoutes.ts']) {
  const t = fs.readFileSync(path.join(REPO, f), 'utf8')
  t.split('\n').forEach((l, i) => { for (const m of l.matchAll(/path:\s*["'`]([^"'`]+)["'`]/g)) routes.push({ path: m[1], file: f + ':' + (i + 1) }) })
}
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const out = []; const all = []
for (const r of routes) {
  const p = r.path
  if (p === '*' || p === '/') continue
  const stat = p.split('/:')[0].replace(/\/$/, '')
  const tail = p.includes(':') ? '(/|\\$\\{|["\'`?#])' : '(["\'`?#]|/?\\$\\{)'
  const rx = new RegExp('["\'`}]' + esc(stat) + tail)
  const hits = []
  for (const [f, t] of texts) t.split('\n').forEach((l, i) => { if (rx.test(l) && NAV.test(l)) hits.push(f + ':' + (i + 1)) })
  r.referencias = hits.slice(0, 5)
  if (!hits.length) out.push(r); all.push(r)
}
fs.writeFileSync(path.join(REPO, '.orfaos/rotas.json'), JSON.stringify({ total: routes.length, sem_link: out, todas: all }, null, 1))
console.log('rotas', routes.length, 'sem link', out.length)
for (const r of out) console.log(r.path, '\t', r.file)
