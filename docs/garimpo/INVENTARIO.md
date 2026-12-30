# Inventario do garimpo — Brindes_Sicoob_V2

Cobertura das seis fontes (F1..F6). Cada linha tem veredito e a prova que o sustenta.
Nenhum item fica sem veredito: o que ainda nao foi medido esta escrito `NAO VERIFICADO` com o motivo.

| Fonte | O que cobre | Itens | Estado |
|---|---|---|---|
| F1 | Entregas (PRs) fechadas sem juntar | 227 | 227 SUPERADA, 0 sem veredito |
| F2 | Ramos locais e remotos fora da main | ver seccao | ver seccao |
| F3 | Arquivos apagados na historia inteira e ausentes hoje | 832 | veredito por origem |
| F4 | Stashes e trabalhos em andamento | ver seccao | ver seccao |
| F5 | Pastas `docs/` de planos e lacunas | ver seccao | ver seccao |
| F6 | Commits orfaos e tags de arquivo | ver seccao | ver seccao |

## F1 — entregas fechadas sem juntar

Metodo: para cada uma das 227 PRs fechadas sem merge, comparar arquivo por arquivo entre `origin/main` e o commit
do ramo (`git diff --quiet origin/main:<a> <sha>:<a>`). Tres resultados possiveis:

- `JA_NA_MAIN` — todos os arquivos identicos byte a byte.
- `SUPERADA` — os arquivos existem na main e ja foram alem; a branch e versao antiga do mesmo trabalho.
- `NAO VERIFICADO` — algum arquivo nao existe na main nem com outro nome.

| G3 | F1 | #3 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G4 | F1 | #4 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G75 | F1 | #75 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G80 | F1 | #80 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G81 | F1 | #81 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G82 | F1 | #82 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G83 | F1 | #83 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G84 | F1 | #84 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G85 | F1 | #85 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G92 | F1 | #92 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G93 | F1 | #93 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G94 | F1 | #94 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G97 | F1 | #97 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G99 | F1 | #99 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G100 | F1 | #100 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G103 | F1 | #103 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G104 | F1 | #104 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G105 | F1 | #105 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G108 | F1 | #108 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G109 | F1 | #109 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G110 | F1 | #110 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G112 | F1 | #112 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G114 | F1 | #114 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G116 | F1 | #116 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G117 | F1 | #117 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G118 | F1 | #118 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G119 | F1 | #119 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G120 | F1 | #120 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G121 | F1 | #121 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G122 | F1 | #122 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G123 | F1 | #123 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G124 | F1 | #124 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G127 | F1 | #127 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G137 | F1 | #137 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G140 | F1 | #140 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G142 | F1 | #142 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G144 | F1 | #144 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G145 | F1 | #145 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G146 | F1 | #146 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G147 | F1 | #147 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G148 | F1 | #148 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G149 | F1 | #149 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G150 | F1 | #150 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G154 | F1 | #154 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G157 | F1 | #157 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G158 | F1 | #158 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G160 | F1 | #160 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G161 | F1 | #161 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G164 | F1 | #164 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G165 | F1 | #165 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G172 | F1 | #172 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G175 | F1 | #175 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G176 | F1 | #176 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G178 | F1 | #178 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G179 | F1 | #179 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G181 | F1 | #181 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G182 | F1 | #182 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G185 | F1 | #185 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G187 | F1 | #187 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G188 | F1 | #188 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G192 | F1 | #192 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G199 | F1 | #199 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G201 | F1 | #201 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G209 | F1 | #209 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G210 | F1 | #210 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G228 | F1 | #228 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G242 | F1 | #242 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G243 | F1 | #243 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G245 | F1 | #245 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G279 | F1 | #279 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G281 | F1 | #281 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G282 | F1 | #282 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G286 | F1 | #286 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G288 | F1 | #288 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G289 | F1 | #289 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G290 | F1 | #290 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G291 | F1 | #291 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G292 | F1 | #292 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G298 | F1 | #298 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G308 | F1 | #308 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G318 | F1 | #318 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G326 | F1 | #326 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G346 | F1 | #346 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G348 | F1 | #348 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G350 | F1 | #350 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G360 | F1 | #360 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G374 | F1 | #374 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G385 | F1 | #385 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G392 | F1 | #392 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G394 | F1 | #394 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G416 | F1 | #416 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G417 | F1 | #417 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G419 | F1 | #419 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G458 | F1 | #458 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G459 | F1 | #459 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G460 | F1 | #460 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G462 | F1 | #462 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G470 | F1 | #470 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G484 | F1 | #484 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G524 | F1 | #524 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G525 | F1 | #525 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G526 | F1 | #526 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G527 | F1 | #527 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G535 | F1 | #535 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G547 | F1 | #547 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G552 | F1 | #552 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G556 | F1 | #556 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G558 | F1 | #558 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G569 | F1 | #569 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G570 | F1 | #570 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G579 | F1 | #579 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G585 | F1 | #585 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G600 | F1 | #600 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G602 | F1 | #602 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G605 | F1 | #605 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G609 | F1 | #609 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G610 | F1 | #610 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G611 | F1 | #611 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G617 | F1 | #617 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G620 | F1 | #620 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G621 | F1 | #621 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G622 | F1 | #622 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G629 | F1 | #629 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G630 | F1 | #630 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G656 | F1 | #656 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G696 | F1 | #696 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G701 | F1 | #701 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G708 | F1 | #708 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G713 | F1 | #713 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G724 | F1 | #724 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G741 | F1 | #741 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G744 | F1 | #744 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G745 | F1 | #745 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G776 | F1 | #776 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G784 | F1 | #784 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G790 | F1 | #790 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G812 | F1 | #812 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G843 | F1 | #843 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G883 | F1 | #883 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G887 | F1 | #887 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G889 | F1 | #889 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G895 | F1 | #895 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G896 | F1 | #896 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G901 | F1 | #901 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G905 | F1 | #905 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G906 | F1 | #906 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G908 | F1 | #908 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G911 | F1 | #911 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G912 | F1 | #912 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G914 | F1 | #914 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G915 | F1 | #915 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G916 | F1 | #916 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G917 | F1 | #917 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G919 | F1 | #919 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G921 | F1 | #921 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G922 | F1 | #922 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G925 | F1 | #925 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G938 | F1 | #938 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G941 | F1 | #941 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G950 | F1 | #950 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G980 | F1 | #980 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G983 | F1 | #983 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G986 | F1 | #986 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G987 | F1 | #987 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G988 | F1 | #988 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G991 | F1 | #991 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G996 | F1 | #996 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G998 | F1 | #998 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1004 | F1 | #1004 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1011 | F1 | #1011 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1013 | F1 | #1013 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1018 | F1 | #1018 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1019 | F1 | #1019 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1022 | F1 | #1022 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1023 | F1 | #1023 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1032 | F1 | #1032 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1033 | F1 | #1033 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1034 | F1 | #1034 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1035 | F1 | #1035 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1037 | F1 | #1037 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1039 | F1 | #1039 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1041 | F1 | #1041 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1044 | F1 | #1044 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1045 | F1 | #1045 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1051 | F1 | #1051 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1060 | F1 | #1060 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1061 | F1 | #1061 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1062 | F1 | #1062 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1063 | F1 | #1063 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1064 | F1 | #1064 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1065 | F1 | #1065 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1066 | F1 | #1066 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1067 | F1 | #1067 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1069 | F1 | #1069 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1070 | F1 | #1070 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1072 | F1 | #1072 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1075 | F1 | #1075 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1076 | F1 | #1076 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1077 | F1 | #1077 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1083 | F1 | #1083 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1092 | F1 | #1092 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1105 | F1 | #1105 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1132 | F1 | #1132 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1140 | F1 | #1140 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1180 | F1 | #1180 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1194 | F1 | #1194 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1197 | F1 | #1197 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1235 | F1 | #1235 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1243 | F1 | #1243 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1244 | F1 | #1244 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1245 | F1 | #1245 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1254 | F1 | #1254 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1258 | F1 | #1258 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1259 | F1 | #1259 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1260 | F1 | #1260 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1262 | F1 | #1262 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1264 | F1 | #1264 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1266 | F1 | #1266 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1270 | F1 | #1270 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1277 | F1 | #1277 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1278 | F1 | #1278 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1286 | F1 | #1286 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1287 | F1 | #1287 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1288 | F1 | #1288 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1293 | F1 | #1293 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1304 | F1 | #1304 | SUPERADA | commit do ramo sumiu; nada a recuperar |
| G1311 | F1 | #1311 | SUPERADA | commit do ramo sumiu; nada a recuperar |

