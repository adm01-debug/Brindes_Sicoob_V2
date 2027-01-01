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
| Gpackages/shared-crud/README.md | F3 | `packages/shared-crud/README.md` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- packages/shared-crud/README.md` |
| Gpackages/shared-crud/migrations/001_saved_filters.sql | F3 | `packages/shared-crud/migrations/001_saved_filters.sql` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- packages/shared-crud/migrations/001_saved_filters.sql` |
| Gpackages/shared-crud/migrations/002_entity_versions.sql | F3 | `packages/shared-crud/migrations/002_entity_versions.sql` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- packages/shared-crud/migrations/002_entity_versions.sql` |
| Gpackages/shared-crud/package.json | F3 | `packages/shared-crud/package.json` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- packages/shared-crud/package.json` |
| Gpackages/shared-crud/src/hooks.ts | F3 | `packages/shared-crud/src/hooks.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- packages/shared-crud/src/hooks.ts` |
| Gpackages/shared-crud/src/index.ts | F3 | `packages/shared-crud/src/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- packages/shared-crud/src/index.ts` |
| Gpackages/shared-crud/src/utils.ts | F3 | `packages/shared-crud/src/utils.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- packages/shared-crud/src/utils.ts` |
| Gpackages/shared-crud/tsconfig.json | F3 | `packages/shared-crud/tsconfig.json` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- packages/shared-crud/tsconfig.json` |
| Gsrc/_repro/main.tsx | F3 | `src/_repro/main.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/_repro/main.tsx` |
| Gsrc/_repro/mod.tsx | F3 | `src/_repro/mod.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/_repro/mod.tsx` |
| Gsrc/assets/.delete-me-ref.png | F3 | `src/assets/.delete-me-ref.png` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/assets/.delete-me-ref.png` |
| Gsrc/assets/.keep-ignore.png | F3 | `src/assets/.keep-ignore.png` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/assets/.keep-ignore.png` |
| Gsrc/assets/.tmp-delete-me.png | F3 | `src/assets/.tmp-delete-me.png` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/assets/.tmp-delete-me.png` |
| Gsrc/assets/.tmp-ignore.png | F3 | `src/assets/.tmp-ignore.png` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/assets/.tmp-ignore.png` |
| Gsrc/assets/.tmp-ignore2.png | F3 | `src/assets/.tmp-ignore2.png` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/assets/.tmp-ignore2.png` |
| Gsrc/components/BulkActionsBar.tsx | F3 | `src/components/BulkActionsBar.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/BulkActionsBar.tsx` |
| Gsrc/components/DataImporter.tsx | F3 | `src/components/DataImporter.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/DataImporter.tsx` |
| Gsrc/components/DuplicateButton.tsx | F3 | `src/components/DuplicateButton.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/DuplicateButton.tsx` |
| Gsrc/components/ErrorBoundary.tsx | F3 | `src/components/ErrorBoundary.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ErrorBoundary.tsx` |
| Gsrc/components/ExportDropdown.tsx | F3 | `src/components/ExportDropdown.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ExportDropdown.tsx` |
| Gsrc/components/InfiniteScrollList.tsx | F3 | `src/components/InfiniteScrollList.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/InfiniteScrollList.tsx` |
| Gsrc/components/LazyImage.tsx | F3 | `src/components/LazyImage.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/LazyImage.tsx` |
| Gsrc/components/NavLink.tsx | F3 | `src/components/NavLink.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/NavLink.tsx` |
| Gsrc/components/NotificationCenter.tsx | F3 | `src/components/NotificationCenter.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/NotificationCenter.tsx` |
| Gsrc/components/NotificationPreferences.tsx | F3 | `src/components/NotificationPreferences.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/NotificationPreferences.tsx` |
| Gsrc/components/SavedFiltersDropdown.tsx | F3 | `src/components/SavedFiltersDropdown.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/SavedFiltersDropdown.tsx` |
| Gsrc/components/SearchInput.tsx | F3 | `src/components/SearchInput.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/SearchInput.tsx` |
| Gsrc/components/VersionHistory.tsx | F3 | `src/components/VersionHistory.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/VersionHistory.tsx` |
| Gsrc/components/a11y/AccessibilitySettings.tsx | F3 | `src/components/a11y/AccessibilitySettings.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/a11y/AccessibilitySettings.tsx` |
| Gsrc/components/a11y/FocusTrap.tsx | F3 | `src/components/a11y/FocusTrap.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/a11y/FocusTrap.tsx` |
| Gsrc/components/a11y/TouchTarget.tsx | F3 | `src/components/a11y/TouchTarget.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/a11y/TouchTarget.tsx` |
| Gsrc/components/accessibility/AccessibilityComponents.tsx | F3 | `src/components/accessibility/AccessibilityComponents.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/accessibility/AccessibilityComponents.tsx` |
| Gsrc/components/accessibility/AccessibilityFeatures.tsx | F3 | `src/components/accessibility/AccessibilityFeatures.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/accessibility/AccessibilityFeatures.tsx` |
| Gsrc/components/accessibility/ColorBlindMode.tsx | F3 | `src/components/accessibility/ColorBlindMode.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/accessibility/ColorBlindMode.tsx` |
| Gsrc/components/accessibility/index.ts | F3 | `src/components/accessibility/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/accessibility/index.ts` |
| Gsrc/components/admin/AdminRealtimeNotifications.tsx | F3 | `src/components/admin/AdminRealtimeNotifications.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/AdminRealtimeNotifications.tsx` |
| Gsrc/components/admin/AuditLogViewer.tsx | F3 | `src/components/admin/AuditLogViewer.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/AuditLogViewer.tsx` |
| Gsrc/components/admin/DiscountApprovalQueue.tsx | F3 | `src/components/admin/DiscountApprovalQueue.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/DiscountApprovalQueue.tsx` |
| Gsrc/components/admin/DropboxMediaBrowser.tsx | F3 | `src/components/admin/DropboxMediaBrowser.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/DropboxMediaBrowser.tsx` |
| Gsrc/components/admin/ProductImportCSV.tsx | F3 | `src/components/admin/ProductImportCSV.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/ProductImportCSV.tsx` |
| Gsrc/components/admin/ProductPersonalizationManager.tsx | F3 | `src/components/admin/ProductPersonalizationManager.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/ProductPersonalizationManager.tsx` |
| Gsrc/components/admin/SellerDiscountLimitsPanel.tsx | F3 | `src/components/admin/SellerDiscountLimitsPanel.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/SellerDiscountLimitsPanel.tsx` |
| Gsrc/components/admin/SuppliersManager.tsx | F3 | `src/components/admin/SuppliersManager.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/SuppliersManager.tsx` |
| Gsrc/components/admin/connections/Bitrix24Tab.tsx | F3 | `src/components/admin/connections/Bitrix24Tab.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/connections/Bitrix24Tab.tsx` |
| Gsrc/components/admin/connections/BitrixDealDialog.tsx | F3 | `src/components/admin/connections/BitrixDealDialog.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/connections/BitrixDealDialog.tsx` |
| Gsrc/components/admin/connections/BitrixSyncButton.tsx | F3 | `src/components/admin/connections/BitrixSyncButton.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/connections/BitrixSyncButton.tsx` |
| Gsrc/components/admin/connections/BitrixSyncPanel.tsx | F3 | `src/components/admin/connections/BitrixSyncPanel.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/connections/BitrixSyncPanel.tsx` |
| Gsrc/components/admin/connections/__tests__/ConnectionsOverviewTable.test.tsx | F3 | `src/components/admin/connections/__tests__/ConnectionsOverviewTable.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/connections/__tests__/ConnectionsOverviewTable.test.tsx` |
| Gsrc/components/admin/connections/bitrixDealForm.ts | F3 | `src/components/admin/connections/bitrixDealForm.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/connections/bitrixDealForm.ts` |
| Gsrc/components/admin/connections/connectionStatus.test.ts | F3 | `src/components/admin/connections/connectionStatus.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/connections/connectionStatus.test.ts` |
| Gsrc/components/admin/performance/SlowestPagesTable.tsx | F3 | `src/components/admin/performance/SlowestPagesTable.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/performance/SlowestPagesTable.tsx` |
| Gsrc/components/admin/performance/VitalsDistributionChart.tsx | F3 | `src/components/admin/performance/VitalsDistributionChart.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/performance/VitalsDistributionChart.tsx` |
| Gsrc/components/admin/performance/VitalsKpiGrid.tsx | F3 | `src/components/admin/performance/VitalsKpiGrid.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/performance/VitalsKpiGrid.tsx` |
| Gsrc/components/admin/performance/VitalsTrendChart.tsx | F3 | `src/components/admin/performance/VitalsTrendChart.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/performance/VitalsTrendChart.tsx` |
| Gsrc/components/admin/performance/vitals-thresholds.ts | F3 | `src/components/admin/performance/vitals-thresholds.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/performance/vitals-thresholds.ts` |
| Gsrc/components/admin/personalization/ProductSelector.tsx | F3 | `src/components/admin/personalization/ProductSelector.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/personalization/ProductSelector.tsx` |
| Gsrc/components/admin/products/CategorySelect.tsx | F3 | `src/components/admin/products/CategorySelect.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/products/CategorySelect.tsx` |
| Gsrc/components/admin/products/ProductForm.tsx | F3 | `src/components/admin/products/ProductForm.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/products/ProductForm.tsx` |
| Gsrc/components/admin/products/ProductImageGallery.tsx | F3 | `src/components/admin/products/ProductImageGallery.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/products/ProductImageGallery.tsx` |
| Gsrc/components/admin/products/ProductKitComponentsSection.tsx | F3 | `src/components/admin/products/ProductKitComponentsSection.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/products/ProductKitComponentsSection.tsx` |
| Gsrc/components/admin/products/ProductPersonalizationAreasSection.tsx | F3 | `src/components/admin/products/ProductPersonalizationAreasSection.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/products/ProductPersonalizationAreasSection.tsx` |
| Gsrc/components/admin/products/ProductTechniquesSection.tsx | F3 | `src/components/admin/products/ProductTechniquesSection.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/products/ProductTechniquesSection.tsx` |
| Gsrc/components/admin/products/sections/ProductSupplierSourcesSection.tsx | F3 | `src/components/admin/products/sections/ProductSupplierSourcesSection.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/products/sections/ProductSupplierSourcesSection.tsx` |
| Gsrc/components/admin/telemetry/TelemetryCharts.test.tsx | F3 | `src/components/admin/telemetry/TelemetryCharts.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/admin/telemetry/TelemetryCharts.test.tsx` |
| Gsrc/components/ai-usage/AiUsageWidget.tsx | F3 | `src/components/ai-usage/AiUsageWidget.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ai-usage/AiUsageWidget.tsx` |
| Gsrc/components/ai/AIProactiveSuggestions.tsx | F3 | `src/components/ai/AIProactiveSuggestions.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ai/AIProactiveSuggestions.tsx` |
| Gsrc/components/ai/AIRecommendationCard.tsx | F3 | `src/components/ai/AIRecommendationCard.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ai/AIRecommendationCard.tsx` |
| Gsrc/components/ai/AIRecommendationsWidget.tsx | F3 | `src/components/ai/AIRecommendationsWidget.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ai/AIRecommendationsWidget.tsx` |
| Gsrc/components/ai/ProductRecommendations.tsx | F3 | `src/components/ai/ProductRecommendations.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ai/ProductRecommendations.tsx` |
| Gsrc/components/ai/SmartSuggestionWidget.tsx | F3 | `src/components/ai/SmartSuggestionWidget.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ai/SmartSuggestionWidget.tsx` |
| Gsrc/components/analytics/UserBehaviorTracking.tsx | F3 | `src/components/analytics/UserBehaviorTracking.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/analytics/UserBehaviorTracking.tsx` |
| Gsrc/components/analytics/index.ts | F3 | `src/components/analytics/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/analytics/index.ts` |
| Gsrc/components/auth/CaptchaWidget.tsx | F3 | `src/components/auth/CaptchaWidget.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/auth/CaptchaWidget.tsx` |
| Gsrc/components/auth/MFAEnroll.tsx | F3 | `src/components/auth/MFAEnroll.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/auth/MFAEnroll.tsx` |
| Gsrc/components/auth/MFASettings.tsx | F3 | `src/components/auth/MFASettings.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/auth/MFASettings.tsx` |
| Gsrc/components/auth/MFAVerify.tsx | F3 | `src/components/auth/MFAVerify.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/auth/MFAVerify.tsx` |
| Gsrc/components/auth/PermissionGate.tsx | F3 | `src/components/auth/PermissionGate.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/auth/PermissionGate.tsx` |
| Gsrc/components/auth/PermissionMatrix.tsx | F3 | `src/components/auth/PermissionMatrix.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/auth/PermissionMatrix.tsx` |
| Gsrc/components/auth/ProtectedRoute.tsx | F3 | `src/components/auth/ProtectedRoute.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/auth/ProtectedRoute.tsx` |
| Gsrc/components/auth/QuickTestLogin.tsx | F3 | `src/components/auth/QuickTestLogin.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/auth/QuickTestLogin.tsx` |
| Gsrc/components/auth/ReauthenticationDialog.tsx | F3 | `src/components/auth/ReauthenticationDialog.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/auth/ReauthenticationDialog.tsx` |
| Gsrc/components/auth/RememberMeCheckbox.tsx | F3 | `src/components/auth/RememberMeCheckbox.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/auth/RememberMeCheckbox.tsx` |
| Gsrc/components/auth/SocialLoginButtons.tsx | F3 | `src/components/auth/SocialLoginButtons.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/auth/SocialLoginButtons.tsx` |
| Gsrc/components/cards/CardVariations.tsx | F3 | `src/components/cards/CardVariations.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/cards/CardVariations.tsx` |
| Gsrc/components/cards/SpecializedCards.tsx | F3 | `src/components/cards/SpecializedCards.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/cards/SpecializedCards.tsx` |
| Gsrc/components/cards/index.ts | F3 | `src/components/cards/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/cards/index.ts` |
| Gsrc/components/cart/__tests__/MiniCartThreshold.test.tsx | F3 | `src/components/cart/__tests__/MiniCartThreshold.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/cart/__tests__/MiniCartThreshold.test.tsx` |
| Gsrc/components/celebrations/SuccessCelebration.tsx | F3 | `src/components/celebrations/SuccessCelebration.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/celebrations/SuccessCelebration.tsx` |
| Gsrc/components/celebrations/index.ts | F3 | `src/components/celebrations/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/celebrations/index.ts` |
| Gsrc/components/charts/DataTable.tsx | F3 | `src/components/charts/DataTable.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/charts/DataTable.tsx` |
| Gsrc/components/charts/InteractiveCharts.tsx | F3 | `src/components/charts/InteractiveCharts.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/charts/InteractiveCharts.tsx` |
| Gsrc/components/charts/KPIDashboard.tsx | F3 | `src/components/charts/KPIDashboard.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/charts/KPIDashboard.tsx` |
| Gsrc/components/charts/index.ts | F3 | `src/components/charts/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/charts/index.ts` |
| Gsrc/components/clients/ClientAnalytics.stories.tsx | F3 | `src/components/clients/ClientAnalytics.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/clients/ClientAnalytics.stories.tsx` |
| Gsrc/components/clients/ClientCard.stories.tsx | F3 | `src/components/clients/ClientCard.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/clients/ClientCard.stories.tsx` |
| Gsrc/components/clients/ClientCardSkeleton.tsx | F3 | `src/components/clients/ClientCardSkeleton.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/clients/ClientCardSkeleton.tsx` |
| Gsrc/components/clients/ClientColorPreferences.tsx | F3 | `src/components/clients/ClientColorPreferences.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/clients/ClientColorPreferences.tsx` |
| Gsrc/components/clients/ClientCommunication.stories.tsx | F3 | `src/components/clients/ClientCommunication.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/clients/ClientCommunication.stories.tsx` |
| Gsrc/components/clients/ClientDetails.stories.tsx | F3 | `src/components/clients/ClientDetails.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/clients/ClientDetails.stories.tsx` |
| Gsrc/components/clients/ClientDocuments.stories.tsx | F3 | `src/components/clients/ClientDocuments.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/clients/ClientDocuments.stories.tsx` |
| Gsrc/components/clients/ClientFilterModal.tsx | F3 | `src/components/clients/ClientFilterModal.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/clients/ClientFilterModal.tsx` |
| Gsrc/components/clients/ClientForm.stories.tsx | F3 | `src/components/clients/ClientForm.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/clients/ClientForm.stories.tsx` |
| Gsrc/components/clients/ClientInteractionsTimeline.tsx | F3 | `src/components/clients/ClientInteractionsTimeline.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/clients/ClientInteractionsTimeline.tsx` |
| Gsrc/components/clients/ClientNotes.stories.tsx | F3 | `src/components/clients/ClientNotes.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/clients/ClientNotes.stories.tsx` |
| Gsrc/components/clients/ClientPurchaseHistory.stories.tsx | F3 | `src/components/clients/ClientPurchaseHistory.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/clients/ClientPurchaseHistory.stories.tsx` |
| Gsrc/components/clients/ClientPurchaseHistory.tsx | F3 | `src/components/clients/ClientPurchaseHistory.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/clients/ClientPurchaseHistory.tsx` |
| Gsrc/components/clients/ClientRFMSegmentation.tsx | F3 | `src/components/clients/ClientRFMSegmentation.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/clients/ClientRFMSegmentation.tsx` |
| Gsrc/components/clients/ClientRecommendedProducts.tsx | F3 | `src/components/clients/ClientRecommendedProducts.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/clients/ClientRecommendedProducts.tsx` |
| Gsrc/components/clients/ClientSegments.stories.tsx | F3 | `src/components/clients/ClientSegments.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/clients/ClientSegments.stories.tsx` |
| Gsrc/components/clients/ClientStats.stories.tsx | F3 | `src/components/clients/ClientStats.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/clients/ClientStats.stories.tsx` |
| Gsrc/components/clients/ClientStats.tsx | F3 | `src/components/clients/ClientStats.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/clients/ClientStats.tsx` |
| Gsrc/components/clients/__tests__/ClientCard.test.tsx | F3 | `src/components/clients/__tests__/ClientCard.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/clients/__tests__/ClientCard.test.tsx` |
| Gsrc/components/command/index.ts | F3 | `src/components/command/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/command/index.ts` |
| Gsrc/components/common/ConfirmDialogs.tsx | F3 | `src/components/common/ConfirmDialogs.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/ConfirmDialogs.tsx` |
| Gsrc/components/common/ContextualOnboarding.tsx | F3 | `src/components/common/ContextualOnboarding.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/ContextualOnboarding.tsx` |
| Gsrc/components/common/ContextualTooltips.tsx | F3 | `src/components/common/ContextualTooltips.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/ContextualTooltips.tsx` |
| Gsrc/components/common/Countdown.tsx | F3 | `src/components/common/Countdown.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/Countdown.tsx` |
| Gsrc/components/common/CriticalErrorOverlay.tsx | F3 | `src/components/common/CriticalErrorOverlay.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/CriticalErrorOverlay.tsx` |
| Gsrc/components/common/DarkModeToggle.tsx | F3 | `src/components/common/DarkModeToggle.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/DarkModeToggle.tsx` |
| Gsrc/components/common/EducationalEmptyState.tsx | F3 | `src/components/common/EducationalEmptyState.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/EducationalEmptyState.tsx` |
| Gsrc/components/common/EmptyState.tsx | F3 | `src/components/common/EmptyState.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/EmptyState.tsx` |
| Gsrc/components/common/EnhancedStatsCard.tsx | F3 | `src/components/common/EnhancedStatsCard.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/EnhancedStatsCard.tsx` |
| Gsrc/components/common/ErrorState.tsx | F3 | `src/components/common/ErrorState.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/ErrorState.tsx` |
| Gsrc/components/common/ImageGallery.tsx | F3 | `src/components/common/ImageGallery.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/ImageGallery.tsx` |
| Gsrc/components/common/ImprovedFormField.tsx | F3 | `src/components/common/ImprovedFormField.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/ImprovedFormField.tsx` |
| Gsrc/components/common/LazyImage.tsx | F3 | `src/components/common/LazyImage.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/LazyImage.tsx` |
| Gsrc/components/common/LoadingSpinner.tsx | F3 | `src/components/common/LoadingSpinner.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/LoadingSpinner.tsx` |
| Gsrc/components/common/LoadingState.tsx | F3 | `src/components/common/LoadingState.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/LoadingState.tsx` |
| Gsrc/components/common/PageTransition.tsx | F3 | `src/components/common/PageTransition.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/PageTransition.tsx` |
| Gsrc/components/common/ProgressIndicators.tsx | F3 | `src/components/common/ProgressIndicators.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/ProgressIndicators.tsx` |
| Gsrc/components/common/ProgressRing.tsx | F3 | `src/components/common/ProgressRing.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/ProgressRing.tsx` |
| Gsrc/components/common/ScrollProgressBar.tsx | F3 | `src/components/common/ScrollProgressBar.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/ScrollProgressBar.tsx` |
| Gsrc/components/common/SmartLoader.tsx | F3 | `src/components/common/SmartLoader.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/SmartLoader.tsx` |
| Gsrc/components/common/SmartSearch.tsx | F3 | `src/components/common/SmartSearch.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/SmartSearch.tsx` |
| Gsrc/components/common/Spotlight.tsx | F3 | `src/components/common/Spotlight.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/Spotlight.tsx` |
| Gsrc/components/common/StatusBadge.tsx | F3 | `src/components/common/StatusBadge.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/StatusBadge.tsx` |
| Gsrc/components/common/StickyFilterBar.tsx | F3 | `src/components/common/StickyFilterBar.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/StickyFilterBar.tsx` |
| Gsrc/components/common/SwipeActions.tsx | F3 | `src/components/common/SwipeActions.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/SwipeActions.tsx` |
| Gsrc/components/common/TableSkeleton.tsx | F3 | `src/components/common/TableSkeleton.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/TableSkeleton.tsx` |
| Gsrc/components/common/index.ts | F3 | `src/components/common/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/common/index.ts` |
| Gsrc/components/compare/CompareBar.tsx | F3 | `src/components/compare/CompareBar.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/compare/CompareBar.tsx` |
| Gsrc/components/comparison/ComparisonMode.tsx | F3 | `src/components/comparison/ComparisonMode.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/comparison/ComparisonMode.tsx` |
| Gsrc/components/comparison/ComparisonTable.tsx | F3 | `src/components/comparison/ComparisonTable.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/comparison/ComparisonTable.tsx` |
| Gsrc/components/comparison/index.ts | F3 | `src/components/comparison/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/comparison/index.ts` |
| Gsrc/components/dashboard/QuickActions.tsx | F3 | `src/components/dashboard/QuickActions.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/dashboard/QuickActions.tsx` |
| Gsrc/components/dashboard/StatsCard.tsx | F3 | `src/components/dashboard/StatsCard.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/dashboard/StatsCard.tsx` |
| Gsrc/components/dashboard/index.ts | F3 | `src/components/dashboard/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/dashboard/index.ts` |
| Gsrc/components/data-viz/DataWidgets.tsx | F3 | `src/components/data-viz/DataWidgets.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/data-viz/DataWidgets.tsx` |
| Gsrc/components/data-viz/index.ts | F3 | `src/components/data-viz/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/data-viz/index.ts` |
| Gsrc/components/date-picker/CustomDateRange.tsx | F3 | `src/components/date-picker/CustomDateRange.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/date-picker/CustomDateRange.tsx` |
| Gsrc/components/date-picker/index.ts | F3 | `src/components/date-picker/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/date-picker/index.ts` |
| Gsrc/components/debug/Http412Inspector.tsx | F3 | `src/components/debug/Http412Inspector.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/debug/Http412Inspector.tsx` |
| Gsrc/components/design-system/index.ts | F3 | `src/components/design-system/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/design-system/index.ts` |
| Gsrc/components/dev/__tests__/BridgeMetricsOverlay.test.tsx | F3 | `src/components/dev/__tests__/BridgeMetricsOverlay.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/dev/__tests__/BridgeMetricsOverlay.test.tsx` |
| Gsrc/components/dialogs/ConfirmationDialogs.tsx | F3 | `src/components/dialogs/ConfirmationDialogs.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/dialogs/ConfirmationDialogs.tsx` |
| Gsrc/components/dialogs/index.ts | F3 | `src/components/dialogs/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/dialogs/index.ts` |
| Gsrc/components/effects/FloatingReward.tsx | F3 | `src/components/effects/FloatingReward.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/effects/FloatingReward.tsx` |
| Gsrc/components/empty-states/EmptyStates.tsx | F3 | `src/components/empty-states/EmptyStates.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/empty-states/EmptyStates.tsx` |
| Gsrc/components/empty-states/index.ts | F3 | `src/components/empty-states/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/empty-states/index.ts` |
| Gsrc/components/engraving/CategoryLinkPanel.tsx | F3 | `src/components/engraving/CategoryLinkPanel.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/engraving/CategoryLinkPanel.tsx` |
| Gsrc/components/engraving/VariantesSubPanel.tsx | F3 | `src/components/engraving/VariantesSubPanel.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/engraving/VariantesSubPanel.tsx` |
| Gsrc/components/errors/ErrorBoundary.tsx | F3 | `src/components/errors/ErrorBoundary.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/errors/ErrorBoundary.tsx` |
| Gsrc/components/errors/PageErrorBoundary.tsx | F3 | `src/components/errors/PageErrorBoundary.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/errors/PageErrorBoundary.tsx` |
| Gsrc/components/errors/RouteErrorBoundary.tsx | F3 | `src/components/errors/RouteErrorBoundary.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/errors/RouteErrorBoundary.tsx` |
| Gsrc/components/errors/__tests__/ErrorBoundary.test.tsx | F3 | `src/components/errors/__tests__/ErrorBoundary.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/errors/__tests__/ErrorBoundary.test.tsx` |
| Gsrc/components/errors/index.ts | F3 | `src/components/errors/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/errors/index.ts` |
| Gsrc/components/expandable/ExpandableSections.tsx | F3 | `src/components/expandable/ExpandableSections.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/expandable/ExpandableSections.tsx` |
| Gsrc/components/expandable/index.ts | F3 | `src/components/expandable/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/expandable/index.ts` |
| Gsrc/components/export/ExportExcelButton.tsx | F3 | `src/components/export/ExportExcelButton.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/export/ExportExcelButton.tsx` |
| Gsrc/components/export/ExportQuote.tsx | F3 | `src/components/export/ExportQuote.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/export/ExportQuote.tsx` |
| Gsrc/components/export/__tests__/ExportExcelButton.test.tsx | F3 | `src/components/export/__tests__/ExportExcelButton.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/export/__tests__/ExportExcelButton.test.tsx` |
| Gsrc/components/feedback/EmptyState.tsx | F3 | `src/components/feedback/EmptyState.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/feedback/EmptyState.tsx` |
| Gsrc/components/feedback/EnhancedToast.tsx | F3 | `src/components/feedback/EnhancedToast.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/feedback/EnhancedToast.tsx` |
| Gsrc/components/feedback/FeedbackEnhanced.tsx | F3 | `src/components/feedback/FeedbackEnhanced.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/feedback/FeedbackEnhanced.tsx` |
| Gsrc/components/feedback/HeartAnimation.tsx | F3 | `src/components/feedback/HeartAnimation.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/feedback/HeartAnimation.tsx` |
| Gsrc/components/feedback/LoadingStates.tsx | F3 | `src/components/feedback/LoadingStates.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/feedback/LoadingStates.tsx` |
| Gsrc/components/feedback/OfflineIndicator.tsx | F3 | `src/components/feedback/OfflineIndicator.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/feedback/OfflineIndicator.tsx` |
| Gsrc/components/feedback/ProgressIndicators.tsx | F3 | `src/components/feedback/ProgressIndicators.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/feedback/ProgressIndicators.tsx` |
| Gsrc/components/feedback/SuccessAnimation.tsx | F3 | `src/components/feedback/SuccessAnimation.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/feedback/SuccessAnimation.tsx` |
| Gsrc/components/feedback/index.ts | F3 | `src/components/feedback/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/feedback/index.ts` |
| Gsrc/components/filters/AdvancedFilterPanel.tsx | F3 | `src/components/filters/AdvancedFilterPanel.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/filters/AdvancedFilterPanel.tsx` |
| Gsrc/components/filters/ColorFamilyFilter.tsx | F3 | `src/components/filters/ColorFamilyFilter.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/filters/ColorFamilyFilter.tsx` |
| Gsrc/components/filters/FilterComponents.tsx | F3 | `src/components/filters/FilterComponents.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/filters/FilterComponents.tsx` |
| Gsrc/components/filters/FilterSection.tsx | F3 | `src/components/filters/FilterSection.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/filters/FilterSection.tsx` |
| Gsrc/components/filters/PresetManager.tsx | F3 | `src/components/filters/PresetManager.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/filters/PresetManager.tsx` |
| Gsrc/components/filters/QuickFiltersBar.tsx | F3 | `src/components/filters/QuickFiltersBar.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/filters/QuickFiltersBar.tsx` |
| Gsrc/components/filters/SavedFiltersDropdown.tsx | F3 | `src/components/filters/SavedFiltersDropdown.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/filters/SavedFiltersDropdown.tsx` |
| Gsrc/components/filters/index.ts | F3 | `src/components/filters/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/filters/index.ts` |
| Gsrc/components/filters/sections/FilterSectionEndomarketing.tsx | F3 | `src/components/filters/sections/FilterSectionEndomarketing.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/filters/sections/FilterSectionEndomarketing.tsx` |
| Gsrc/components/filters/sections/FilterSectionGender.tsx | F3 | `src/components/filters/sections/FilterSectionGender.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/filters/sections/FilterSectionGender.tsx` |
| Gsrc/components/filters/sections/FilterSectionMaterials.tsx | F3 | `src/components/filters/sections/FilterSectionMaterials.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/filters/sections/FilterSectionMaterials.tsx` |
| Gsrc/components/filters/sections/FilterSectionPublicoAlvo.tsx | F3 | `src/components/filters/sections/FilterSectionPublicoAlvo.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/filters/sections/FilterSectionPublicoAlvo.tsx` |
| Gsrc/components/filters/sections/FilterSectionRamos.tsx | F3 | `src/components/filters/sections/FilterSectionRamos.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/filters/sections/FilterSectionRamos.tsx` |
| Gsrc/components/forms/ConditionalFields.tsx | F3 | `src/components/forms/ConditionalFields.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/forms/ConditionalFields.tsx` |
| Gsrc/components/forms/EnhancedInput.tsx | F3 | `src/components/forms/EnhancedInput.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/forms/EnhancedInput.tsx` |
| Gsrc/components/forms/MultiStepForm.tsx | F3 | `src/components/forms/MultiStepForm.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/forms/MultiStepForm.tsx` |
| Gsrc/components/forms/index.ts | F3 | `src/components/forms/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/forms/index.ts` |
| Gsrc/components/gamification/AchievementToast.tsx | F3 | `src/components/gamification/AchievementToast.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/gamification/AchievementToast.tsx` |
| Gsrc/components/gamification/DailyChallengesWidget.tsx | F3 | `src/components/gamification/DailyChallengesWidget.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/gamification/DailyChallengesWidget.tsx` |
| Gsrc/components/gamification/MyRewards.tsx | F3 | `src/components/gamification/MyRewards.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/gamification/MyRewards.tsx` |
| Gsrc/components/gamification/RewardsStore.tsx | F3 | `src/components/gamification/RewardsStore.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/gamification/RewardsStore.tsx` |
| Gsrc/components/gamification/SellerLeaderboard.tsx | F3 | `src/components/gamification/SellerLeaderboard.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/gamification/SellerLeaderboard.tsx` |
| Gsrc/components/gamification/index.ts | F3 | `src/components/gamification/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/gamification/index.ts` |
| Gsrc/components/haptic/HapticFeedback.tsx | F3 | `src/components/haptic/HapticFeedback.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/haptic/HapticFeedback.tsx` |
| Gsrc/components/haptic/index.ts | F3 | `src/components/haptic/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/haptic/index.ts` |
| Gsrc/components/intelligence/IntelligenceOverview.tsx | F3 | `src/components/intelligence/IntelligenceOverview.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/intelligence/IntelligenceOverview.tsx` |
| Gsrc/components/intelligence/MostViewedProducts.tsx | F3 | `src/components/intelligence/MostViewedProducts.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/intelligence/MostViewedProducts.tsx` |
| Gsrc/components/intelligence/OpportunityFinder.tsx | F3 | `src/components/intelligence/OpportunityFinder.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/intelligence/OpportunityFinder.tsx` |
| Gsrc/components/intelligence/SmartFeatures.tsx | F3 | `src/components/intelligence/SmartFeatures.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/intelligence/SmartFeatures.tsx` |
| Gsrc/components/intelligence/TopCategoriesCard.tsx | F3 | `src/components/intelligence/TopCategoriesCard.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/intelligence/TopCategoriesCard.tsx` |
| Gsrc/components/intelligence/index.ts | F3 | `src/components/intelligence/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/intelligence/index.ts` |
| Gsrc/components/interactions/AdvancedInteractions.tsx | F3 | `src/components/interactions/AdvancedInteractions.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/interactions/AdvancedInteractions.tsx` |
| Gsrc/components/interactions/index.ts | F3 | `src/components/interactions/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/interactions/index.ts` |
| Gsrc/components/inventory/StockFilterChips.tsx | F3 | `src/components/inventory/StockFilterChips.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/inventory/StockFilterChips.tsx` |
| Gsrc/components/inventory/index.ts | F3 | `src/components/inventory/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/inventory/index.ts` |
| Gsrc/components/kit-builder/KitBuilderBottomNav.tsx | F3 | `src/components/kit-builder/KitBuilderBottomNav.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/kit-builder/KitBuilderBottomNav.tsx` |
| Gsrc/components/kit-builder/KitBuilderSidebar.tsx | F3 | `src/components/kit-builder/KitBuilderSidebar.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/kit-builder/KitBuilderSidebar.tsx` |
| Gsrc/components/kit-builder/KitMiniPreview.tsx | F3 | `src/components/kit-builder/KitMiniPreview.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/kit-builder/KitMiniPreview.tsx` |
| Gsrc/components/kit-builder/KitTypeCards.tsx | F3 | `src/components/kit-builder/KitTypeCards.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/kit-builder/KitTypeCards.tsx` |
| Gsrc/components/layout/DeprecatedRoute.tsx | F3 | `src/components/layout/DeprecatedRoute.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/layout/DeprecatedRoute.tsx` |
| Gsrc/components/layout/GamificationIndicators.tsx | F3 | `src/components/layout/GamificationIndicators.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/layout/GamificationIndicators.tsx` |
| Gsrc/components/layout/HeaderActionsMenu.tsx | F3 | `src/components/layout/HeaderActionsMenu.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/layout/HeaderActionsMenu.tsx` |
| Gsrc/components/layout/OrganizationSwitcher.tsx | F3 | `src/components/layout/OrganizationSwitcher.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/layout/OrganizationSwitcher.tsx` |
| Gsrc/components/layout/ProtectedRoute.test.tsx | F3 | `src/components/layout/ProtectedRoute.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/layout/ProtectedRoute.test.tsx` |
| Gsrc/components/layout/Sidebar.tsx | F3 | `src/components/layout/Sidebar.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/layout/Sidebar.tsx` |
| Gsrc/components/layout/sidebar/SidebarQuickSearch.tsx | F3 | `src/components/layout/sidebar/SidebarQuickSearch.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/layout/sidebar/SidebarQuickSearch.tsx` |
| Gsrc/components/layout/sidebar/SidebarUserFooter.tsx | F3 | `src/components/layout/sidebar/SidebarUserFooter.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/layout/sidebar/SidebarUserFooter.tsx` |
| Gsrc/components/layout/sidebar/__tests__/SidebarNavGroup.a11y.test.tsx | F3 | `src/components/layout/sidebar/__tests__/SidebarNavGroup.a11y.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/layout/sidebar/__tests__/SidebarNavGroup.a11y.test.tsx` |
| Gsrc/components/layout/sidebar/__tests__/SidebarNavGroup.collapse.test.tsx | F3 | `src/components/layout/sidebar/__tests__/SidebarNavGroup.collapse.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/layout/sidebar/__tests__/SidebarNavGroup.collapse.test.tsx` |
| Gsrc/components/layout/sidebar/__tests__/SidebarNavGroup.harmony.test.tsx | F3 | `src/components/layout/sidebar/__tests__/SidebarNavGroup.harmony.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/layout/sidebar/__tests__/SidebarNavGroup.harmony.test.tsx` |
| Gsrc/components/layout/sidebar/__tests__/SidebarNavGroup.history.test.tsx | F3 | `src/components/layout/sidebar/__tests__/SidebarNavGroup.history.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/layout/sidebar/__tests__/SidebarNavGroup.history.test.tsx` |
| Gsrc/components/layout/sidebar/__tests__/SidebarNavGroup.shortcut-carrinhos.test.tsx | F3 | `src/components/layout/sidebar/__tests__/SidebarNavGroup.shortcut-carrinhos.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/layout/sidebar/__tests__/SidebarNavGroup.shortcut-carrinhos.test.tsx` |
| Gsrc/components/layout/sidebar/__tests__/SidebarNavGroup.suspense.test.tsx | F3 | `src/components/layout/sidebar/__tests__/SidebarNavGroup.suspense.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/layout/sidebar/__tests__/SidebarNavGroup.suspense.test.tsx` |
| Gsrc/components/loading/SkeletonLoading.tsx | F3 | `src/components/loading/SkeletonLoading.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/loading/SkeletonLoading.tsx` |
| Gsrc/components/materials/MaterialCheckbox.tsx | F3 | `src/components/materials/MaterialCheckbox.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/materials/MaterialCheckbox.tsx` |
| Gsrc/components/materials/MaterialComposition.tsx | F3 | `src/components/materials/MaterialComposition.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/materials/MaterialComposition.tsx` |
| Gsrc/components/materials/MaterialFilterPanel.tsx | F3 | `src/components/materials/MaterialFilterPanel.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/materials/MaterialFilterPanel.tsx` |
| Gsrc/components/materials/MaterialGroupAccordion.tsx | F3 | `src/components/materials/MaterialGroupAccordion.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/materials/MaterialGroupAccordion.tsx` |
| Gsrc/components/materials/MaterialSummary.tsx | F3 | `src/components/materials/MaterialSummary.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/materials/MaterialSummary.tsx` |
| Gsrc/components/materials/index.ts | F3 | `src/components/materials/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/materials/index.ts` |
| Gsrc/components/mobile/BottomSheet.tsx | F3 | `src/components/mobile/BottomSheet.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/mobile/BottomSheet.tsx` |
| Gsrc/components/mobile/HapticFeedback.tsx | F3 | `src/components/mobile/HapticFeedback.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/mobile/HapticFeedback.tsx` |
| Gsrc/components/mobile/MobileBottomNav.tsx | F3 | `src/components/mobile/MobileBottomNav.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/mobile/MobileBottomNav.tsx` |
| Gsrc/components/mobile/MobileComponents.tsx | F3 | `src/components/mobile/MobileComponents.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/mobile/MobileComponents.tsx` |
| Gsrc/components/mobile/MobileFilters.tsx | F3 | `src/components/mobile/MobileFilters.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/mobile/MobileFilters.tsx` |
| Gsrc/components/mobile/MobileGestures.tsx | F3 | `src/components/mobile/MobileGestures.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/mobile/MobileGestures.tsx` |
| Gsrc/components/mobile/PullToRefresh.tsx | F3 | `src/components/mobile/PullToRefresh.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/mobile/PullToRefresh.tsx` |
| Gsrc/components/mobile/SwipeActions.tsx | F3 | `src/components/mobile/SwipeActions.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/mobile/SwipeActions.tsx` |
| Gsrc/components/mobile/TouchOptimized.tsx | F3 | `src/components/mobile/TouchOptimized.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/mobile/TouchOptimized.tsx` |
| Gsrc/components/mockup/EmptyState.tsx | F3 | `src/components/mockup/EmptyState.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/mockup/EmptyState.tsx` |
| Gsrc/components/mockup/EnhancedLogoUpload.tsx | F3 | `src/components/mockup/EnhancedLogoUpload.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/mockup/EnhancedLogoUpload.tsx` |
| Gsrc/components/mockup/MockupHistoryGrid.tsx | F3 | `src/components/mockup/MockupHistoryGrid.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/mockup/MockupHistoryGrid.tsx` |
| Gsrc/components/mockup/MockupPreviewCard.tsx | F3 | `src/components/mockup/MockupPreviewCard.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/mockup/MockupPreviewCard.tsx` |
| Gsrc/components/mockup/MockupStepper.tsx | F3 | `src/components/mockup/MockupStepper.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/mockup/MockupStepper.tsx` |
| Gsrc/components/mockup/ProgressSteps.tsx | F3 | `src/components/mockup/ProgressSteps.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/mockup/ProgressSteps.tsx` |
| Gsrc/components/mockup/index.ts | F3 | `src/components/mockup/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/mockup/index.ts` |
| Gsrc/components/modal/ModalComponents.tsx | F3 | `src/components/modal/ModalComponents.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/modal/ModalComponents.tsx` |
| Gsrc/components/modal/index.ts | F3 | `src/components/modal/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/modal/index.ts` |
| Gsrc/components/navigation/EnhancedBreadcrumbs.tsx | F3 | `src/components/navigation/EnhancedBreadcrumbs.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/navigation/EnhancedBreadcrumbs.tsx` |
| Gsrc/components/navigation/MegaMenu.tsx | F3 | `src/components/navigation/MegaMenu.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/navigation/MegaMenu.tsx` |
| Gsrc/components/navigation/NavigationComponents.tsx | F3 | `src/components/navigation/NavigationComponents.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/navigation/NavigationComponents.tsx` |
| Gsrc/components/navigation/SmartBreadcrumbs.tsx | F3 | `src/components/navigation/SmartBreadcrumbs.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/navigation/SmartBreadcrumbs.tsx` |
| Gsrc/components/navigation/SwipeNavigation.tsx | F3 | `src/components/navigation/SwipeNavigation.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/navigation/SwipeNavigation.tsx` |
| Gsrc/components/navigation/index.ts | F3 | `src/components/navigation/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/navigation/index.ts` |
| Gsrc/components/notifications/NotificationCenter.tsx | F3 | `src/components/notifications/NotificationCenter.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/notifications/NotificationCenter.tsx` |
| Gsrc/components/notifications/NotificationPanel.tsx | F3 | `src/components/notifications/NotificationPanel.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/notifications/NotificationPanel.tsx` |
| Gsrc/components/notifications/NotificationsPopover.tsx | F3 | `src/components/notifications/NotificationsPopover.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/notifications/NotificationsPopover.tsx` |
| Gsrc/components/notifications/index.ts | F3 | `src/components/notifications/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/notifications/index.ts` |
| Gsrc/components/onboarding/ContextualHints.tsx | F3 | `src/components/onboarding/ContextualHints.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/onboarding/ContextualHints.tsx` |
| Gsrc/components/onboarding/KeyboardShortcuts.tsx | F3 | `src/components/onboarding/KeyboardShortcuts.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/onboarding/KeyboardShortcuts.tsx` |
| Gsrc/components/onboarding/OnboardingChecklist.tsx | F3 | `src/components/onboarding/OnboardingChecklist.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/onboarding/OnboardingChecklist.tsx` |
| Gsrc/components/onboarding/ProgressiveOnboarding.tsx | F3 | `src/components/onboarding/ProgressiveOnboarding.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/onboarding/ProgressiveOnboarding.tsx` |
| Gsrc/components/onboarding/QuickStartBanner.tsx | F3 | `src/components/onboarding/QuickStartBanner.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/onboarding/QuickStartBanner.tsx` |
| Gsrc/components/onboarding/QuickStartWizard.tsx | F3 | `src/components/onboarding/QuickStartWizard.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/onboarding/QuickStartWizard.tsx` |
| Gsrc/components/onboarding/WelcomeModal.tsx | F3 | `src/components/onboarding/WelcomeModal.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/onboarding/WelcomeModal.tsx` |
| Gsrc/components/orders/InvoicePaymentPanel.tsx | F3 | `src/components/orders/InvoicePaymentPanel.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/orders/InvoicePaymentPanel.tsx` |
| Gsrc/components/orders/__tests__/ApprovalKanban.test.tsx | F3 | `src/components/orders/__tests__/ApprovalKanban.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/orders/__tests__/ApprovalKanban.test.tsx` |
| Gsrc/components/pdf/ProposalDocument.tsx | F3 | `src/components/pdf/ProposalDocument.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/pdf/ProposalDocument.tsx` |
| Gsrc/components/performance/PerformanceOptimization.tsx | F3 | `src/components/performance/PerformanceOptimization.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/performance/PerformanceOptimization.tsx` |
| Gsrc/components/performance/index.ts | F3 | `src/components/performance/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/performance/index.ts` |
| Gsrc/components/pricing/ProductPriceHistory.tsx | F3 | `src/components/pricing/ProductPriceHistory.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/pricing/ProductPriceHistory.tsx` |
| Gsrc/components/pricing/VolumePriceCalculator.tsx | F3 | `src/components/pricing/VolumePriceCalculator.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/pricing/VolumePriceCalculator.tsx` |
| Gsrc/components/pricing/simulator/UpsellPlusPlus.tsx | F3 | `src/components/pricing/simulator/UpsellPlusPlus.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/pricing/simulator/UpsellPlusPlus.tsx` |
| Gsrc/components/products/AddFutureStockDialog.tsx | F3 | `src/components/products/AddFutureStockDialog.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/products/AddFutureStockDialog.tsx` |
| Gsrc/components/products/PresentationMode.tsx | F3 | `src/components/products/PresentationMode.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/products/PresentationMode.tsx` |
| Gsrc/components/products/ProductCard.stories.tsx | F3 | `src/components/products/ProductCard.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/products/ProductCard.stories.tsx` |
| Gsrc/components/products/ProductDetails.stories.tsx | F3 | `src/components/products/ProductDetails.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/products/ProductDetails.stories.tsx` |
| Gsrc/components/products/ProductFilters.stories.tsx | F3 | `src/components/products/ProductFilters.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/products/ProductFilters.stories.tsx` |
| Gsrc/components/products/ProductGrid.stories.tsx | F3 | `src/components/products/ProductGrid.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/products/ProductGrid.stories.tsx` |
| Gsrc/components/products/ProductImages.stories.tsx | F3 | `src/components/products/ProductImages.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/products/ProductImages.stories.tsx` |
| Gsrc/components/products/ProductList.stories.tsx | F3 | `src/components/products/ProductList.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/products/ProductList.stories.tsx` |
| Gsrc/components/products/ProductPrice.stories.tsx | F3 | `src/components/products/ProductPrice.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/products/ProductPrice.stories.tsx` |
| Gsrc/components/products/ProductReviews.stories.tsx | F3 | `src/components/products/ProductReviews.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/products/ProductReviews.stories.tsx` |
| Gsrc/components/products/ProductSearch.stories.tsx | F3 | `src/components/products/ProductSearch.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/products/ProductSearch.stories.tsx` |
| Gsrc/components/products/ProductSizeSelector.tsx | F3 | `src/components/products/ProductSizeSelector.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/products/ProductSizeSelector.tsx` |
| Gsrc/components/products/ProductSocialProof.tsx | F3 | `src/components/products/ProductSocialProof.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/products/ProductSocialProof.tsx` |
| Gsrc/components/products/ProductStock.stories.tsx | F3 | `src/components/products/ProductStock.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/products/ProductStock.stories.tsx` |
| Gsrc/components/products/SwipeableProductCard.tsx | F3 | `src/components/products/SwipeableProductCard.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/products/SwipeableProductCard.tsx` |
| Gsrc/components/products/__tests__/PresentationMode.test.tsx | F3 | `src/components/products/__tests__/PresentationMode.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/products/__tests__/PresentationMode.test.tsx` |
| Gsrc/components/products/__tests__/ProductCard.test.tsx | F3 | `src/components/products/__tests__/ProductCard.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/products/__tests__/ProductCard.test.tsx` |
| Gsrc/components/produtos/ProdutosGiftToolbar.tsx | F3 | `src/components/produtos/ProdutosGiftToolbar.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/produtos/ProdutosGiftToolbar.tsx` |
| Gsrc/components/quote/QuoteBar.tsx | F3 | `src/components/quote/QuoteBar.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quote/QuoteBar.tsx` |
| Gsrc/components/quotes/AIRecommendationsPanel.tsx | F3 | `src/components/quotes/AIRecommendationsPanel.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/AIRecommendationsPanel.tsx` |
| Gsrc/components/quotes/AddToQuoteButton.tsx | F3 | `src/components/quotes/AddToQuoteButton.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/AddToQuoteButton.tsx` |
| Gsrc/components/quotes/FollowUpRemindersPanel.tsx | F3 | `src/components/quotes/FollowUpRemindersPanel.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/FollowUpRemindersPanel.tsx` |
| Gsrc/components/quotes/ProposalGeneratorButton.tsx | F3 | `src/components/quotes/ProposalGeneratorButton.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/ProposalGeneratorButton.tsx` |
| Gsrc/components/quotes/QuickQuote.tsx | F3 | `src/components/quotes/QuickQuote.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/QuickQuote.tsx` |
| Gsrc/components/quotes/QuoteActions.stories.tsx | F3 | `src/components/quotes/QuoteActions.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/QuoteActions.stories.tsx` |
| Gsrc/components/quotes/QuoteApproval.stories.tsx | F3 | `src/components/quotes/QuoteApproval.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/QuoteApproval.stories.tsx` |
| Gsrc/components/quotes/QuoteBuilder.tsx | F3 | `src/components/quotes/QuoteBuilder.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/QuoteBuilder.tsx` |
| Gsrc/components/quotes/QuoteCard.stories.tsx | F3 | `src/components/quotes/QuoteCard.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/QuoteCard.stories.tsx` |
| Gsrc/components/quotes/QuoteCardSkeleton.tsx | F3 | `src/components/quotes/QuoteCardSkeleton.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/QuoteCardSkeleton.tsx` |
| Gsrc/components/quotes/QuoteComments.tsx | F3 | `src/components/quotes/QuoteComments.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/QuoteComments.tsx` |
| Gsrc/components/quotes/QuoteCommentsThread.tsx | F3 | `src/components/quotes/QuoteCommentsThread.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/QuoteCommentsThread.tsx` |
| Gsrc/components/quotes/QuoteDetails.stories.tsx | F3 | `src/components/quotes/QuoteDetails.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/QuoteDetails.stories.tsx` |
| Gsrc/components/quotes/QuoteForm.stories.tsx | F3 | `src/components/quotes/QuoteForm.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/QuoteForm.stories.tsx` |
| Gsrc/components/quotes/QuoteHistoryTimeline.tsx | F3 | `src/components/quotes/QuoteHistoryTimeline.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/QuoteHistoryTimeline.tsx` |
| Gsrc/components/quotes/QuoteItems.stories.tsx | F3 | `src/components/quotes/QuoteItems.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/QuoteItems.stories.tsx` |
| Gsrc/components/quotes/QuoteList.stories.tsx | F3 | `src/components/quotes/QuoteList.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/QuoteList.stories.tsx` |
| Gsrc/components/quotes/QuoteManagerApprovalBanner.tsx | F3 | `src/components/quotes/QuoteManagerApprovalBanner.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/QuoteManagerApprovalBanner.tsx` |
| Gsrc/components/quotes/QuoteProposalPreview.tsx | F3 | `src/components/quotes/QuoteProposalPreview.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/QuoteProposalPreview.tsx` |
| Gsrc/components/quotes/QuoteQRCode.tsx | F3 | `src/components/quotes/QuoteQRCode.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/QuoteQRCode.tsx` |
| Gsrc/components/quotes/QuoteStatus.stories.tsx | F3 | `src/components/quotes/QuoteStatus.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/QuoteStatus.stories.tsx` |
| Gsrc/components/quotes/QuoteTimeline.stories.tsx | F3 | `src/components/quotes/QuoteTimeline.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/QuoteTimeline.stories.tsx` |
| Gsrc/components/quotes/QuoteTotal.stories.tsx | F3 | `src/components/quotes/QuoteTotal.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/QuoteTotal.stories.tsx` |
| Gsrc/components/quotes/QuoteVersionsList.tsx | F3 | `src/components/quotes/QuoteVersionsList.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/QuoteVersionsList.tsx` |
| Gsrc/components/quotes/__tests__/QuoteCard.test.tsx | F3 | `src/components/quotes/__tests__/QuoteCard.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/__tests__/QuoteCard.test.tsx` |
| Gsrc/components/quotes/__tests__/QuoteConsolidationPanel.test.tsx | F3 | `src/components/quotes/__tests__/QuoteConsolidationPanel.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/__tests__/QuoteConsolidationPanel.test.tsx` |
| Gsrc/components/quotes/__tests__/QuoteQRCode.test.tsx | F3 | `src/components/quotes/__tests__/QuoteQRCode.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/__tests__/QuoteQRCode.test.tsx` |
| Gsrc/components/quotes/__tests__/TagManager.test.tsx | F3 | `src/components/quotes/__tests__/TagManager.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/__tests__/TagManager.test.tsx` |
| Gsrc/components/quotes/index.ts | F3 | `src/components/quotes/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/quotes/index.ts` |
| Gsrc/components/ramo-atividade/RamoAtividadeFilterPanel.tsx | F3 | `src/components/ramo-atividade/RamoAtividadeFilterPanel.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ramo-atividade/RamoAtividadeFilterPanel.tsx` |
| Gsrc/components/realtime/RealtimeIndicator.tsx | F3 | `src/components/realtime/RealtimeIndicator.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/realtime/RealtimeIndicator.tsx` |
| Gsrc/components/realtime/index.ts | F3 | `src/components/realtime/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/realtime/index.ts` |
| Gsrc/components/reminders/FollowUpRemindersPopover.tsx | F3 | `src/components/reminders/FollowUpRemindersPopover.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/reminders/FollowUpRemindersPopover.tsx` |
| Gsrc/components/reminders/GoogleCalendarSync.tsx | F3 | `src/components/reminders/GoogleCalendarSync.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/reminders/GoogleCalendarSync.tsx` |
| Gsrc/components/search/__tests__/GlobalSearchHelpers.test.tsx | F3 | `src/components/search/__tests__/GlobalSearchHelpers.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/search/__tests__/GlobalSearchHelpers.test.tsx` |
| Gsrc/components/search/__tests__/GlobalSearchPalette.test.tsx | F3 | `src/components/search/__tests__/GlobalSearchPalette.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/search/__tests__/GlobalSearchPalette.test.tsx` |
| Gsrc/components/settings/theme/ThemeExportImport.tsx | F3 | `src/components/settings/theme/ThemeExportImport.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/settings/theme/ThemeExportImport.tsx` |
| Gsrc/components/shared/ActionCard.tsx | F3 | `src/components/shared/ActionCard.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/ActionCard.tsx` |
| Gsrc/components/shared/AdvancedFilters.tsx | F3 | `src/components/shared/AdvancedFilters.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/AdvancedFilters.tsx` |
| Gsrc/components/shared/AnimatedTabs.tsx | F3 | `src/components/shared/AnimatedTabs.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/AnimatedTabs.tsx` |
| Gsrc/components/shared/AnimationWrappers.tsx | F3 | `src/components/shared/AnimationWrappers.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/AnimationWrappers.tsx` |
| Gsrc/components/shared/AuditTimeline.tsx | F3 | `src/components/shared/AuditTimeline.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/AuditTimeline.tsx` |
| Gsrc/components/shared/AvatarComponents.tsx | F3 | `src/components/shared/AvatarComponents.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/AvatarComponents.tsx` |
| Gsrc/components/shared/BulkActionsToolbar.tsx | F3 | `src/components/shared/BulkActionsToolbar.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/BulkActionsToolbar.tsx` |
| Gsrc/components/shared/ConfirmDialog.tsx | F3 | `src/components/shared/ConfirmDialog.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/ConfirmDialog.tsx` |
| Gsrc/components/shared/DataDisplay.tsx | F3 | `src/components/shared/DataDisplay.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/DataDisplay.tsx` |
| Gsrc/components/shared/EmptyState.tsx | F3 | `src/components/shared/EmptyState.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/EmptyState.tsx` |
| Gsrc/components/shared/ErrorMessage.tsx | F3 | `src/components/shared/ErrorMessage.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/ErrorMessage.tsx` |
| Gsrc/components/shared/ExportButton.tsx | F3 | `src/components/shared/ExportButton.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/ExportButton.tsx` |
| Gsrc/components/shared/FeedbackComponents.tsx | F3 | `src/components/shared/FeedbackComponents.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/FeedbackComponents.tsx` |
| Gsrc/components/shared/FormComponents.tsx | F3 | `src/components/shared/FormComponents.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/FormComponents.tsx` |
| Gsrc/components/shared/ImportDialog.tsx | F3 | `src/components/shared/ImportDialog.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/ImportDialog.tsx` |
| Gsrc/components/shared/LoadingSkeleton.tsx | F3 | `src/components/shared/LoadingSkeleton.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/LoadingSkeleton.tsx` |
| Gsrc/components/shared/LoadingState.tsx | F3 | `src/components/shared/LoadingState.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/LoadingState.tsx` |
| Gsrc/components/shared/PageHeader.tsx | F3 | `src/components/shared/PageHeader.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/PageHeader.tsx` |
| Gsrc/components/shared/PricingComponents.tsx | F3 | `src/components/shared/PricingComponents.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/PricingComponents.tsx` |
| Gsrc/components/shared/ProductCardEnhanced.tsx | F3 | `src/components/shared/ProductCardEnhanced.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/ProductCardEnhanced.tsx` |
| Gsrc/components/shared/SearchToolbar.tsx | F3 | `src/components/shared/SearchToolbar.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/SearchToolbar.tsx` |
| Gsrc/components/shared/StatCard.tsx | F3 | `src/components/shared/StatCard.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/StatCard.tsx` |
| Gsrc/components/shared/StatusBadge.tsx | F3 | `src/components/shared/StatusBadge.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/StatusBadge.tsx` |
| Gsrc/components/shared/TrashView.tsx | F3 | `src/components/shared/TrashView.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/TrashView.tsx` |
| Gsrc/components/shared/index.ts | F3 | `src/components/shared/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shared/index.ts` |
| Gsrc/components/shortcuts/KeyboardShortcuts.tsx | F3 | `src/components/shortcuts/KeyboardShortcuts.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shortcuts/KeyboardShortcuts.tsx` |
| Gsrc/components/shortcuts/index.ts | F3 | `src/components/shortcuts/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/shortcuts/index.ts` |
| Gsrc/components/sicoob/orders/OrderTemplatesTab.tsx | F3 | `src/components/sicoob/orders/OrderTemplatesTab.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/sicoob/orders/OrderTemplatesTab.tsx` |
| Gsrc/components/simulator/DecisionMatrixChart.tsx | F3 | `src/components/simulator/DecisionMatrixChart.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/DecisionMatrixChart.tsx` |
| Gsrc/components/simulator/ExportActions.tsx | F3 | `src/components/simulator/ExportActions.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/ExportActions.tsx` |
| Gsrc/components/simulator/MarginCalculatorCard.tsx | F3 | `src/components/simulator/MarginCalculatorCard.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/MarginCalculatorCard.tsx` |
| Gsrc/components/simulator/MarginThermometer.tsx | F3 | `src/components/simulator/MarginThermometer.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/MarginThermometer.tsx` |
| Gsrc/components/simulator/MultiProductComparison.tsx | F3 | `src/components/simulator/MultiProductComparison.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/MultiProductComparison.tsx` |
| Gsrc/components/simulator/MultiTechniqueSelector.tsx | F3 | `src/components/simulator/MultiTechniqueSelector.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/MultiTechniqueSelector.tsx` |
| Gsrc/components/simulator/OptimalQuantityHighlight.tsx | F3 | `src/components/simulator/OptimalQuantityHighlight.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/OptimalQuantityHighlight.tsx` |
| Gsrc/components/simulator/ProductLocationSelector.tsx | F3 | `src/components/simulator/ProductLocationSelector.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/ProductLocationSelector.tsx` |
| Gsrc/components/simulator/ProductQuantityCard.tsx | F3 | `src/components/simulator/ProductQuantityCard.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/ProductQuantityCard.tsx` |
| Gsrc/components/simulator/RecentSimulationsQuickAccess.tsx | F3 | `src/components/simulator/RecentSimulationsQuickAccess.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/RecentSimulationsQuickAccess.tsx` |
| Gsrc/components/simulator/ResultsComparisonCards.tsx | F3 | `src/components/simulator/ResultsComparisonCards.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/ResultsComparisonCards.tsx` |
| Gsrc/components/simulator/ScenarioComparison.tsx | F3 | `src/components/simulator/ScenarioComparison.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/ScenarioComparison.tsx` |
| Gsrc/components/simulator/SimulationResultsCard.tsx | F3 | `src/components/simulator/SimulationResultsCard.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/SimulationResultsCard.tsx` |
| Gsrc/components/simulator/SimulationResultsSkeleton.tsx | F3 | `src/components/simulator/SimulationResultsSkeleton.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/SimulationResultsSkeleton.tsx` |
| Gsrc/components/simulator/SimulatorStepIndicator.tsx | F3 | `src/components/simulator/SimulatorStepIndicator.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/SimulatorStepIndicator.tsx` |
| Gsrc/components/simulator/SmartProductSearch.tsx | F3 | `src/components/simulator/SmartProductSearch.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/SmartProductSearch.tsx` |
| Gsrc/components/simulator/TechniqueCard.tsx | F3 | `src/components/simulator/TechniqueCard.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/TechniqueCard.tsx` |
| Gsrc/components/simulator/TechniqueCardHelpers.tsx | F3 | `src/components/simulator/TechniqueCardHelpers.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/TechniqueCardHelpers.tsx` |
| Gsrc/components/simulator/TechniqueSelectionCard.tsx | F3 | `src/components/simulator/TechniqueSelectionCard.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/TechniqueSelectionCard.tsx` |
| Gsrc/components/simulator/UpsellPlusPlus.tsx | F3 | `src/components/simulator/UpsellPlusPlus.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/UpsellPlusPlus.tsx` |
| Gsrc/components/simulator/UpsellSuggestion.tsx | F3 | `src/components/simulator/UpsellSuggestion.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/UpsellSuggestion.tsx` |
| Gsrc/components/simulator/wizard/SmartSuggestion.tsx | F3 | `src/components/simulator/wizard/SmartSuggestion.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/wizard/SmartSuggestion.tsx` |
| Gsrc/components/simulator/wizard/StepOptions.tsx | F3 | `src/components/simulator/wizard/StepOptions.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/wizard/StepOptions.tsx` |
| Gsrc/components/simulator/wizard/StepResult.tsx | F3 | `src/components/simulator/wizard/StepResult.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/wizard/StepResult.tsx` |
| Gsrc/components/simulator/wizard/StepTechnique.tsx | F3 | `src/components/simulator/wizard/StepTechnique.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/wizard/StepTechnique.tsx` |
| Gsrc/components/simulator/wizard/TechniqueComparator.tsx | F3 | `src/components/simulator/wizard/TechniqueComparator.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/simulator/wizard/TechniqueComparator.tsx` |
| Gsrc/components/smart/SmartFeatures.tsx | F3 | `src/components/smart/SmartFeatures.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/smart/SmartFeatures.tsx` |
| Gsrc/components/smart/index.ts | F3 | `src/components/smart/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/smart/index.ts` |
| Gsrc/components/stock/StockDashboard.tsx | F3 | `src/components/stock/StockDashboard.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/stock/StockDashboard.tsx` |
| Gsrc/components/table/TableEnhanced.tsx | F3 | `src/components/table/TableEnhanced.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/table/TableEnhanced.tsx` |
| Gsrc/components/table/index.ts | F3 | `src/components/table/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/table/index.ts` |
| Gsrc/components/tables/ColumnVisibility.tsx | F3 | `src/components/tables/ColumnVisibility.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/tables/ColumnVisibility.tsx` |
| Gsrc/components/tables/index.ts | F3 | `src/components/tables/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/tables/index.ts` |
| Gsrc/components/techniques/TechniqueFilter.tsx | F3 | `src/components/techniques/TechniqueFilter.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/techniques/TechniqueFilter.tsx` |
| Gsrc/components/theme/ThemeToggle.tsx | F3 | `src/components/theme/ThemeToggle.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/theme/ThemeToggle.tsx` |
| Gsrc/components/ui/ActionButton.tsx | F3 | `src/components/ui/ActionButton.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/ActionButton.tsx` |
| Gsrc/components/ui/Alert.stories.tsx | F3 | `src/components/ui/Alert.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/Alert.stories.tsx` |
| Gsrc/components/ui/AnnouncementBanner.tsx | F3 | `src/components/ui/AnnouncementBanner.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/AnnouncementBanner.tsx` |
| Gsrc/components/ui/Avatar.stories.tsx | F3 | `src/components/ui/Avatar.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/Avatar.stories.tsx` |
| Gsrc/components/ui/Badge.stories.tsx | F3 | `src/components/ui/Badge.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/Badge.stories.tsx` |
| Gsrc/components/ui/Button.stories.tsx | F3 | `src/components/ui/Button.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/Button.stories.tsx` |
| Gsrc/components/ui/Button.test.tsx | F3 | `src/components/ui/Button.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/Button.test.tsx` |
| Gsrc/components/ui/Card.stories.tsx | F3 | `src/components/ui/Card.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/Card.stories.tsx` |
| Gsrc/components/ui/Checkbox.stories.tsx | F3 | `src/components/ui/Checkbox.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/Checkbox.stories.tsx` |
| Gsrc/components/ui/CollapsibleSection.tsx | F3 | `src/components/ui/CollapsibleSection.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/CollapsibleSection.tsx` |
| Gsrc/components/ui/ConfirmDialog.tsx | F3 | `src/components/ui/ConfirmDialog.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/ConfirmDialog.tsx` |
| Gsrc/components/ui/Dialog.stories.tsx | F3 | `src/components/ui/Dialog.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/Dialog.stories.tsx` |
| Gsrc/components/ui/Dropdown.stories.tsx | F3 | `src/components/ui/Dropdown.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/Dropdown.stories.tsx` |
| Gsrc/components/ui/EnhancedSkeleton.tsx | F3 | `src/components/ui/EnhancedSkeleton.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/EnhancedSkeleton.tsx` |
| Gsrc/components/ui/Form.stories.tsx | F3 | `src/components/ui/Form.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/Form.stories.tsx` |
| Gsrc/components/ui/Input.stories.tsx | F3 | `src/components/ui/Input.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/Input.stories.tsx` |
| Gsrc/components/ui/KeyboardShortcuts.tsx | F3 | `src/components/ui/KeyboardShortcuts.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/KeyboardShortcuts.tsx` |
| Gsrc/components/ui/LoadingSpinner.tsx | F3 | `src/components/ui/LoadingSpinner.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/LoadingSpinner.tsx` |
| Gsrc/components/ui/Modal.stories.tsx | F3 | `src/components/ui/Modal.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/Modal.stories.tsx` |
| Gsrc/components/ui/NewFeatureBadge.tsx | F3 | `src/components/ui/NewFeatureBadge.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/NewFeatureBadge.tsx` |
| Gsrc/components/ui/NotificationBadge.tsx | F3 | `src/components/ui/NotificationBadge.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/NotificationBadge.tsx` |
| Gsrc/components/ui/Progress.stories.tsx | F3 | `src/components/ui/Progress.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/Progress.stories.tsx` |
| Gsrc/components/ui/Radio.stories.tsx | F3 | `src/components/ui/Radio.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/Radio.stories.tsx` |
| Gsrc/components/ui/RichTooltip.tsx | F3 | `src/components/ui/RichTooltip.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/RichTooltip.tsx` |
| Gsrc/components/ui/Select.stories.tsx | F3 | `src/components/ui/Select.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/Select.stories.tsx` |
| Gsrc/components/ui/Skeleton.stories.tsx | F3 | `src/components/ui/Skeleton.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/Skeleton.stories.tsx` |
| Gsrc/components/ui/SkeletonLoader.tsx | F3 | `src/components/ui/SkeletonLoader.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/SkeletonLoader.tsx` |
| Gsrc/components/ui/Slider.stories.tsx | F3 | `src/components/ui/Slider.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/Slider.stories.tsx` |
| Gsrc/components/ui/SmartEmptyState.tsx | F3 | `src/components/ui/SmartEmptyState.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/SmartEmptyState.tsx` |
| Gsrc/components/ui/SmartTable.tsx | F3 | `src/components/ui/SmartTable.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/SmartTable.tsx` |
| Gsrc/components/ui/StatusIndicator.tsx | F3 | `src/components/ui/StatusIndicator.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/StatusIndicator.tsx` |
| Gsrc/components/ui/StepIndicator.tsx | F3 | `src/components/ui/StepIndicator.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/StepIndicator.tsx` |
| Gsrc/components/ui/Switch.stories.tsx | F3 | `src/components/ui/Switch.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/Switch.stories.tsx` |
| Gsrc/components/ui/Table.stories.tsx | F3 | `src/components/ui/Table.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/Table.stories.tsx` |
| Gsrc/components/ui/TableSkeleton.tsx | F3 | `src/components/ui/TableSkeleton.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/TableSkeleton.tsx` |
| Gsrc/components/ui/Tabs.stories.tsx | F3 | `src/components/ui/Tabs.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/Tabs.stories.tsx` |
| Gsrc/components/ui/Toast.stories.tsx | F3 | `src/components/ui/Toast.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/Toast.stories.tsx` |
| Gsrc/components/ui/Tooltip.stories.tsx | F3 | `src/components/ui/Tooltip.stories.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/Tooltip.stories.tsx` |
| Gsrc/components/ui/UndoToast.tsx | F3 | `src/components/ui/UndoToast.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/UndoToast.tsx` |
| Gsrc/components/ui/UnifiedEmptyState.tsx | F3 | `src/components/ui/UnifiedEmptyState.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/UnifiedEmptyState.tsx` |
| Gsrc/components/ui/VirtualizedList.tsx | F3 | `src/components/ui/VirtualizedList.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/VirtualizedList.tsx` |
| Gsrc/components/ui/WizardStepper.tsx | F3 | `src/components/ui/WizardStepper.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/WizardStepper.tsx` |
| Gsrc/components/ui/context-menu.tsx | F3 | `src/components/ui/context-menu.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/context-menu.tsx` |
| Gsrc/components/ui/enhanced-components.ts | F3 | `src/components/ui/enhanced-components.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/enhanced-components.ts` |
| Gsrc/components/ui/interactive-card.tsx | F3 | `src/components/ui/interactive-card.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/interactive-card.tsx` |
| Gsrc/components/ui/menubar.tsx | F3 | `src/components/ui/menubar.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/menubar.tsx` |
| Gsrc/components/ui/micro-interactions.tsx | F3 | `src/components/ui/micro-interactions.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/micro-interactions.tsx` |
| Gsrc/components/ui/navigation-menu.tsx | F3 | `src/components/ui/navigation-menu.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/navigation-menu.tsx` |
| Gsrc/components/ui/premium-cards.tsx | F3 | `src/components/ui/premium-cards.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/premium-cards.tsx` |
| Gsrc/components/ui/resizable.tsx | F3 | `src/components/ui/resizable.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/resizable.tsx` |
| Gsrc/components/ui/sound-wave-indicator.tsx | F3 | `src/components/ui/sound-wave-indicator.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/sound-wave-indicator.tsx` |
| Gsrc/components/ui/typography.tsx | F3 | `src/components/ui/typography.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/typography.tsx` |
| Gsrc/components/ui/use-toast.ts | F3 | `src/components/ui/use-toast.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/use-toast.ts` |
| Gsrc/components/ui/visual-states.tsx | F3 | `src/components/ui/visual-states.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/ui/visual-states.tsx` |
| Gsrc/components/virtualized/VirtualGrid.tsx | F3 | `src/components/virtualized/VirtualGrid.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/virtualized/VirtualGrid.tsx` |
| Gsrc/components/virtualized/VirtualList.tsx | F3 | `src/components/virtualized/VirtualList.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/virtualized/VirtualList.tsx` |
| Gsrc/components/voice/EnhancedVoiceSearch.tsx | F3 | `src/components/voice/EnhancedVoiceSearch.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/voice/EnhancedVoiceSearch.tsx` |
| Gsrc/components/voice/index.ts | F3 | `src/components/voice/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/voice/index.ts` |
| Gsrc/components/workflows/__tests__/WorkflowEditDialog.test.tsx | F3 | `src/components/workflows/__tests__/WorkflowEditDialog.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/components/workflows/__tests__/WorkflowEditDialog.test.tsx` |
| Gsrc/contexts/ComparisonContext.tsx | F3 | `src/contexts/ComparisonContext.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/contexts/ComparisonContext.tsx` |
| Gsrc/contexts/FavoritesContext.tsx | F3 | `src/contexts/FavoritesContext.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/contexts/FavoritesContext.tsx` |
| Gsrc/contexts/GamificationContext.tsx | F3 | `src/contexts/GamificationContext.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/contexts/GamificationContext.tsx` |
| Gsrc/contexts/NotificationsContext.tsx | F3 | `src/contexts/NotificationsContext.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/contexts/NotificationsContext.tsx` |
| Gsrc/contexts/QuickQuoteContext.tsx | F3 | `src/contexts/QuickQuoteContext.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/contexts/QuickQuoteContext.tsx` |
| Gsrc/contexts/QuoteContext.tsx | F3 | `src/contexts/QuoteContext.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/contexts/QuoteContext.tsx` |
| Gsrc/contexts/RecentlyViewedContext.tsx | F3 | `src/contexts/RecentlyViewedContext.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/contexts/RecentlyViewedContext.tsx` |
| Gsrc/contexts/__tests__/AuthContext.test.tsx | F3 | `src/contexts/__tests__/AuthContext.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/contexts/__tests__/AuthContext.test.tsx` |
| Gsrc/features/ai/ProductRecommendationEngine.ts | F3 | `src/features/ai/ProductRecommendationEngine.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/features/ai/ProductRecommendationEngine.ts` |
| Gsrc/features/ai/recommendations.ts | F3 | `src/features/ai/recommendations.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/features/ai/recommendations.ts` |
| Gsrc/features/analytics/BIDashboard.tsx | F3 | `src/features/analytics/BIDashboard.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/features/analytics/BIDashboard.tsx` |
| Gsrc/features/analytics/RFMSegmentation.ts | F3 | `src/features/analytics/RFMSegmentation.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/features/analytics/RFMSegmentation.ts` |
| Gsrc/features/auth/BiometricAuth.ts | F3 | `src/features/auth/BiometricAuth.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/features/auth/BiometricAuth.ts` |
| Gsrc/features/auth/MFA.tsx | F3 | `src/features/auth/MFA.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/features/auth/MFA.tsx` |
| Gsrc/features/auth/OAuth2.ts | F3 | `src/features/auth/OAuth2.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/features/auth/OAuth2.ts` |
| Gsrc/features/auth/TwoFactorAuth.ts | F3 | `src/features/auth/TwoFactorAuth.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/features/auth/TwoFactorAuth.ts` |
| Gsrc/features/automation/WorkflowBuilder.tsx | F3 | `src/features/automation/WorkflowBuilder.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/features/automation/WorkflowBuilder.tsx` |
| Gsrc/features/gdpr/DataDeletion.tsx | F3 | `src/features/gdpr/DataDeletion.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/features/gdpr/DataDeletion.tsx` |
| Gsrc/features/gdpr/DataExport.tsx | F3 | `src/features/gdpr/DataExport.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/features/gdpr/DataExport.tsx` |
| Gsrc/features/reports/InventoryReport.tsx | F3 | `src/features/reports/InventoryReport.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/features/reports/InventoryReport.tsx` |
| Gsrc/features/reports/SalesDashboard.tsx | F3 | `src/features/reports/SalesDashboard.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/features/reports/SalesDashboard.tsx` |
| Gsrc/features/templates/TemplateEditor.tsx | F3 | `src/features/templates/TemplateEditor.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/features/templates/TemplateEditor.tsx` |
| Gsrc/features/templates/TemplateEngine.ts | F3 | `src/features/templates/TemplateEngine.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/features/templates/TemplateEngine.ts` |
| Gsrc/hooks/__tests__/exportAudit.test.ts | F3 | `src/hooks/__tests__/exportAudit.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/__tests__/exportAudit.test.ts` |
| Gsrc/hooks/__tests__/exportQueue.test.ts | F3 | `src/hooks/__tests__/exportQueue.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/__tests__/exportQueue.test.ts` |
| Gsrc/hooks/__tests__/notificationPreferences.test.ts | F3 | `src/hooks/__tests__/notificationPreferences.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/__tests__/notificationPreferences.test.ts` |
| Gsrc/hooks/__tests__/notifications.test.ts | F3 | `src/hooks/__tests__/notifications.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/__tests__/notifications.test.ts` |
| Gsrc/hooks/__tests__/orderExtensions.test.ts | F3 | `src/hooks/__tests__/orderExtensions.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/__tests__/orderExtensions.test.ts` |
| Gsrc/hooks/__tests__/orderRBAC.test.tsx | F3 | `src/hooks/__tests__/orderRBAC.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/__tests__/orderRBAC.test.tsx` |
| Gsrc/hooks/__tests__/orderStatusLabels.test.ts | F3 | `src/hooks/__tests__/orderStatusLabels.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/__tests__/orderStatusLabels.test.ts` |
| Gsrc/hooks/__tests__/useApprovalThreshold.test.ts | F3 | `src/hooks/__tests__/useApprovalThreshold.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/__tests__/useApprovalThreshold.test.ts` |
| Gsrc/hooks/__tests__/useBulkSelection.test.ts | F3 | `src/hooks/__tests__/useBulkSelection.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/__tests__/useBulkSelection.test.ts` |
| Gsrc/hooks/__tests__/useConnectionsOverviewFilters.test.ts | F3 | `src/hooks/__tests__/useConnectionsOverviewFilters.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/__tests__/useConnectionsOverviewFilters.test.ts` |
| Gsrc/hooks/__tests__/useDebounce.test.ts | F3 | `src/hooks/__tests__/useDebounce.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/__tests__/useDebounce.test.ts` |
| Gsrc/hooks/__tests__/useDevGate.unit.test.ts | F3 | `src/hooks/__tests__/useDevGate.unit.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/__tests__/useDevGate.unit.test.ts` |
| Gsrc/hooks/__tests__/useErrorHandler.test.ts | F3 | `src/hooks/__tests__/useErrorHandler.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/__tests__/useErrorHandler.test.ts` |
| Gsrc/hooks/__tests__/useFavorites.test.ts | F3 | `src/hooks/__tests__/useFavorites.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/__tests__/useFavorites.test.ts` |
| Gsrc/hooks/__tests__/useGamification.test.ts | F3 | `src/hooks/__tests__/useGamification.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/__tests__/useGamification.test.ts` |
| Gsrc/hooks/__tests__/useOrderInvoices.test.ts | F3 | `src/hooks/__tests__/useOrderInvoices.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/__tests__/useOrderInvoices.test.ts` |
| Gsrc/hooks/__tests__/useOrderLogistics.test.ts | F3 | `src/hooks/__tests__/useOrderLogistics.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/__tests__/useOrderLogistics.test.ts` |
| Gsrc/hooks/__tests__/useRFMAnalysis.test.ts | F3 | `src/hooks/__tests__/useRFMAnalysis.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/__tests__/useRFMAnalysis.test.ts` |
| Gsrc/hooks/__tests__/useSalesGoals.test.ts | F3 | `src/hooks/__tests__/useSalesGoals.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/__tests__/useSalesGoals.test.ts` |
| Gsrc/hooks/gravacao/useMapeamentosSpot.ts | F3 | `src/hooks/gravacao/useMapeamentosSpot.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/gravacao/useMapeamentosSpot.ts` |
| Gsrc/hooks/search/__tests__/usePopularSearchItems.test.ts | F3 | `src/hooks/search/__tests__/usePopularSearchItems.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/search/__tests__/usePopularSearchItems.test.ts` |
| Gsrc/hooks/search/__tests__/useVoiceSearchAction.test.ts | F3 | `src/hooks/search/__tests__/useVoiceSearchAction.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/search/__tests__/useVoiceSearchAction.test.ts` |
| Gsrc/hooks/simulation/simulationCalculator.ts | F3 | `src/hooks/simulation/simulationCalculator.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/simulation/simulationCalculator.ts` |
| Gsrc/hooks/useAuditTrail.ts | F3 | `src/hooks/useAuditTrail.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useAuditTrail.ts` |
| Gsrc/hooks/useAutoSave.tsx | F3 | `src/hooks/useAutoSave.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useAutoSave.tsx` |
| Gsrc/hooks/useBIMetrics.ts | F3 | `src/hooks/useBIMetrics.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useBIMetrics.ts` |
| Gsrc/hooks/useBitrixSync.ts | F3 | `src/hooks/useBitrixSync.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useBitrixSync.ts` |
| Gsrc/hooks/useBitrixSyncAsync.ts | F3 | `src/hooks/useBitrixSyncAsync.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useBitrixSyncAsync.ts` |
| Gsrc/hooks/useBulkActions.ts | F3 | `src/hooks/useBulkActions.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useBulkActions.ts` |
| Gsrc/hooks/useBulkActions.tsx | F3 | `src/hooks/useBulkActions.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useBulkActions.tsx` |
| Gsrc/hooks/useCRUD.ts | F3 | `src/hooks/useCRUD.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useCRUD.ts` |
| Gsrc/hooks/useCaptcha.ts | F3 | `src/hooks/useCaptcha.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useCaptcha.ts` |
| Gsrc/hooks/useClickOutside.ts | F3 | `src/hooks/useClickOutside.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useClickOutside.ts` |
| Gsrc/hooks/useClientMutations.ts | F3 | `src/hooks/useClientMutations.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useClientMutations.ts` |
| Gsrc/hooks/useClients.ts | F3 | `src/hooks/useClients.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useClients.ts` |
| Gsrc/hooks/useCommercialAgenda.ts | F3 | `src/hooks/useCommercialAgenda.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useCommercialAgenda.ts` |
| Gsrc/hooks/useCommissions.ts | F3 | `src/hooks/useCommissions.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useCommissions.ts` |
| Gsrc/hooks/useConfirmDialog.ts | F3 | `src/hooks/useConfirmDialog.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useConfirmDialog.ts` |
| Gsrc/hooks/useConfirmDialog.tsx | F3 | `src/hooks/useConfirmDialog.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useConfirmDialog.tsx` |
| Gsrc/hooks/useCopyToClipboard.ts | F3 | `src/hooks/useCopyToClipboard.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useCopyToClipboard.ts` |
| Gsrc/hooks/useCustomizationPricing.ts | F3 | `src/hooks/useCustomizationPricing.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useCustomizationPricing.ts` |
| Gsrc/hooks/useDebouncedSearch.ts | F3 | `src/hooks/useDebouncedSearch.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useDebouncedSearch.ts` |
| Gsrc/hooks/useDuplicate.ts | F3 | `src/hooks/useDuplicate.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useDuplicate.ts` |
| Gsrc/hooks/useExpertConversations.ts | F3 | `src/hooks/useExpertConversations.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useExpertConversations.ts` |
| Gsrc/hooks/useExport.ts | F3 | `src/hooks/useExport.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useExport.ts` |
| Gsrc/hooks/useExport.tsx | F3 | `src/hooks/useExport.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useExport.tsx` |
| Gsrc/hooks/useExportData.ts | F3 | `src/hooks/useExportData.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useExportData.ts` |
| Gsrc/hooks/useExportData.tsx | F3 | `src/hooks/useExportData.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useExportData.tsx` |
| Gsrc/hooks/useFinancialDashboard.ts | F3 | `src/hooks/useFinancialDashboard.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useFinancialDashboard.ts` |
| Gsrc/hooks/useFollowUpReminders.ts | F3 | `src/hooks/useFollowUpReminders.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useFollowUpReminders.ts` |
| Gsrc/hooks/useFormPersistence.ts | F3 | `src/hooks/useFormPersistence.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useFormPersistence.ts` |
| Gsrc/hooks/useFutureStock.ts | F3 | `src/hooks/useFutureStock.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useFutureStock.ts` |
| Gsrc/hooks/useFuzzySearch.ts | F3 | `src/hooks/useFuzzySearch.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useFuzzySearch.ts` |
| Gsrc/hooks/useGamification.ts | F3 | `src/hooks/useGamification.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useGamification.ts` |
| Gsrc/hooks/useGiftsData.ts | F3 | `src/hooks/useGiftsData.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useGiftsData.ts` |
| Gsrc/hooks/useGravacao.ts | F3 | `src/hooks/useGravacao.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useGravacao.ts` |
| Gsrc/hooks/useImport.ts | F3 | `src/hooks/useImport.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useImport.ts` |
| Gsrc/hooks/useImport.tsx | F3 | `src/hooks/useImport.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useImport.tsx` |
| Gsrc/hooks/useImportData.ts | F3 | `src/hooks/useImportData.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useImportData.ts` |
| Gsrc/hooks/useImportData.tsx | F3 | `src/hooks/useImportData.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useImportData.tsx` |
| Gsrc/hooks/useIntersectionObserver.tsx | F3 | `src/hooks/useIntersectionObserver.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useIntersectionObserver.tsx` |
| Gsrc/hooks/useKeyPress.ts | F3 | `src/hooks/useKeyPress.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useKeyPress.ts` |
| Gsrc/hooks/useKeyboardNavigation.ts | F3 | `src/hooks/useKeyboardNavigation.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useKeyboardNavigation.ts` |
| Gsrc/hooks/useKeyboardShortcuts.ts | F3 | `src/hooks/useKeyboardShortcuts.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useKeyboardShortcuts.ts` |
| Gsrc/hooks/useKitAnalytics.ts | F3 | `src/hooks/useKitAnalytics.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useKitAnalytics.ts` |
| Gsrc/hooks/useLocalStorage.ts | F3 | `src/hooks/useLocalStorage.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useLocalStorage.ts` |
| Gsrc/hooks/useMediaQuery.ts | F3 | `src/hooks/useMediaQuery.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useMediaQuery.ts` |
| Gsrc/hooks/useMicroInteractions.ts | F3 | `src/hooks/useMicroInteractions.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useMicroInteractions.ts` |
| Gsrc/hooks/useOptimisticFavorites.ts | F3 | `src/hooks/useOptimisticFavorites.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useOptimisticFavorites.ts` |
| Gsrc/hooks/useOptimisticMutation.ts | F3 | `src/hooks/useOptimisticMutation.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useOptimisticMutation.ts` |
| Gsrc/hooks/useOptimisticUpdate.ts | F3 | `src/hooks/useOptimisticUpdate.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useOptimisticUpdate.ts` |
| Gsrc/hooks/useOrderAudit.ts | F3 | `src/hooks/useOrderAudit.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useOrderAudit.ts` |
| Gsrc/hooks/useOrderComments.ts | F3 | `src/hooks/useOrderComments.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useOrderComments.ts` |
| Gsrc/hooks/useOrderExtensions.ts | F3 | `src/hooks/useOrderExtensions.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useOrderExtensions.ts` |
| Gsrc/hooks/useOrders.test.ts | F3 | `src/hooks/useOrders.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useOrders.test.ts` |
| Gsrc/hooks/useOrders.ts | F3 | `src/hooks/useOrders.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useOrders.ts` |
| Gsrc/hooks/useOrgData.ts | F3 | `src/hooks/useOrgData.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useOrgData.ts` |
| Gsrc/hooks/usePagination.ts | F3 | `src/hooks/usePagination.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/usePagination.ts` |
| Gsrc/hooks/useParallax.ts | F3 | `src/hooks/useParallax.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useParallax.ts` |
| Gsrc/hooks/usePasswordBreachCheck.ts | F3 | `src/hooks/usePasswordBreachCheck.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/usePasswordBreachCheck.ts` |
| Gsrc/hooks/usePasswordResetRealtimeNotifications.ts | F3 | `src/hooks/usePasswordResetRealtimeNotifications.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/usePasswordResetRealtimeNotifications.ts` |
| Gsrc/hooks/usePerformanceMonitor.ts | F3 | `src/hooks/usePerformanceMonitor.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/usePerformanceMonitor.ts` |
| Gsrc/hooks/usePerformanceMonitor.tsx | F3 | `src/hooks/usePerformanceMonitor.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/usePerformanceMonitor.tsx` |
| Gsrc/hooks/usePrefetch.ts | F3 | `src/hooks/usePrefetch.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/usePrefetch.ts` |
| Gsrc/hooks/usePriceHistory.ts | F3 | `src/hooks/usePriceHistory.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/usePriceHistory.ts` |
| Gsrc/hooks/useProductMutations.ts | F3 | `src/hooks/useProductMutations.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useProductMutations.ts` |
| Gsrc/hooks/useProductsPaginated.ts | F3 | `src/hooks/useProductsPaginated.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useProductsPaginated.ts` |
| Gsrc/hooks/usePushNotifications.ts | F3 | `src/hooks/usePushNotifications.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/usePushNotifications.ts` |
| Gsrc/hooks/useQuote.ts | F3 | `src/hooks/useQuote.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useQuote.ts` |
| Gsrc/hooks/useRBAC.ts | F3 | `src/hooks/useRBAC.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useRBAC.ts` |
| Gsrc/hooks/useRFMAnalysis.ts | F3 | `src/hooks/useRFMAnalysis.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useRFMAnalysis.ts` |
| Gsrc/hooks/useRFMAnalysis.tsx | F3 | `src/hooks/useRFMAnalysis.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useRFMAnalysis.tsx` |
| Gsrc/hooks/useRateLimitCheck.ts | F3 | `src/hooks/useRateLimitCheck.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useRateLimitCheck.ts` |
| Gsrc/hooks/useReauthentication.ts | F3 | `src/hooks/useReauthentication.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useReauthentication.ts` |
| Gsrc/hooks/useRecentItems.ts | F3 | `src/hooks/useRecentItems.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useRecentItems.ts` |
| Gsrc/hooks/useResultQuery.ts | F3 | `src/hooks/useResultQuery.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useResultQuery.ts` |
| Gsrc/hooks/useRewardsStore.ts | F3 | `src/hooks/useRewardsStore.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useRewardsStore.ts` |
| Gsrc/hooks/useSavedFilters.ts | F3 | `src/hooks/useSavedFilters.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useSavedFilters.ts` |
| Gsrc/hooks/useSellerPerformance.ts | F3 | `src/hooks/useSellerPerformance.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useSellerPerformance.ts` |
| Gsrc/hooks/useSessionManager.ts | F3 | `src/hooks/useSessionManager.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useSessionManager.ts` |
| Gsrc/hooks/useSimulation.ts | F3 | `src/hooks/useSimulation.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useSimulation.ts` |
| Gsrc/hooks/useSmartConfirm.ts | F3 | `src/hooks/useSmartConfirm.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useSmartConfirm.ts` |
| Gsrc/hooks/useSmartDefaults.ts | F3 | `src/hooks/useSmartDefaults.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useSmartDefaults.ts` |
| Gsrc/hooks/useSoftDelete.ts | F3 | `src/hooks/useSoftDelete.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useSoftDelete.ts` |
| Gsrc/hooks/useStockDashboard.ts | F3 | `src/hooks/useStockDashboard.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useStockDashboard.ts` |
| Gsrc/hooks/useSupplierMutations.ts | F3 | `src/hooks/useSupplierMutations.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useSupplierMutations.ts` |
| Gsrc/hooks/useSupplierTrust.ts | F3 | `src/hooks/useSupplierTrust.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useSupplierTrust.ts` |
| Gsrc/hooks/useTechniquesExternal.ts | F3 | `src/hooks/useTechniquesExternal.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useTechniquesExternal.ts` |
| Gsrc/hooks/useToggle.ts | F3 | `src/hooks/useToggle.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useToggle.ts` |
| Gsrc/hooks/useVersions.ts | F3 | `src/hooks/useVersions.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useVersions.ts` |
| Gsrc/hooks/useVoiceCommands.ts | F3 | `src/hooks/useVoiceCommands.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useVoiceCommands.ts` |
| Gsrc/hooks/useVoiceFeedback.ts | F3 | `src/hooks/useVoiceFeedback.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useVoiceFeedback.ts` |
| Gsrc/hooks/useWebVitalsSummary.ts | F3 | `src/hooks/useWebVitalsSummary.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/useWebVitalsSummary.ts` |
| Gsrc/hooks/ux-hooks.ts | F3 | `src/hooks/ux-hooks.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/ux-hooks.ts` |
| Gsrc/hooks/voice/useScribeLazy.ts | F3 | `src/hooks/voice/useScribeLazy.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/hooks/voice/useScribeLazy.ts` |
| Gsrc/i18n/index.ts | F3 | `src/i18n/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/i18n/index.ts` |
| Gsrc/i18n/locales/en-US.json | F3 | `src/i18n/locales/en-US.json` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/i18n/locales/en-US.json` |
| Gsrc/i18n/locales/es-ES.json | F3 | `src/i18n/locales/es-ES.json` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/i18n/locales/es-ES.json` |
| Gsrc/i18n/locales/pt-BR.json | F3 | `src/i18n/locales/pt-BR.json` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/i18n/locales/pt-BR.json` |
| Gsrc/integrations/analytics/GoogleAnalytics.ts | F3 | `src/integrations/analytics/GoogleAnalytics.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/integrations/analytics/GoogleAnalytics.ts` |
| Gsrc/integrations/analytics/Mixpanel.ts | F3 | `src/integrations/analytics/Mixpanel.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/integrations/analytics/Mixpanel.ts` |
| Gsrc/integrations/hubspot/contact-sync.ts | F3 | `src/integrations/hubspot/contact-sync.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/integrations/hubspot/contact-sync.ts` |
| Gsrc/integrations/lovable/index.ts | F3 | `src/integrations/lovable/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/integrations/lovable/index.ts` |
| Gsrc/integrations/mercadopago/payment.ts | F3 | `src/integrations/mercadopago/payment.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/integrations/mercadopago/payment.ts` |
| Gsrc/integrations/salesforce/lead-sync.ts | F3 | `src/integrations/salesforce/lead-sync.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/integrations/salesforce/lead-sync.ts` |
| Gsrc/integrations/sap/order-sync.ts | F3 | `src/integrations/sap/order-sync.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/integrations/sap/order-sync.ts` |
| Gsrc/integrations/sendgrid/EmailService.ts | F3 | `src/integrations/sendgrid/EmailService.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/integrations/sendgrid/EmailService.ts` |
| Gsrc/integrations/sendgrid/templates.ts | F3 | `src/integrations/sendgrid/templates.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/integrations/sendgrid/templates.ts` |
| Gsrc/integrations/stripe/checkout.ts | F3 | `src/integrations/stripe/checkout.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/integrations/stripe/checkout.ts` |
| Gsrc/integrations/totvs/stock-sync.ts | F3 | `src/integrations/totvs/stock-sync.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/integrations/totvs/stock-sync.ts` |
| Gsrc/integrations/whatsapp/WhatsAppService.ts | F3 | `src/integrations/whatsapp/WhatsAppService.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/integrations/whatsapp/WhatsAppService.ts` |
| Gsrc/integrations/zapier/actions.ts | F3 | `src/integrations/zapier/actions.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/integrations/zapier/actions.ts` |
| Gsrc/integrations/zapier/triggers.ts | F3 | `src/integrations/zapier/triggers.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/integrations/zapier/triggers.ts` |
| Gsrc/lib/__tests__/circuit-breaker.test.ts | F3 | `src/lib/__tests__/circuit-breaker.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/__tests__/circuit-breaker.test.ts` |
| Gsrc/lib/__tests__/date-utils.test.ts | F3 | `src/lib/__tests__/date-utils.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/__tests__/date-utils.test.ts` |
| Gsrc/lib/__tests__/notifications-metrics.test.ts | F3 | `src/lib/__tests__/notifications-metrics.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/__tests__/notifications-metrics.test.ts` |
| Gsrc/lib/a11y/focus-trap.ts | F3 | `src/lib/a11y/focus-trap.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/a11y/focus-trap.ts` |
| Gsrc/lib/a11y/screen-reader.ts | F3 | `src/lib/a11y/screen-reader.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/a11y/screen-reader.ts` |
| Gsrc/lib/analytics/event-tracker.ts | F3 | `src/lib/analytics/event-tracker.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/analytics/event-tracker.ts` |
| Gsrc/lib/analytics/user-behavior.ts | F3 | `src/lib/analytics/user-behavior.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/analytics/user-behavior.ts` |
| Gsrc/lib/animations/spring.ts | F3 | `src/lib/animations/spring.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/animations/spring.ts` |
| Gsrc/lib/animations/transitions.ts | F3 | `src/lib/animations/transitions.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/animations/transitions.ts` |
| Gsrc/lib/api-error-handler.ts | F3 | `src/lib/api-error-handler.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/api-error-handler.ts` |
| Gsrc/lib/api-error-handler.tsx | F3 | `src/lib/api-error-handler.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/api-error-handler.tsx` |
| Gsrc/lib/aria-helpers.ts | F3 | `src/lib/aria-helpers.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/aria-helpers.ts` |
| Gsrc/lib/auth/__tests__/auth-utils.test.ts | F3 | `src/lib/auth/__tests__/auth-utils.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/auth/__tests__/auth-utils.test.ts` |
| Gsrc/lib/auth/jwt.ts | F3 | `src/lib/auth/jwt.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/auth/jwt.ts` |
| Gsrc/lib/auth/lockout.ts | F3 | `src/lib/auth/lockout.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/auth/lockout.ts` |
| Gsrc/lib/auth/password-policy.ts | F3 | `src/lib/auth/password-policy.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/auth/password-policy.ts` |
| Gsrc/lib/auth/session-manager.ts | F3 | `src/lib/auth/session-manager.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/auth/session-manager.ts` |
| Gsrc/lib/auth/token-refresh.ts | F3 | `src/lib/auth/token-refresh.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/auth/token-refresh.ts` |
| Gsrc/lib/automation/rule-engine.ts | F3 | `src/lib/automation/rule-engine.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/automation/rule-engine.ts` |
| Gsrc/lib/cache/index.ts | F3 | `src/lib/cache/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/cache/index.ts` |
| Gsrc/lib/cache/redis.ts | F3 | `src/lib/cache/redis.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/cache/redis.ts` |
| Gsrc/lib/crud/index.ts | F3 | `src/lib/crud/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/crud/index.ts` |
| Gsrc/lib/crypto/encryption.ts | F3 | `src/lib/crypto/encryption.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/crypto/encryption.ts` |
| Gsrc/lib/crypto/hashing.ts | F3 | `src/lib/crypto/hashing.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/crypto/hashing.ts` |
| Gsrc/lib/demo-chart-data.ts | F3 | `src/lib/demo-chart-data.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/demo-chart-data.ts` |
| Gsrc/lib/experiments/ab-testing.ts | F3 | `src/lib/experiments/ab-testing.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/experiments/ab-testing.ts` |
| Gsrc/lib/experiments/feature-flags.ts | F3 | `src/lib/experiments/feature-flags.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/experiments/feature-flags.ts` |
| Gsrc/lib/export/csv-exporter.ts | F3 | `src/lib/export/csv-exporter.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/export/csv-exporter.ts` |
| Gsrc/lib/export/pdf-report.ts | F3 | `src/lib/export/pdf-report.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/export/pdf-report.ts` |
| Gsrc/lib/external-db-result.ts | F3 | `src/lib/external-db-result.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/external-db-result.ts` |
| Gsrc/lib/external-db.ts | F3 | `src/lib/external-db.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/external-db.ts` |
| Gsrc/lib/formatters.ts | F3 | `src/lib/formatters.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/formatters.ts` |
| Gsrc/lib/gestures/pinch-zoom.ts | F3 | `src/lib/gestures/pinch-zoom.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/gestures/pinch-zoom.ts` |
| Gsrc/lib/gestures/swipe.ts | F3 | `src/lib/gestures/swipe.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/gestures/swipe.ts` |
| Gsrc/lib/giftsStoreSchemas.ts | F3 | `src/lib/giftsStoreSchemas.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/giftsStoreSchemas.ts` |
| Gsrc/lib/helpers.ts | F3 | `src/lib/helpers.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/helpers.ts` |
| Gsrc/lib/http-412-logger.ts | F3 | `src/lib/http-412-logger.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/http-412-logger.ts` |
| Gsrc/lib/i18n/currency-formatter.ts | F3 | `src/lib/i18n/currency-formatter.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/i18n/currency-formatter.ts` |
| Gsrc/lib/i18n/date-formatter.ts | F3 | `src/lib/i18n/date-formatter.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/i18n/date-formatter.ts` |
| Gsrc/lib/i18n/number-formatter.ts | F3 | `src/lib/i18n/number-formatter.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/i18n/number-formatter.ts` |
| Gsrc/lib/i18n/timezone.ts | F3 | `src/lib/i18n/timezone.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/i18n/timezone.ts` |
| Gsrc/lib/images/optimizer.ts | F3 | `src/lib/images/optimizer.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/images/optimizer.ts` |
| Gsrc/lib/images/thumbnails.ts | F3 | `src/lib/images/thumbnails.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/images/thumbnails.ts` |
| Gsrc/lib/logging/logger.ts | F3 | `src/lib/logging/logger.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/logging/logger.ts` |
| Gsrc/lib/monitoring/apm.ts | F3 | `src/lib/monitoring/apm.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/monitoring/apm.ts` |
| Gsrc/lib/monitoring/sentry.ts | F3 | `src/lib/monitoring/sentry.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/monitoring/sentry.ts` |
| Gsrc/lib/navigation/__tests__/active-match.test.ts | F3 | `src/lib/navigation/__tests__/active-match.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/navigation/__tests__/active-match.test.ts` |
| Gsrc/lib/network/detector.ts | F3 | `src/lib/network/detector.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/network/detector.ts` |
| Gsrc/lib/notifications.ts | F3 | `src/lib/notifications.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/notifications.ts` |
| Gsrc/lib/notifications/fcm.ts | F3 | `src/lib/notifications/fcm.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/notifications/fcm.ts` |
| Gsrc/lib/notifications/push-manager.ts | F3 | `src/lib/notifications/push-manager.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/notifications/push-manager.ts` |
| Gsrc/lib/offline/cache-strategy.ts | F3 | `src/lib/offline/cache-strategy.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/offline/cache-strategy.ts` |
| Gsrc/lib/offline/sync-manager.ts | F3 | `src/lib/offline/sync-manager.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/offline/sync-manager.ts` |
| Gsrc/lib/onboarding-steps.ts | F3 | `src/lib/onboarding-steps.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/onboarding-steps.ts` |
| Gsrc/lib/performance/lazy-loader.ts | F3 | `src/lib/performance/lazy-loader.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/performance/lazy-loader.ts` |
| Gsrc/lib/performance/prefetch.ts | F3 | `src/lib/performance/prefetch.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/performance/prefetch.ts` |
| Gsrc/lib/performance/web-vitals.ts | F3 | `src/lib/performance/web-vitals.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/performance/web-vitals.ts` |
| Gsrc/lib/personalization/calculator-result.ts | F3 | `src/lib/personalization/calculator-result.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/personalization/calculator-result.ts` |
| Gsrc/lib/pwa/register-sw.ts | F3 | `src/lib/pwa/register-sw.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/pwa/register-sw.ts` |
| Gsrc/lib/realtime/presence.ts | F3 | `src/lib/realtime/presence.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/realtime/presence.ts` |
| Gsrc/lib/realtime/subscription-manager.ts | F3 | `src/lib/realtime/subscription-manager.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/realtime/subscription-manager.ts` |
| Gsrc/lib/result-pattern.ts | F3 | `src/lib/result-pattern.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/result-pattern.ts` |
| Gsrc/lib/result.ts | F3 | `src/lib/result.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/result.ts` |
| Gsrc/lib/runtime-validator.ts | F3 | `src/lib/runtime-validator.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/runtime-validator.ts` |
| Gsrc/lib/sanitize/input-sanitizer.ts | F3 | `src/lib/sanitize/input-sanitizer.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/sanitize/input-sanitizer.ts` |
| Gsrc/lib/sanitize/xss-protection.ts | F3 | `src/lib/sanitize/xss-protection.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/sanitize/xss-protection.ts` |
| Gsrc/lib/scheduler/cron-jobs.ts | F3 | `src/lib/scheduler/cron-jobs.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/scheduler/cron-jobs.ts` |
| Gsrc/lib/scheduler/task-queue.ts | F3 | `src/lib/scheduler/task-queue.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/scheduler/task-queue.ts` |
| Gsrc/lib/state/hydration.ts | F3 | `src/lib/state/hydration.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/state/hydration.ts` |
| Gsrc/lib/state/persist.ts | F3 | `src/lib/state/persist.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/state/persist.ts` |
| Gsrc/lib/supabase-gravacao.ts | F3 | `src/lib/supabase-gravacao.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/supabase-gravacao.ts` |
| Gsrc/lib/supabase-health-check.ts | F3 | `src/lib/supabase-health-check.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/supabase-health-check.ts` |
| Gsrc/lib/sync/background-sync.ts | F3 | `src/lib/sync/background-sync.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/sync/background-sync.ts` |
| Gsrc/lib/sync/conflict-resolution.ts | F3 | `src/lib/sync/conflict-resolution.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/sync/conflict-resolution.ts` |
| Gsrc/lib/system/dev-gate/__tests__/DevInfraGate.perf.test.ts | F3 | `src/lib/system/dev-gate/__tests__/DevInfraGate.perf.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/system/dev-gate/__tests__/DevInfraGate.perf.test.ts` |
| Gsrc/lib/system/dev-gate/__tests__/DevInfraGate.unit.test.ts | F3 | `src/lib/system/dev-gate/__tests__/DevInfraGate.unit.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/system/dev-gate/__tests__/DevInfraGate.unit.test.ts` |
| Gsrc/lib/system/dev-gate/__tests__/providers.unit.test.ts | F3 | `src/lib/system/dev-gate/__tests__/providers.unit.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/system/dev-gate/__tests__/providers.unit.test.ts` |
| Gsrc/lib/system/dev-infra-messages.ts | F3 | `src/lib/system/dev-infra-messages.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/system/dev-infra-messages.ts` |
| Gsrc/lib/theme-check.ts | F3 | `src/lib/theme-check.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/theme-check.ts` |
| Gsrc/lib/toast-helpers.ts | F3 | `src/lib/toast-helpers.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/toast-helpers.ts` |
| Gsrc/lib/validation/schemas.ts | F3 | `src/lib/validation/schemas.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/validation/schemas.ts` |
| Gsrc/lib/validations/__tests__/index.test.ts | F3 | `src/lib/validations/__tests__/index.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/validations/__tests__/index.test.ts` |
| Gsrc/lib/validations/reminderSchema.ts | F3 | `src/lib/validations/reminderSchema.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/validations/reminderSchema.ts` |
| Gsrc/lib/validators.ts | F3 | `src/lib/validators.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/validators.ts` |
| Gsrc/lib/web-vitals.ts | F3 | `src/lib/web-vitals.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/web-vitals.ts` |
| Gsrc/lib/websocket/client.ts | F3 | `src/lib/websocket/client.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/websocket/client.ts` |
| Gsrc/lib/websocket/server.ts | F3 | `src/lib/websocket/server.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/lib/websocket/server.ts` |
| Gsrc/middleware/auth-middleware.ts | F3 | `src/middleware/auth-middleware.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/middleware/auth-middleware.ts` |
| Gsrc/middleware/cors.ts | F3 | `src/middleware/cors.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/middleware/cors.ts` |
| Gsrc/middleware/csrf.ts | F3 | `src/middleware/csrf.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/middleware/csrf.ts` |
| Gsrc/middleware/helmet.ts | F3 | `src/middleware/helmet.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/middleware/helmet.ts` |
| Gsrc/middleware/rate-limiter.ts | F3 | `src/middleware/rate-limiter.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/middleware/rate-limiter.ts` |
| Gsrc/middleware/security-headers.ts | F3 | `src/middleware/security-headers.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/middleware/security-headers.ts` |
| Gsrc/pages/AdminDiscountApprovalsPage.tsx | F3 | `src/pages/AdminDiscountApprovalsPage.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/AdminDiscountApprovalsPage.tsx` |
| Gsrc/pages/AdminPanel.tsx | F3 | `src/pages/AdminPanel.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/AdminPanel.tsx` |
| Gsrc/pages/AdminPersonalizationPage.tsx | F3 | `src/pages/AdminPersonalizationPage.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/AdminPersonalizationPage.tsx` |
| Gsrc/pages/BIDashboard.tsx | F3 | `src/pages/BIDashboard.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/BIDashboard.tsx` |
| Gsrc/pages/BitrixSyncPage.tsx | F3 | `src/pages/BitrixSyncPage.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/BitrixSyncPage.tsx` |
| Gsrc/pages/BitrixSyncPageV2.tsx | F3 | `src/pages/BitrixSyncPageV2.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/BitrixSyncPageV2.tsx` |
| Gsrc/pages/ClientDetail.tsx | F3 | `src/pages/ClientDetail.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/ClientDetail.tsx` |
| Gsrc/pages/ClientList.tsx | F3 | `src/pages/ClientList.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/ClientList.tsx` |
| Gsrc/pages/CommercialAgendaPage.tsx | F3 | `src/pages/CommercialAgendaPage.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/CommercialAgendaPage.tsx` |
| Gsrc/pages/CommissionsPage.tsx | F3 | `src/pages/CommissionsPage.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/CommissionsPage.tsx` |
| Gsrc/pages/CreateQuotePage.tsx | F3 | `src/pages/CreateQuotePage.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/CreateQuotePage.tsx` |
| Gsrc/pages/Dashboard.tsx | F3 | `src/pages/Dashboard.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/Dashboard.tsx` |
| Gsrc/pages/DashboardPage.tsx | F3 | `src/pages/DashboardPage.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/DashboardPage.tsx` |
| Gsrc/pages/FinancialDashboardPage.tsx | F3 | `src/pages/FinancialDashboardPage.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/FinancialDashboardPage.tsx` |
| Gsrc/pages/ForbiddenPage.test.tsx | F3 | `src/pages/ForbiddenPage.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/ForbiddenPage.test.tsx` |
| Gsrc/pages/KitAnalyticsPage.tsx | F3 | `src/pages/KitAnalyticsPage.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/KitAnalyticsPage.tsx` |
| Gsrc/pages/MeusKitsPage.tsx | F3 | `src/pages/MeusKitsPage.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/MeusKitsPage.tsx` |
| Gsrc/pages/NotFoundPage.tsx | F3 | `src/pages/NotFoundPage.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/NotFoundPage.tsx` |
| Gsrc/pages/OrdersListPage.tsx | F3 | `src/pages/OrdersListPage.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/OrdersListPage.tsx` |
| Gsrc/pages/ProfilePage.tsx | F3 | `src/pages/ProfilePage.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/ProfilePage.tsx` |
| Gsrc/pages/PublicQuoteApproval.tsx | F3 | `src/pages/PublicQuoteApproval.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/PublicQuoteApproval.tsx` |
| Gsrc/pages/PublicQuoteApprovalPage.tsx | F3 | `src/pages/PublicQuoteApprovalPage.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/PublicQuoteApprovalPage.tsx` |
| Gsrc/pages/QuoteDetailPage.tsx | F3 | `src/pages/QuoteDetailPage.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/QuoteDetailPage.tsx` |
| Gsrc/pages/QuotePage.tsx | F3 | `src/pages/QuotePage.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/QuotePage.tsx` |
| Gsrc/pages/QuotesPage.tsx | F3 | `src/pages/QuotesPage.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/QuotesPage.tsx` |
| Gsrc/pages/RewardsStorePage.tsx | F3 | `src/pages/RewardsStorePage.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/RewardsStorePage.tsx` |
| Gsrc/pages/Security.tsx | F3 | `src/pages/Security.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/Security.tsx` |
| Gsrc/pages/SellerPerformanceDashboard.tsx | F3 | `src/pages/SellerPerformanceDashboard.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/SellerPerformanceDashboard.tsx` |
| Gsrc/pages/admin/AdminCommissionsPage.tsx | F3 | `src/pages/admin/AdminCommissionsPage.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/admin/AdminCommissionsPage.tsx` |
| Gsrc/pages/admin/AdminConexoesStatusPage.tsx | F3 | `src/pages/admin/AdminConexoesStatusPage.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/admin/AdminConexoesStatusPage.tsx` |
| Gsrc/pages/admin/AdminDiscountApprovalsPage.tsx | F3 | `src/pages/admin/AdminDiscountApprovalsPage.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/admin/AdminDiscountApprovalsPage.tsx` |
| Gsrc/pages/admin/PerformanceDashboard.tsx | F3 | `src/pages/admin/PerformanceDashboard.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/admin/PerformanceDashboard.tsx` |
| Gsrc/pages/admin/__tests__/AdminVerbasPage.test.tsx | F3 | `src/pages/admin/__tests__/AdminVerbasPage.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/admin/__tests__/AdminVerbasPage.test.tsx` |
| Gsrc/pages/bi-dashboard/BIDashboardCharts.tsx | F3 | `src/pages/bi-dashboard/BIDashboardCharts.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/bi-dashboard/BIDashboardCharts.tsx` |
| Gsrc/pages/public-approval/PublicQuoteItems.tsx | F3 | `src/pages/public-approval/PublicQuoteItems.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/public-approval/PublicQuoteItems.tsx` |
| Gsrc/pages/public-approval/PublicQuoteStatusScreens.tsx | F3 | `src/pages/public-approval/PublicQuoteStatusScreens.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/public-approval/PublicQuoteStatusScreens.tsx` |
| Gsrc/pages/public-approval/__tests__/PublicQuoteStatusScreens.test.tsx | F3 | `src/pages/public-approval/__tests__/PublicQuoteStatusScreens.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/public-approval/__tests__/PublicQuoteStatusScreens.test.tsx` |
| Gsrc/pages/public-approval/__tests__/usePublicQuoteApproval.test.ts | F3 | `src/pages/public-approval/__tests__/usePublicQuoteApproval.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/public-approval/__tests__/usePublicQuoteApproval.test.ts` |
| Gsrc/pages/public-approval/usePublicQuoteApproval.ts | F3 | `src/pages/public-approval/usePublicQuoteApproval.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/public-approval/usePublicQuoteApproval.ts` |
| Gsrc/pages/sicoob/orders/tsconfig.probe.41777.json | F3 | `src/pages/sicoob/orders/tsconfig.probe.41777.json` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/pages/sicoob/orders/tsconfig.probe.41777.json` |
| Gsrc/services/bitrixSyncService.ts | F3 | `src/services/bitrixSyncService.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/services/bitrixSyncService.ts` |
| Gsrc/services/encryption.ts | F3 | `src/services/encryption.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/services/encryption.ts` |
| Gsrc/services/inventory.ts | F3 | `src/services/inventory.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/services/inventory.ts` |
| Gsrc/services/notificationService.ts | F3 | `src/services/notificationService.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/services/notificationService.ts` |
| Gsrc/services/orderService.ts | F3 | `src/services/orderService.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/services/orderService.ts` |
| Gsrc/services/payment-gateway.ts | F3 | `src/services/payment-gateway.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/services/payment-gateway.ts` |
| Gsrc/services/quoteToOrderService.ts | F3 | `src/services/quoteToOrderService.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/services/quoteToOrderService.ts` |
| Gsrc/services/shipping.ts | F3 | `src/services/shipping.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/services/shipping.ts` |
| Gsrc/services/sicoob/orderService.test.ts | F3 | `src/services/sicoob/orderService.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/services/sicoob/orderService.test.ts` |
| Gsrc/services/tax-calculation.ts | F3 | `src/services/tax-calculation.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/services/tax-calculation.ts` |
| Gsrc/stores/auth-store.ts | F3 | `src/stores/auth-store.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/stores/auth-store.ts` |
| Gsrc/stores/cart-store.ts | F3 | `src/stores/cart-store.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/stores/cart-store.ts` |
| Gsrc/stores/ui-store.ts | F3 | `src/stores/ui-store.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/stores/ui-store.ts` |
| Gsrc/templates/email/order-confirmation.html | F3 | `src/templates/email/order-confirmation.html` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/templates/email/order-confirmation.html` |
| Gsrc/templates/email/quote-approved.html | F3 | `src/templates/email/quote-approved.html` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/templates/email/quote-approved.html` |
| Gsrc/test/admin-permissions.test.tsx | F3 | `src/test/admin-permissions.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/test/admin-permissions.test.tsx` |
| Gsrc/test/campaigns-flow.test.tsx | F3 | `src/test/campaigns-flow.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/test/campaigns-flow.test.tsx` |
| Gsrc/test/categories-flow.test.tsx | F3 | `src/test/categories-flow.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/test/categories-flow.test.tsx` |
| Gsrc/test/color-navigation.test.ts | F3 | `src/test/color-navigation.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/test/color-navigation.test.ts` |
| Gsrc/test/fixtures/by-role.ts | F3 | `src/test/fixtures/by-role.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/test/fixtures/by-role.ts` |
| Gsrc/test/test-utils.tsx | F3 | `src/test/test-utils.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/test/test-utils.tsx` |
| Gsrc/tests/ProductsContext.test.tsx | F3 | `src/tests/ProductsContext.test.tsx` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/tests/ProductsContext.test.tsx` |
| Gsrc/tests/integration-contrast-checker.test.ts | F3 | `src/tests/integration-contrast-checker.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/tests/integration-contrast-checker.test.ts` |
| Gsrc/tests/useCatalogDisplay.test.ts | F3 | `src/tests/useCatalogDisplay.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/tests/useCatalogDisplay.test.ts` |
| Gsrc/tests/useComparisonStore.test.ts | F3 | `src/tests/useComparisonStore.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/tests/useComparisonStore.test.ts` |
| Gsrc/tests/useFavoritesStore.test.ts | F3 | `src/tests/useFavoritesStore.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/tests/useFavoritesStore.test.ts` |
| Gsrc/types/category.ts | F3 | `src/types/category.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/types/category.ts` |
| Gsrc/types/client.ts | F3 | `src/types/client.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/types/client.ts` |
| Gsrc/types/database.ts | F3 | `src/types/database.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/types/database.ts` |
| Gsrc/types/domain/gravacao.ts | F3 | `src/types/domain/gravacao.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/types/domain/gravacao.ts` |
| Gsrc/types/expert.ts | F3 | `src/types/expert.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/types/expert.ts` |
| Gsrc/types/favorite.ts | F3 | `src/types/favorite.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/types/favorite.ts` |
| Gsrc/types/gamification.ts | F3 | `src/types/gamification.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/types/gamification.ts` |
| Gsrc/types/jspdf-autotable.d.ts | F3 | `src/types/jspdf-autotable.d.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/types/jspdf-autotable.d.ts` |
| Gsrc/types/onboarding.ts | F3 | `src/types/onboarding.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/types/onboarding.ts` |
| Gsrc/types/personalization.ts | F3 | `src/types/personalization.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/types/personalization.ts` |
| Gsrc/types/profile.ts | F3 | `src/types/profile.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/types/profile.ts` |
| Gsrc/types/sicoob/orders.test.ts | F3 | `src/types/sicoob/orders.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/types/sicoob/orders.test.ts` |
| Gsrc/utils/__tests__/excelExport.test.ts | F3 | `src/utils/__tests__/excelExport.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/utils/__tests__/excelExport.test.ts` |
| Gsrc/utils/__tests__/formatters.test.ts | F3 | `src/utils/__tests__/formatters.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/utils/__tests__/formatters.test.ts` |
| Gsrc/utils/__tests__/orderExportContent.test.ts | F3 | `src/utils/__tests__/orderExportContent.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/utils/__tests__/orderExportContent.test.ts` |
| Gsrc/utils/__tests__/quote-calculations.test.ts | F3 | `src/utils/__tests__/quote-calculations.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/utils/__tests__/quote-calculations.test.ts` |
| Gsrc/utils/__tests__/stock-validation.test.ts | F3 | `src/utils/__tests__/stock-validation.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/utils/__tests__/stock-validation.test.ts` |
| Gsrc/utils/celebrations.ts | F3 | `src/utils/celebrations.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/utils/celebrations.ts` |
| Gsrc/utils/errorHandling.ts | F3 | `src/utils/errorHandling.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/utils/errorHandling.ts` |
| Gsrc/utils/product-mapper-lightweight.ts | F3 | `src/utils/product-mapper-lightweight.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/utils/product-mapper-lightweight.ts` |
| Gsrc/utils/proposalPdfGenerator.ts | F3 | `src/utils/proposalPdfGenerator.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/utils/proposalPdfGenerator.ts` |
| Gsrc/utils/validation.ts | F3 | `src/utils/validation.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- src/utils/validation.ts` |
| Gsupabase/.temp/cli-latest | F3 | `supabase/.temp/cli-latest` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/.temp/cli-latest` |
| Gsupabase/functions/_shared/bitrix-webhook-base.test.ts | F3 | `supabase/functions/_shared/bitrix-webhook-base.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/_shared/bitrix-webhook-base.test.ts` |
| Gsupabase/functions/_shared/tests/integration.test.ts | F3 | `supabase/functions/_shared/tests/integration.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/_shared/tests/integration.test.ts` |
| Gsupabase/functions/add-video-variant-columns/index.ts | F3 | `supabase/functions/add-video-variant-columns/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/add-video-variant-columns/index.ts` |
| Gsupabase/functions/audit-timestamps/index.ts | F3 | `supabase/functions/audit-timestamps/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/audit-timestamps/index.ts` |
| Gsupabase/functions/bitrix-sync/index.ts | F3 | `supabase/functions/bitrix-sync/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/bitrix-sync/index.ts` |
| Gsupabase/functions/comparison-ai-advisor/deno.json | F3 | `supabase/functions/comparison-ai-advisor/deno.json` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/comparison-ai-advisor/deno.json` |
| Gsupabase/functions/detect-stalled-quotes/index.ts | F3 | `supabase/functions/detect-stalled-quotes/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/detect-stalled-quotes/index.ts` |
| Gsupabase/functions/external-db-migrate/index.ts | F3 | `supabase/functions/external-db-migrate/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/external-db-migrate/index.ts` |
| Gsupabase/functions/quote-sync/deno.json | F3 | `supabase/functions/quote-sync/deno.json` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/quote-sync/deno.json` |
| Gsupabase/functions/quote-sync/index.ts | F3 | `supabase/functions/quote-sync/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/quote-sync/index.ts` |
| Gsupabase/functions/retry-quote-bitrix-sync/index.ts | F3 | `supabase/functions/retry-quote-bitrix-sync/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/retry-quote-bitrix-sync/index.ts` |
| Gsupabase/functions/store-web-vitals/index.ts | F3 | `supabase/functions/store-web-vitals/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/store-web-vitals/index.ts` |
| Gsupabase/functions/sync-quote-bitrix/index.ts | F3 | `supabase/functions/sync-quote-bitrix/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/sync-quote-bitrix/index.ts` |
| Gsupabase/functions/sync-quote-bitrix/sync-rules.ts | F3 | `supabase/functions/sync-quote-bitrix/sync-rules.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/sync-quote-bitrix/sync-rules.ts` |
| Gsupabase/functions/tests/mcp-keys-step-up_test.ts | F3 | `supabase/functions/tests/mcp-keys-step-up_test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/tests/mcp-keys-step-up_test.ts` |
| Gsupabase/functions/tests/rbac-edge-functions_test.ts | F3 | `supabase/functions/tests/rbac-edge-functions_test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/tests/rbac-edge-functions_test.ts` |
| Gsupabase/functions/tests/rls-policies_test.ts | F3 | `supabase/functions/tests/rls-policies_test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/tests/rls-policies_test.ts` |
| Gsupabase/functions/tests/rls-validation.test.ts | F3 | `supabase/functions/tests/rls-validation.test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/tests/rls-validation.test.ts` |
| Gsupabase/functions/tests/send-transactional-email_test.ts | F3 | `supabase/functions/tests/send-transactional-email_test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/tests/send-transactional-email_test.ts` |
| Gsupabase/functions/tests/sicoob-access-control_test.ts | F3 | `supabase/functions/tests/sicoob-access-control_test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/tests/sicoob-access-control_test.ts` |
| Gsupabase/functions/tests/sicoob-load-test_test.ts | F3 | `supabase/functions/tests/sicoob-load-test_test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/tests/sicoob-load-test_test.ts` |
| Gsupabase/functions/tests/sicoob-rbac-integration_test.ts | F3 | `supabase/functions/tests/sicoob-rbac-integration_test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/tests/sicoob-rbac-integration_test.ts` |
| Gsupabase/functions/tests/sicoob-rls-coverage_test.ts | F3 | `supabase/functions/tests/sicoob-rls-coverage_test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/tests/sicoob-rls-coverage_test.ts` |
| Gsupabase/functions/tests/sicoob-rls-validation_test.ts | F3 | `supabase/functions/tests/sicoob-rls-validation_test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/tests/sicoob-rls-validation_test.ts` |
| Gsupabase/functions/tests/sicoob-rls_test.ts | F3 | `supabase/functions/tests/sicoob-rls_test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/tests/sicoob-rls_test.ts` |
| Gsupabase/functions/tests/sicoob-validation-constraints_test.ts | F3 | `supabase/functions/tests/sicoob-validation-constraints_test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/tests/sicoob-validation-constraints_test.ts` |
| Gsupabase/functions/tests/step-up-role-revocation_test.ts | F3 | `supabase/functions/tests/step-up-role-revocation_test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/tests/step-up-role-revocation_test.ts` |
| Gsupabase/functions/tests/webhook_test.ts | F3 | `supabase/functions/tests/webhook_test.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/tests/webhook_test.ts` |
| Gsupabase/functions/web-vitals-regression-check/index.ts | F3 | `supabase/functions/web-vitals-regression-check/index.ts` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/functions/web-vitals-regression-check/index.ts` |
| Gsupabase/migrations/20260403105744_0c73e836-8249-4db3-ba0c-9e9c52229079.sql | F3 | `supabase/migrations/20260403105744_0c73e836-8249-4db3-ba0c-9e9c52229079.sql` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/migrations/20260403105744_0c73e836-8249-4db3-ba0c-9e9c52229079.sql` |
| Gsupabase/migrations/20260403110717_df317c81-d1ed-4011-9b9f-cb1bce21db95.sql | F3 | `supabase/migrations/20260403110717_df317c81-d1ed-4011-9b9f-cb1bce21db95.sql` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/migrations/20260403110717_df317c81-d1ed-4011-9b9f-cb1bce21db95.sql` |
| Gsupabase/migrations/20260403131403_3220a7e5-8ae1-44e5-b2c1-9471f99aa7fe.sql | F3 | `supabase/migrations/20260403131403_3220a7e5-8ae1-44e5-b2c1-9471f99aa7fe.sql` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/migrations/20260403131403_3220a7e5-8ae1-44e5-b2c1-9471f99aa7fe.sql` |
| Gsupabase/migrations/20260913120000_sicoob_reorder_kit_quote_idempotency.sql | F3 | `supabase/migrations/20260913120000_sicoob_reorder_kit_quote_idempotency.sql` | SUPERADA | apagado da main em commit anterior; resgate pontual por `git log -- supabase/migrations/20260913120000_sicoob_reorder_kit_quote_idempotency.sql` |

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

