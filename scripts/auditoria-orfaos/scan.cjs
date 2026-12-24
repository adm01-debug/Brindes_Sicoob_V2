// Scanner de órfãos em src/: grafo de imports a partir das entradas reais.
// uso: node scan.cjs <repo> <saida.json>
const fs = require('fs')
const path = require('path')
const REPO = path.resolve(process.argv[2])
const OUT = process.argv[3]
const ts = require(path.join(REPO, 'node_modules/typescript'))
const SRC = path.join(REPO, 'src')
const EXT = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']

function walk(d, acc = []) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name)
    if (e.isDirectory()) walk(p, acc)
    else if (EXT.some(x => e.name.endsWith(x))) acc.push(p)
  }
  return acc
}
const files = walk(SRC)
const extTests = ['tests', 'e2e'].map(d => path.join(REPO, d)).filter(d => fs.existsSync(d)).flatMap(d => walk(d))
const fileSet = new Set([...files, ...extTests])
const isTestLike = f => /(\.test\.|\.spec\.|\.stories\.)/.test(f) || /\/src\/(test|tests)\//.test(f) || /\/__tests__\//.test(f) || /\/__mocks__\//.test(f)

function resolveSpec(from, spec) {
  let base
  if (spec.startsWith('@/')) base = path.join(SRC, spec.slice(2))
  else if (spec.startsWith('.')) base = path.resolve(path.dirname(from), spec)
  else if (spec.startsWith('/src/')) base = path.join(REPO, spec)
  else return null
  base = base.replace(/\?.*$/, '')
  const cands = [base, ...EXT.map(e => base + e), ...EXT.map(e => path.join(base, 'index' + e))]
  if (/\.(js|jsx)$/.test(base)) cands.push(base.replace(/\.jsx?$/, '.ts'), base.replace(/\.jsx?$/, '.tsx'))
  for (const c of cands) if (fileSet.has(c)) return c
  if (fs.existsSync(base) && fs.statSync(base).isFile()) return base // css, json, svg...
  return null
}

