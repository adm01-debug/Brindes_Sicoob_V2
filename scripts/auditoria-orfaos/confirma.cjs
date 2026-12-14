// Confirma cada órfão por grep do caminho e dos exports em src/ (fora do próprio arquivo e de outros órfãos).
const fs = require('fs'), path = require('path'), cp = require('child_process')
const REPO = process.argv[2]
const scan = JSON.parse(fs.readFileSync(path.join(REPO, '.orfaos/scan.json'), 'utf8'))
const orf = new Set(scan.orfaos.map(o => o.arquivo))
const sh = c => { try { return cp.execSync(c, { cwd: REPO, maxBuffer: 1e8, shell: '/bin/bash' }).toString().trim() } catch (e) { return (e.stdout || '').toString().trim() } }
for (const o of scan.orfaos) {
  const noExt = o.arquivo.replace(/^src\//, '').replace(/\.(tsx?|jsx?)$/, '').replace(/\/index$/, '')
  const cmdPath = `grep -rnE "['\\"](@/|\\.{1,2}/[^'\\"]*)?${noExt.split('/').pop()}['\\"]" src --include=*.ts --include=*.tsx | grep -v '^${o.arquivo}:'`
  const outPath = sh(cmdPath).split('\n').filter(Boolean)
  const vivos = outPath.filter(l => !orf.has(l.split(':')[0]) && !/\.(test|spec|stories)\./.test(l))
  const exp = o.exports.filter(e => e !== 'default').slice(0, 4)
  let expHits = []
  if (exp.length) {
    const cmdExp = `grep -rnwE "${exp.join('|')}" src --include=*.ts --include=*.tsx | grep -v '^${o.arquivo}:'`
    expHits = sh(cmdExp).split('\n').filter(Boolean).filter(l => !orf.has(l.split(':')[0]))
    o.grep_exports = { cmd: cmdExp, linhas_em_codigo_vivo: expHits.length, amostra: expHits.slice(0, 3) }
  }
  o.grep_caminho = { cmd: cmdPath, linhas: outPath.length, em_codigo_vivo: vivos.length, amostra: vivos.slice(0, 3) }
  o.criado_em = sh(`git log --diff-filter=A --follow --format='%h %ad %s' --date=short -- '${o.arquivo}' | tail -1`)
  o.ultimo_commit = sh(`git log -1 --format='%h %ad %s' --date=short -- '${o.arquivo}'`)
  o.linhas = Number(sh(`wc -l < '${o.arquivo}'`))
}
fs.writeFileSync(path.join(REPO, '.orfaos/scan.json'), JSON.stringify(scan, null, 1))
const susp = scan.orfaos.filter(o => o.grep_caminho.em_codigo_vivo > 0)
console.log('orfaos', scan.orfaos.length, 'com import textual em codigo vivo (revisar):', susp.length)
for (const o of susp) console.log(o.arquivo, '<-', o.grep_caminho.amostra[0])