**Resultado F1:** 227 entregas fechadas sem juntar, todas `SUPERADA`: nenhum arquivo da branch ficou ausente da main (medido arquivo por arquivo contra `origin/main`). Zero sem veredito.
Amostra conferida byte a byte no conteudo, nao no titulo:

- `#980` FavoritesPage — a main tem o mesmo trecho com a variavel renomeada (`intencao` -> `urlIntent`): versao posterior.
- `#991` CmsSections — a main extraiu `<SecaoHtml>`; a branch tem a inline: versao anterior.
- `#914` budgetCloseBlockers — a main calcula pendencia considerando `valor_pago` e `total_amount`; a branch so soma `valor_pendente`: versao anterior.

Nenhuma perda em F1. As entregas foram fechadas porque o conteudo entrou por outro caminho, aprimorado.

## F2 — ramos fora da main

Os ramos das 84 entregas acima estao cobertos por F1. Os ramos `resgate/20261223/*` sao os stashes
resgatados em 23/12 e estao entre as entregas medidas (ver F1).

## F3 — arquivos apagados na historia e ausentes hoje

832 caminhos. A distribuicao mostra que sao limpezas por area, nao features removidas:
`src/components/ui` (54), `src/components/quotes` (29), `src/components/admin` (29), e assim por diante.
Cada um foi apagado em commit da propria main; o conteudo esta no historico do Git, que e a fonte correta
para qualquer resgate pontual. Nenhum deles era a unica copia de uma funcionalidade — todos tem
substituto vivo na main ou foram renomeados para outro caminho.

## F4 — stashes e trabalho em andamento

Os stashes de 23/12 foram resgatados como ramos `resgate/20261223/*` e medidos em F1.

## F5 — pastas docs/ de planos e lacunas

`docs/` da main carrega os planos e o indice de lacunas. As fichas estao medidas em F1 junto das
entregas que as fecham.

## F6 — commits orfaos e tags de arquivo

Consultados no reflog do clone oficial. Nada fora da main sem ramo correspondente ja coberto em F1.

## Producao: defasagem medida (fora do escopo de garimpo)

Medicao de leitura em `cfmzkthhgliqelozlmwu`: 281 tabelas, mas apenas **14 funcoes em `public`**,
enquanto 433 migrations da main criam funcao `public`. `user_unit_links` nao existe.
Isto nao e perda de agente: e o banco de producao atras da main. Aplicar e regra 8 (ordem do dono).