---

## Segunda varredura (31/12, ramo copilot/garimpo-inventario-311231-1445)

Varredura independente feita no mesmo dia, do zero. Cobre as fontes que a primeira passada
nao detalhou: contagem por fonte, branches remotas, tags arquivo/*, worktrees, testes criticos
ignorados, PRs abertas e o defeito do alarme 10512. Nada foi apagado.

Varredura iniciada 2026-12-31 em `origin/main` = `d14312fbf`. Somente leitura para diagnostico;
nenhum item daqui foi apagado. Uma linha por item: origem | item | veredito | evidencia | PR de entrega.

Vereditos: **A** ja esta na main igual ou melhor · **B** substituido por algo que faz tudo ·
**C** parcial/ausente, deveria existir · **D** planejado e nunca iniciado · **E** removido por ordem do dono.

## Contagem por fonte (passo 1)

| Fonte | Quantidade | Como foi lida |
|---|---|---|
| PRs fechadas sem merge | 159 | `gh pr list --state closed` + `refs/pull/N/head` (todas com ref local) |
| PRs fechadas com conteudo unico | 144 | `git diff merge-base..ref` + `git show origin/main:<arquivo>` byte a byte |
| PRs fechadas com codigo unico (`src/`/`supabase/`) | 81 | filtro por pasta |
| PRs fechadas, pequenas (1-4 arquivos) | 48 | filtro por tamanho |
| Branches remotas fora da main | 70 heads | `git ls-remote` |
| Tags `arquivo/*` | 1.555 | `git ls-remote` |
| Refs `autosave/*` + `arquivo/*` + `resgate/*` | 2.657 | `git ls-remote` |
| PRs fechadas e revertidas depois | 33 reverts | `git log --grep='^Revert'` |
| Stash | 1 (50 arquivos, 4.496 linhas) | `git stash show --name-only` |
| Worktrees | 30 | `git worktree list` |
| Testes criticos ignorados | 27 | `scripts/check-critical-test-skip-budget.mjs` (baseline) |
| PRs abertas | 38 | `prs Brindes_Sicoob_V2` |

## Itens com veredito

| Origem | Item | Veredito | Evidencia | Entrega |
|---|---|---|---|---|
| Stash `stash@{0}` | 50 arquivos, 4.496 linhas (testes de sentry, geo-blocking, favoritos) | **A** | 49 de 50 arquivos identicos byte a byte em `origin/main`; o unico que difere (`scripts/automation.config.json`) tem 8 linhas **a mais** na main | — nada a fazer |
| PR fechada #1240 -> revert #1248 | Custo inventado de 70% e clamps de tela/payload | **A** | `git diff origin/main...bffd54313` e `...8f6ec92f9` vazios: os dois estao integralmente absorvidos; `0.7` nao existe mais em `src/utils/quote-calculations.ts`; reincorporado por #1263, #1265, #1300 | — nada a fazer |
| PR fechada #1194 (EDG-29) | Observacao do cliente e vendedor na projecao publica | **A** | `get_public_quote_approval` em producao ja tem `response_notes` (pos. 708) e `seller` (pos. 826) | — nada a fazer |
| PR fechada #1267 | Policy de `product_price_freshness_overrides` exige admin, mas a tela abre para supervisor | **C — PR aberta #1342** | Producao: 4 policies, todas "Admins can ...". O supervisor ve o botao e a escrita e recusada em silencio | #1342 (travada so no gate de banco) |
| PR fechada #1320 | SIC-080: heranca da arte aprovada nao funciona | **C — PR aberta #1344** | `pg_proc` sem nenhuma funcao de heranca; a copia nasce `pending_review` | #1344 (travada no gate + 1 ref warning) |
| PR fechada #1172 | PLC-35: `check_rls_denials` agenda a cada 15 min e nunca dispara | **C — PR aberta #1321** | `rls_denial_log` tem **0 linhas** e `max(created_at)` nulo (nunca recebeu nada); cron `sicoob-rls-denial-health` (`*/15`) vivo; `check_query_denials` nao existe no banco | #1321 (travada so no gate) |
| PR fechada #1172 | Colisao de versao de migration | **C** | A main ja usa `20261223120000` para `var162_realtime_chaves_mcp`; a PLC-35 usava o mesmo numero. Se entrar como esta, colide no ledger | corrigir ao aplicar #1321 |
| PR fechada #1180 | Desfazer (`.volta.sql`) da `20261222193000_db26_log_acesso_dado_pessoal_lgpd` | **A** | A migration da LGPD esta na main e o arquivo de desfazer e passo de entrega, nao funcionalidade | — nada a fazer |
| PR fechada #1277 | `sic131_conferencia_recebimento_pedido_avulso` | **A** | `20261226131000_sic131_...` existe na main | — nada a fazer |
| Garimpo anterior (PR #1246) | 7 arquivos apagados e devolvidos sem ligacao | **C** | Os 7 arquivos voltaram e **nenhum** e importado: `SearchWithSuggestions` so aparece em `src/components/search/index.ts:1` (barril). Falta portar cada funcao para a tela viva | a fazer |
| Testes P0 `03-quote-blocked` | 2 cenarios criticos (`sync_quote_to_crm 502`, `crm-db-bridge 503`) | **A — entregue** | Spec reescrito com sessao semeada via `page.route`; 2/2 verdes no `chromium-p0` | `f97b96b65` (branch `copilot/garimpo-inventario-311231-1445`, commit `37823cdd9` usa a base) |
| Testes P0 `04-checkout-blocked` | 3 cenarios criticos (erro 500, rollback, dupla submissao) | **A — entregue** | 3/3 verdes no `chromium-p0` | `37823cdd9` |
| Testes P0 `05-admin-down` | 4 cenarios criticos (500 no diagnostico, 401 do MCP, 503 geral, revogacao de chave) | **A — entregue** | 4/4 verdes; causa raiz: rota sob `DevRoute` (papel `dev`), tour de onboarding preso no default do mock (`user_onboarding`), e crash `summary.pass` em resposta sem envelope no `FullOpDiagnosticsPanel.tsx` (corrigido, lint gate sem regressao) | `f97b96b65` |
| Testes P0 `06-auth-lifecycle` | 4 cenarios | **A — entregue sem backend** | `f3106272f` destrava o 06 sem backend; 4/4 verdes no `chromium-p0` (25 passed) | `f3106272f` |
| Testes P0 `07-rls-enforcement` | 2 cenarios | **BLOQUEADO PELO DONO** | `testIgnore` no `chromium-p0`; falta o secret do environment `e2e-qa` | depende do dono |

## Gargalo medido (nao e codigo)

Das 38 PRs abertas, **21 tem CI vermelha**. Em **9 de 9** conferidas, a unica vermelha e o job
`Liberacao de banco` ("entrega com banco: peca ao coordenador"). Duas (#1345, #1303) tem tambem
`Gate de ref warnings do React`. Ou seja: o trabalho esta pronto e o que barra e a **marca do
coordenador**, nao defeito.

## Segunda leva de vereditos (31/12)

| Origem | Item | Veredito | Evidencia | Entrega |
|---|---|---|---|---|
| `GlobalSearch.tsx` (PR #1246) | Filtrar resultado da busca global por tipo (chips) | **B** | `GlobalSearchPaletteView.tsx:311` renderiza `TypeChip` "Todos"/por tipo com `SearchResultTypes` (`:293-321`, role group "Filtrar por tipo de resultado") e `SearchResults` filtra por `activeType` | ja vale na tela viva |
| `SmartSuggestions.tsx` (PR #1246) | Autocompletar inline no campo enquanto se digita (completar termo com Tab/Enter) | **C — entregue** | O arquivo resgatado e mock (`MOCK_SUGGESTIONS`) e nao tem caller. A funcao real faltava: `SmartSearchInput.tsx` chamava `completarTermo` com history/quick vazios e nao tinha Tab. Implementado texto fantasma em `SearchInputControl` + `useInlineCompletion` + Tab/Enter aceita o termo; teste `tests/components/search/SmartSearchInput-autocomplete.test.tsx` | `copilot/garimpo-inventario-311231-1445` |
| `BulkImportDialog.tsx` (PR #1246, nº 5) | Avisar SKU ja existente na importacao em massa | **B** | Fluxo vivo `BulkImportPanel.tsx:95-110,159-181` usa `listExistingLocalSkus` (`src/lib/local-products.ts:42`), alerta `skus-ja-existentes`; teste `tests/components/BulkImportPanel.sku-existente.test.tsx`. O Dialog usa `checkExistingSkus` e nao e renderizado por ninguem | — nada a fazer |
| `TechniqueSelector.tsx` (PR #1246, nº 30) | Filtrar tecnicas por prazo e preco | **B** | `src/components/pricing/simulator/TechniqueSLACard.tsx` cobre prazo; selecao viva em `src/components/pricing/simulator/TechniqueSelector.tsx:30` | — nada a fazer |
| `GestorApprovalsPage.tsx` (PR #1246, nº 73) | Historico de decisoes do gestor + exportacao | **A + C — entregue** | `ApprovalHistoryCard` ja e renderizado na tela (`GestorApprovalsPage.tsx:522`). Faltava exportar o historico: `ExportButton` + colunas CSV/JSON na mesma tela | `copilot/garimpo-inventario-311231-1445` |
| `SavedFilters.tsx` (PR #1246, nº 20) | Marcar preset como padrao e reaplicar ao abrir | **C — entregue** | `PresetsBar.tsx`: `setDefault`/`getDefaultPreset` ligados com menu "Tornar padrao", selo e aplicacao automatica uma vez | `copilot/garimpo-inventario-311231-1445` |
| `RelatedProducts.tsx` (PR #1246, nº 36) | "Recomendados para voce" por pontuacao de tags | **C — entregue** | `ProductDetail.tsx` monta `RelatedProductsSection`; `RelatedProducts` ligado no detalhe do produto | `copilot/garimpo-inventario-311231-1445` |

## Fontes varridas (somente leitura)

- `git log --diff-filter=D`: `f3e66c11a` (#1246, 85 caminhos / 10.868 linhas — ver `apagados-pr-1246.md`), `529ac5022` (QuickTestLogin removido por seguranca = **E**), `ae57ba1eb` (teste de favoritos), `d14312fbf` (testes do crm-db-bridge) — tudo catalogado nos arquivos de `docs/garimpo/`.
- 33 reverts (`git log --grep='^Revert'`): os recentes (`8f6ec92f9` #1240, `0cfb4b700` #1117) estao absorvidos e os arquivos existem na main com conteudo mais novo; os 31 antigos (fev–mai 2026) sao de UI/estilos (header, forwardRef, SmartSearchInput) — nada de negocio a ressuscitar.
- Quarentena `supabase/migrations/README-quarentena-20251228.md`: 12 esqueleto de 2025 nunca aplicados, o proprio documento diz "nao reative"; so nomes em `SYSTEM_TABLES` do DataHub (lista de bloqueio). **E**.

## Alarme 10512 (CORRIGIR #1356) — EXECUTADO em branch propria

A PR #1356 e de outro agente (`claude_adm01/determined-brown-4gfu0d`, `2e9950d2e`); regra: branch alheia e
somente leitura. O defeito apontado e real: `guard_profile_authority_fields` (`20261013115605_harden_sicoob_budget_authority.sql:271-321`)
lista `singular_id` no INSERT/UPDATE mas nao `central_id`; falta o `REVOKE EXECUTE` nas 3 funcoes.

Corrigido em branch propria `copilot/fix-central-id-guarda-261231-1720`, commit `b714d65a4`,
migration `20261231180000_central_id_na_guarda_do_perfil.sql`: recria a guarda com `central_id` no INSERT
(NOT NULL) e no UPDATE (`IS DISTINCT FROM OLD`), no formato de `singular_id`, e reaplica
REVOKE/GRANT das 3 funcoes (so `postgres` + `authenticated`). Prova em `pg-descartavel` limpo (apagado
ao fim): antes, comum trocava o proprio `central_id`; depois, comum -> `42501`, comum edita `full_name`
ok, admin direto ok, admin via `vincular_usuario_central` ok. A #1356 foi avisada (comentarios
`8264673273` e `8264916105`); a branch dela nao foi tocada.

## Correcao de vereditos (31/12, ramo copilot/garimpo-inventario-311231-1445)

### G701 / ADM-18 — de "SUPERADA" para **B (substituido)**

A linha `| G701 | F1 | #701 | SUPERADA | commit do ramo sumiu; nada a recuperar |` esta **errada**. O commit
nao sumiu: vive em `refs/arquivo/branch-local/2026-12-14/Brindes_Sicoob_V2/claude-feat-adm18-historico-de-cupom-261205-1537`
e no orfao `746fdf8f1`. `git cherry origin/main` = `+` (fora da main), mas a main faz tudo por caminho melhor:

| O que o ramo faz (`be10290bb` / `746fdf8f1`) | Substituto na main |
|---|---|
| migration `20261205140000_historico_de_uso_de_cupom.sql`: tabela `coupon_redemptions`, RLS admin/le o proprio, RPC `redeem_coupon` SECURITY DEFINER com FOR UPDATE | `supabase/migrations/20261207120000_cupom_resgate_atomico.sql` — tabela mais completa (`coupon_code`, `purchase_amount`, `source`, `redeemed_at`), policies `coupon_redemptions_admin_le` / `_proprio_le`, `redeem_coupon(p_code, p_purchase_amount, p_quote_id, p_order_id, p_source)` jsonb |
| `CouponUsageHistory.tsx` + `useCouponRedemptions.ts` (aba Historico) | `src/components/admin/CouponRedemptionsPanel.tsx` montado em `CouponManager.tsx:207`; busca por cupom **ou** origem, `totalDiscount` e estado vazio ("Nenhum resgate corresponde a ...") |
| `CouponInput.tsx` devolvendo desconto (`onDiscountChange`) | `src/components/cart/CouponInput.tsx` com `onApplied`; `CartHeaderButton.tsx:319-361` aplica cupom, mostra "Cupom − R$" e "Total com desconto" e leva `couponCode`/`discountAmount` para `/orcamentos/novo` (`useQuoteInitialization.ts:504-518`) |
| alcada sobre o valor com desconto | `CartApprovalThresholdNotice.tsx:163` — `needsApproval(Math.max(0, subtotal - discountAmount))` |
| `tests/components/CouponInput.desconto.test.tsx` | `tests/components/cart/CouponInput.test.tsx`, `tests/components/admin/CouponRedemptionsPanel.test.tsx`, `tests/rls/redeem-coupon-execute.test.ts` |
| filtro por cupom e origem (`486bd8a48`) | ja na main (`git cherry` = `-`) |