function globFiles(from, pattern) {
  // import.meta.glob('./x/*.tsx') ou '@/pages/**/*.tsx'
  let base = pattern.startsWith('@/') ? path.join(SRC, pattern.slice(2)) : pattern.startsWith('/src/') ? path.join(REPO, pattern) : path.resolve(path.dirname(from), pattern)
  const rx = new RegExp('^' + base.split('**/').map(p => p.split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')).join('(?:.*/)?') + '$')
  return files.filter(f => rx.test(f))
}

// info por arquivo
const info = new Map()
function parse(f) {
  if (info.has(f)) return info.get(f)
  const text = fs.readFileSync(f, 'utf8')
  const sf = ts.createSourceFile(f, text, ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const r = { imports: [], reexports: [], starReexports: [], ownExports: new Set(), hasExport: false, globs: [], strRefs: [] }
  const add = (spec, names, kind) => { const t = resolveSpec(f, spec); r.imports.push({ spec, target: t, names, kind }) }
  function visit(n) {
    if (ts.isImportDeclaration(n) && ts.isStringLiteral(n.moduleSpecifier)) {
      const spec = n.moduleSpecifier.text
      const c = n.importClause
      if (!c) add(spec, '*side', 'side')
      else if (c.isTypeOnly) add(spec, [], 'type')
      else {
        const names = []
        if (c.name) names.push('default')
        if (c.namedBindings) {
          if (ts.isNamespaceImport(c.namedBindings)) names.push('*')
          else for (const el of c.namedBindings.elements) if (!el.isTypeOnly) names.push((el.propertyName || el.name).text)
        }
        add(spec, names, names.length ? 'value' : 'type')
      }
    } else if (ts.isExportDeclaration(n)) {
      r.hasExport = true
      if (n.moduleSpecifier && ts.isStringLiteral(n.moduleSpecifier)) {
        const t = resolveSpec(f, n.moduleSpecifier.text)
        if (!n.exportClause) r.starReexports.push({ spec: n.moduleSpecifier.text, target: t, typeOnly: n.isTypeOnly })
        else if (ts.isNamespaceExport(n.exportClause)) r.reexports.push({ target: t, from: '*', as: n.exportClause.name.text, typeOnly: n.isTypeOnly, spec: n.moduleSpecifier.text })
        else for (const el of n.exportClause.elements) r.reexports.push({ target: t, from: (el.propertyName || el.name).text, as: el.name.text, typeOnly: n.isTypeOnly || el.isTypeOnly, spec: n.moduleSpecifier.text })
      } else if (n.exportClause && ts.isNamedExports(n.exportClause)) {
        for (const el of n.exportClause.elements) r.ownExports.add(el.name.text)
      }
    } else if (ts.isExportAssignment(n)) { r.hasExport = true; r.ownExports.add('default') }
    else if (n.modifiers && n.modifiers.some(m => m.kind === ts.SyntaxKind.ExportKeyword)) {
      r.hasExport = true
      const isDef = n.modifiers.some(m => m.kind === ts.SyntaxKind.DefaultKeyword)
      if (isDef) r.ownExports.add('default')
      else if (n.name && ts.isIdentifier(n.name)) r.ownExports.add(n.name.text)
      else if (ts.isVariableStatement(n)) for (const d of n.declarationList.declarations) if (ts.isIdentifier(d.name)) r.ownExports.add(d.name.text)
    }
    if (ts.isCallExpression(n)) {
      if (n.expression.kind === ts.SyntaxKind.ImportKeyword && n.arguments[0] && ts.isStringLiteralLike(n.arguments[0])) add(n.arguments[0].text, ['*'], 'dynamic')
      else if (ts.isIdentifier(n.expression) && n.expression.text === 'require' && n.arguments[0] && ts.isStringLiteralLike(n.arguments[0])) add(n.arguments[0].text, ['*'], 'require')
      else if (ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'glob' && n.arguments[0]) {
        const pats = ts.isArrayLiteralExpression(n.arguments[0]) ? n.arguments[0].elements : [n.arguments[0]]
        for (const p of pats) if (ts.isStringLiteralLike(p)) r.globs.push(p.text)
      }
    }
    if (ts.isNewExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'URL' && n.arguments && n.arguments[0] && ts.isStringLiteralLike(n.arguments[0]) && n.arguments[0].text.startsWith('.')) add(n.arguments[0].text, ['*'], 'url')
    ts.forEachChild(n, visit)
  }
  visit(sf)
  info.set(f, r)
  return r
}

// Resolve um nome exportado de um arquivo até o(s) arquivo(s) que o definem, marcando barrels no caminho.
function demand(file, name, visitSym) {
  const key = file + '#' + name
  if (visitSym.has(key)) return
  visitSym.add(key)
  reach(file, 'barrel-path')
  const r = parse(file)
  if (name === '*') {
    for (const re of r.reexports) if (re.target && !re.typeOnly) demand(re.target, re.from, visitSym)
    for (const st of r.starReexports) if (st.target && !st.typeOnly) demand(st.target, '*', visitSym)
    markUsed(file)
    return
  }
  if (r.ownExports.has(name)) { markUsed(file); return }
  for (const re of r.reexports) if (re.as === name && re.target && !re.typeOnly) { demand(re.target, re.from, visitSym); return }
  for (const st of r.starReexports) if (st.target && !st.typeOnly) {
    const before = visitSym.size
    if (exportsName(st.target, name, new Set())) { demand(st.target, name, visitSym); return }
    void before
  }
  markUsed(file) // nome não encontrado: conservador, conta o arquivo como usado
}
function exportsName(file, name, seen) {
  if (seen.has(file)) return false
  seen.add(file)
  const r = parse(file)
  if (r.ownExports.has(name)) return true
  if (r.reexports.some(re => re.as === name)) return true
  return r.starReexports.some(st => st.target && exportsName(st.target, name, seen))
}

const reached = new Map() // arquivo -> motivo
const used = new Set() // arquivos cujo código próprio é usado
const queue = []
function reach(f, why) { if (!reached.has(f)) { reached.set(f, why); } }
function markUsed(f) { if (!used.has(f)) { used.add(f); reach(f, 'used'); queue.push(f) } }

function run(entries) {
  for (const e of entries) markUsed(e)
  const visitSym = new Set()
  while (queue.length) {
    const f = queue.shift()
    if (!fileSet.has(f)) continue
    const r = parse(f)
    for (const im of r.imports) {
      if (!im.target || im.kind === 'type') continue
      if (!fileSet.has(im.target)) { reach(im.target, 'asset'); continue }
      if (im.names === '*side') { markUsed(im.target); continue }
      for (const n of im.names) demand(im.target, n, visitSym)
    }
    for (const g of r.globs) for (const gf of globFiles(f, g)) markUsed(gf)
  }
}

// Apelidos do vite.config.ts que apontam um pacote para um arquivo de src/
// (ex.: 'trim-canvas' -> src/lib/vendor/trim-canvas.ts) são importados por
// dependências em node_modules, não por src/: entram como entrada.
function viteAliasEntries() {
  const cfg = path.join(REPO, 'vite.config.ts')
  if (!fs.existsSync(cfg)) return []
  const rx = /['"]([^'"@][^'"]*)['"]\s*:\s*path\.resolve\(\s*__dirname\s*,\s*['"](\.\/src\/[^'"]+)['"]\s*\)/g
  const out = []
  for (const m of fs.readFileSync(cfg, 'utf8').matchAll(rx)) {
    const target = path.join(REPO, m[2])
    if (fileSet.has(target)) out.push(target)
  }
  return out
}

const ENTRIES = [path.join(SRC, 'main.tsx'), ...viteAliasEntries()]
run(ENTRIES)
const prodUsed = new Set(used)
const prodReached = new Set(reached.keys())

// Segundo passo: o que os testes/stories alcançam (para marcar "usado só por teste")
const testEntries = [...files.filter(isTestLike), ...extTests]
used.clear(); reached.clear()
run(testEntries)
const testUsed = new Set(used)

// Quem importa cada arquivo (para ilhas)
const importers = new Map()
for (const f of files) {
  const r = parse(f)
  for (const im of r.imports) if (im.target && fileSet.has(im.target)) { if (!importers.has(im.target)) importers.set(im.target, new Set()); importers.get(im.target).add(f) }
  for (const re of [...r.reexports, ...r.starReexports]) if (re.target && fileSet.has(re.target)) { if (!importers.has(re.target)) importers.set(re.target, new Set()); importers.get(re.target).add(f) }
}

const rel = f => path.relative(REPO, f)
// alcançável também: barrel atravessado e arquivo consumido só como tipo por código vivo (transitivo entre tipos)
const typeReached = new Set()
const tq = [...prodUsed]
while (tq.length) {
  const f = tq.shift()
  if (!fileSet.has(f)) continue
  for (const im of parse(f).imports) if (im.kind === "type" && im.target && fileSet.has(im.target) && !prodUsed.has(im.target) && !typeReached.has(im.target)) { typeReached.add(im.target); tq.push(im.target) }
  for (const re of [...parse(f).reexports, ...parse(f).starReexports]) if ((re.typeOnly || typeReached.has(f)) && re.target && fileSet.has(re.target) && !prodUsed.has(re.target) && !typeReached.has(re.target)) { typeReached.add(re.target); tq.push(re.target) }
}
const orphans = []
const reachKind = {}
for (const f of files) {
  if (prodUsed.has(f)) { reachKind.codigo = (reachKind.codigo || 0) + 1; continue }
  if (prodReached.has(f)) { reachKind.barrel = (reachKind.barrel || 0) + 1; continue }
  if (typeReached.has(f)) { reachKind.so_tipo = (reachKind.so_tipo || 0) + 1; continue }
  if (isTestLike(f)) continue
  const r = parse(f)
  const onlyTypes = r.hasExport && r.ownExports.size === 0 && r.reexports.length === 0 && r.starReexports.length === 0
  const imps = [...(importers.get(f) || [])].map(rel)
  orphans.push({
    arquivo: rel(f),
    tem_export: r.hasExport,
    exports: [...r.ownExports].slice(0, 15),
    importado_por: imps,
    importado_por_producao: imps.filter(i => prodUsed.has(path.join(REPO, i))),
    so_reexportado_em_barrel: prodReached.has(f) === false && imps.length > 0 && imps.every(i => { const ir = parse(path.join(REPO, i)); return [...ir.reexports, ...ir.starReexports].some(x => x.target === f) }),
    barrel_vivo_reexporta: imps.some(i => prodReached.has(path.join(REPO, i)) && [...parse(path.join(REPO, i)).reexports, ...parse(path.join(REPO, i)).starReexports].some(x => x.target === f)),
    usado_por_teste: testUsed.has(f),
    so_tipos: onlyTypes || /\.d\.ts$/.test(f),
  })
}
const porPasta = {}
for (const o of orphans) { const k = o.arquivo.split('/').slice(0, 3).join('/'); porPasta[k] = (porPasta[k] || 0) + 1 }
const out = {
  gerado_em_commit: require('child_process').execSync('git rev-parse --short HEAD', { cwd: REPO }).toString().trim(),
  entradas: ENTRIES.map(rel),
  alcance_por_tipo: reachKind,
  totais: { arquivos_src: files.length, testes_e_stories: testEntries.length, alcancaveis_producao: prodUsed.size, orfaos: orphans.length, orfaos_com_export: orphans.filter(o => o.tem_export).length },
  por_pasta: Object.fromEntries(Object.entries(porPasta).sort((a, b) => b[1] - a[1])),
  orfaos: orphans.sort((a, b) => a.arquivo.localeCompare(b.arquivo)),
}
fs.mkdirSync(path.dirname(OUT), { recursive: true })
fs.writeFileSync(OUT, JSON.stringify(out, null, 1))
console.log(JSON.stringify(out.totais), '\n', JSON.stringify(out.por_pasta))