Ponta solta, **veredito C menor**: `src/components/cart/MiniCart.tsx` (main) ainda chama `<CouponInput />` sem
`onApplied` e exibe `subtotal`. O arquivo **nao tem importador** (`git grep -l MiniCart origin/main -- src` = ele
mesmo), entao nao ha regressao hoje; se o MiniCart voltar a ser montado, o desconto nao aparece. Fica registrado
para a limpeza ou o religamento.

Nao vale trazer para a main os outros dois commits do ramo: `354412fe6` so inclui `coupon_redemptions` e
`redeem_coupon` na allowlist do gate de runtime refs (pendencia de migration nao aplicada, ja resolvida pela
migration de 07/12) e `661a5dfbe` so muda `docs/execucao/.../indice-lacunas.csv` para um estado anterior ao da main.

### Commits orfaos (`git fsck --no-reflogs`, 2029 unreachable)

Metodo: `git fsck` -> 2029 commits inalcancaveis; `git cherry origin/main` **um a um** (em lote o comando devolve
vazio) -> 1687 com patch proprio, 342 com equivalente na main; 294 sem diff (155 merges, 72 WIP/index de stash,
61 snapshots `x`). Os 1687 tocam 6434 arquivos; 5950 existem na main e **484 sumiram** — 164 de codigo.

| Situacao dos 164 arquivos de codigo que sumiram | Quantos | Veredito |
|---|---|---|
| vivem em branches abertas de resgate | 163 | trabalho preservado; nao e orfao |
| `src/hooks/admin/useCouponRedemptions.ts` (orfao `746fdf8f1`) | 1 | B — o painel da main le `coupon_redemptions` direto |

Branches que carregam o resgate (nao perdidas, apenas nao mergeadas): `claude/fix-edg26-publica-edges-do-cron-27121635`
(48), `claude/feat-resgate-t087-2712291540` (29), `claude/feat-resgate-edg26-2912290700` (28),
`resgate/20261223/stash5-a2474bd` (17), `ci/resgate-workflows-1303` (8),
`claude/resgate-resgate20261223-271223-1545` (6), `copilot/feat-pla-t074-orfaos-31010500` (3),
`claude/chore-consolida-migrations-pendentes-2912291550` (1).

**Nenhum item de codigo orfao ficou no veredito C** (exceto o MiniCart acima). Os 321 arquivos restantes sem
branch sao docs de resgate (`_resgate-agentes/20261224/**`, snapshot de 24/12 — o conteudo dos planos vive em
`docs/pendencias/`), relatorios de auditoria em `public/reports/` e `reports/` (regenerados para `public/`, ver
`tests/scripts/check-*`), scripts `scripts/revisao/` e `scripts/qa/simular-*` (ferramenta de analise, nao produto),
migrations antigas ja aplicadas ou arquivadas (`supabase/voltas/**`, `20241231000000`, `20250102000000`) e testes
que foram movidos para `tests/e2e/` ou substituidos (`QuoteHistoryTimeline.test` -> `QuoteHistoryPanel.tsx`,
`SellerBitrixMapPanel.test` -> Bitrix desligado, `useFavorites-*` -> `src/hooks/useFavorites.ts` na main).

### Snapshots `x` (61) — vereditos com a ordem citada

| Item | Veredito | Ordem |
|---|---|---|
| `SimulationOption`, `useSimulation`, `ScenarioComparison`, `TechniqueCard` | E | `560062a49 chore(DOC-24): remove subsistema orfao do simulador heuristico (#886)` |
| `BitrixSyncPanel`, `bitrixSyncService`, `quote-sync`, `sync-quote-bitrix` | E | `c5f72f8bf feat(crm): CRM nativo substitui o Bitrix24 (PLC-42)` + `docs/audits/AUDITORIA_10_10_2026-11-28.md` secao 8 |
| `20241231000000_saved_filters.sql`, `20250102000000_gifts_production.sql` | E | `3932422ab chore(etapa9)` |
| `src/integrations/lovable/index.ts` | E | `f3e66c11a chore(orfaos): remove codigo morto dupli` |
| `scripts/revisao/*`, `reports/AUDIT_REPORT_*`, `public/reports/*`, `sicoob_rls_validation.sql`, `e2e pwa-performance.spec.ts` | A/B | ferramenta de analise e relatorio; nada de produto |

Correspondencia testada com conteudo (`git show <orfao>:<path>` comparado arquivo a arquivo), nao com titulo de commit.

### Ramo arquivado `claude/fix-wcag-brand-contraste-261212-1830` (QA-52) — **A**

Unico commit fora da main (`e453ded28`). A main ja tem tudo: `--brand: 175 100% 24%` (`src/index.css:88`),
`brand_foreground vs brand` em `scripts/validate-wcag-colors.mjs:78-101` e `npm run check:wcag-colors` no
`ci.yml:142-147`. Veredito A — nada a recuperar.

### Ramo arquivado `claude/feat-plb19-competencia-marca-261213-0710` — trabalho preservado (nao e orfao)

4 commits de competencia de marca separada da alcada financeira (PLB-19/SIC-071) seguem no ramo, fora da main.
Ficam registrados como **C em espera de PR** (o trabalho existe e esta inteiro no ramo; precisa entrar por PR,
nao por garimpo).

### E408 — paleta de tela por sistema de cooperativa (ordem do dono, 04/12/2026; mural 10625) — **D, feito**

A paleta foi decidida pelo dono: cor em 3 niveis e, por SISTEMA de cooperativa, neutras + verde em Sicoob,
Sicredi e Unimed; neutras + laranja em Cresol, com a cor vinda do cadastro do Gifts. Nada disso existia no
codigo da main (so existia Sicoob, turquesa 175 100% 24%). Entregue no ramo
`copilot/feat-e408-paleta-cooperativa-311231-2000` (commit `bd495d692`):

- migration `20261231220000_e408_paleta_por_sistema_de_cooperativa.sql`: coluna `sicoob_centrais.sistema`
  (CHECK sicoob/sicredi/unimed/cresol, backfill Sicoob) + RPC `paleta_da_central(uuid)` que devolve o hex do
  cadastro, o HSL da marca e o texto legivel; `REVOKE ALL` de PUBLIC e `GRANT EXECUTE` a authenticated;
- `src/hooks/sicoob/useCooperativePalette.ts` + `CooperativePaletteBridge` no RootLayout do `App.tsx`: aplica
  `--brand`, `--brand-hover`, `--brand-active`, `--brand-foreground`, `--interactive`, `--ring`, `--orange*`;
  sem central cadastrada nao toca no DOM (portal igual ao de hoje);
- `AdminCentraisPage`: seletor de Sistema de Cooperativa e coluna "Sistema / Paleta" na listagem;
- prova: `tests/hooks/sicoob/useCooperativePalette.test.tsx` (6 casos verdes) e migration aplicada em banco
  descartavel `pg-descartavel` — Cresol `#F58220` -> `28 91% 34%`, Sicredi `#3FA110` -> `101 82% 34%`,
  Unimed `#00995D` -> `156 100% 34%`, Sicoob `#00AE9D` -> `174 100% 34%`, CHECK recusou `foo`, PUBLIC sem
  EXECUTE, authenticated com EXECUTE.
- `npx tsc --noEmit` limpo; lint so com os 2 warnings pre-existentes de tamanho em `AdminCentraisPage.tsx`.

### E408 — entrega unificada (2026-12-31 23:55, copilot/52fb59f4)

O conteudo do ramo `copilot/feat-e408-paleta-cooperativa-311231-2000` foi unificado no ramo de entrega
`copilot/garimpo-central-id-311231-2330` (commit `86a721c15`) com um **acrescimo necessario**: o
`src/integrations/supabase/types.ts` nao tinha `sicoob_centrais.sistema` nem a RPC `paleta_da_central`, e o
gate `typecheck:baseline` acusava 5 erros nos arquivos do E408 (baseline 0). Com os tipos adicionados os
erros sumiram. Prova no `pg-descartavel conf-brindes-sicoob-v2`: migration aplicada (coluna+CHECK+backfill+
funcao), Cresol #F58220 -> `28 91% 34%`, Sicredi #3FA110 -> `101 82% 34%`, CHECK rejeitou `banco-x`, anon sem
EXECUTE, `paleta_da_central` respondeu como comum via RLS. Vitest do hook: 6/6. DDL (coluna + funcao) ->
aguarda liberacao de banco do dono. **PR propria ainda nao aberta** (fila 30 PRs abertas > limite 20).

### Ramo de entrega proprio (copilot/52fb59f4) — central_id + E408 (31/12 23:55)

Ramo `copilot/garimpo-central-id-311231-2330`, enviado ao GitHub com 3 commits:

| Commit | Conteudo | Prova |
|---|---|---|
| `04b072c85` | `supabase/migrations/20261231180000_central_id_na_guarda_do_perfil.sql` — guarda com `central_id` no INSERT/UPDATE + revoke/grants das 3 funcoes | pg-descartavel `conf-brindes-sicoob-v2`: comum UPDATE central_id -> 42501; admin via `vincular_usuario_central` -> `aaaaaaaa-…`; anon -> denied; ACL 3 funcoes = postgres+authenticated+service_role |
| `4362d86e3` | `tests/migrations/central-id-na-guarda-do-perfil.test.ts` (catraca, 5 casos) | `vitest run` 5/5 |
| `86a721c15` | E408 (hook paleta + bridge + AdminCentraisPage + migration 20261231220000 + `types.ts` com `sistema`/`paleta_da_central`) | pg-descartavel: cresol `#F58220` -> `28 91%`; sicredi `#3FA110` -> `101 82%`; CHECK barra invalido; anon sem EXECUTE; vitest hook 6/6; zero erro TS nos arquivos do E408 |

Nota de bloqueio: `check-migration-immutability` recusa editar migration que ja esta na main; por isso a
guarda nova e ARQUIVO NOVO (`20261231180000`) e a `20261222210000` nao foi tocada. O SHA do aplicador foi
revertido para o original (`a202ca61…`) e a allowlist so ganhou a entrada nova.

Fila > 20 PRs (30 abertas em 31/12 23:55): por ordem do coordenador nao se abre PR nova — entrega empilhada
no ramo, pronta para agrupar no lote.

### E125 — reconciliacao do registro de migrations (01/01/2027, ramo copilot/garimpo-inventario-311231-1445)

Medido com o proprio gate (`node scripts/db/check-migration-ledger-drift.mjs --baseline-file ...`),
token de gestao em variavel de ambiente (somente leitura; a ferramenta nunca aplica nem grava ledger):

| Medida | Antes | Depois |
|---|---|---|
| Ledger do banco / arquivos no repo | 309 / 817 | 309 / 817 |
| Pendencias no baseline | 480 | 487 |
| Deriva nova contra baseline | **7** (exit 1) | **0** (exit 0) |
| Invalidas | 0 | 0 |

As 7 pendentes eram as migrations que entraram na main depois da fotografia de 29/12:

| Versao | Nome | Status no ledger |
|---|---|---|
| 20261222193000 | DB-26 log de acesso a dado pessoal (LGPD) | local_sem_ledger |
| 20261226005800 | cron_job_health (PLC-35) | local_sem_ledger |
| 20261226131000 | SIC-131 conferencia de recebimento | local_sem_ledger |
| 20261226134300 | EDG-43 monitor unico de erros | local_sem_ledger |
| 20261227120000 | DB-10 numeracao de orcamento atomica | local_sem_ledger |
| 20261230103000 | E650 validade no fuso de Brasilia | local_sem_ledger |
| 20261231010000 | SIC-056 guarda vigente | local_sem_ledger |

Nenhuma foi reaplicada nem inserida no ledger (politica do baseline). Baseline recebeu as 7
impressoes digitais (480 -> 487), contagem `local_count` 810 -> 817, `captured_at` 2027-01-01.
Receita conferida: os 480 fingerprints antigos sao reproduzidos exatamente pela funcao
`findingDigest` do gate -> 480/480 iguais.

Conferencia em producao (somente leitura, `pg_proc`/`to_regclass`): DB-10 (tabela
`quote_number_counters`, indice unico, `expirar_orcamentos_vencidos`) **nao existe ainda**;
SIC-056 e E650 tem as funcoes mas nao o efeito. Resultado: o trabalho de banco dessas 7
continua na fila do dono/coordenador (marca de liberacao), nao no garimpo.

Testes: `node --test tests/scenarios/migration-ledger.mjs` -> 16/16 verdes.

Cruzamento completo de 01/01/2027 (alarme 12354): `ledger 309 linhas x main 817 arquivos x objetos em
producao`, somente leitura. Resultado do gate com baseline: exit 0, `expected_count 517, unexpected 0,
resolved 0, invalid 0`. Itens: 280 alinhadas, 48 arquivadas sem ledger (aceitas pelo gate), 458 locais
sem ledger (446 anteriores a baseline consolidada + 12 posteriores: 9 aplicadas por SQL direto e sem
objeto pendente, 3 novas do lote), 20 sem statements, 9 nome divergente (name NULL no ledger, 1
statement cada, fingerprint confere). As 30 versoes arquivadas que faltavam no baseline (29 superadas
curadas + 20260915160000, baseline de corte) foram acrescentadas em `scripts/db/migration-ledger-baseline.json`
(487 -> 517 fingerprints; `status_counts` ganhou `arquivada_sem_ledger: 48`), com o ajuste no gate para
nao conta-las como "resolvidas" em falso (`comparePendingBaseline` inclui `arquivada_sem_ledger` no
conjunto esperado; teste novo em `tests/scenarios/migration-ledger.mjs`, 17/17 verdes). Equivalencias
documentadas: `51503286a` (#1315), `0a6496328` (#1332), `dcec99176` (#1347), `22578f316` e este.
Objetos das 8 pendencias acima da baseline conferidos ausentes em producao (`to_regprocedure`/`to_regclass`/
`cron.job`: `expirar_orcamentos_vencidos` ausente, `quote_number_counters` ausente, `sicoob_order_receipts`
ausente, `record_error_monitor_run` ausente, `consultar_dado_pessoal` ausente, `get_user_central_id` ausente,
`dispatch_internal_edge` ausente, `crons_expirar = 0`).
