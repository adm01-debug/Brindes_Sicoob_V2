# E434 — navegação por papel com backend de verdade

Login real (GoTrue), API (PostgREST), funções (edge-runtime) sobre uma cópia descartável da estrutura do banco.
Cada um dos 9 papéis do banco abre todos os menus e links internos que vê. Só roda em banco local.

    bash ~/projetos/_docs/ECOSSISTEMA-COORDENACAO/PROTECOES/copia-de-ensaio/banco-de-ensaio.sh Brindes_Sicoob_V2 api-e434 4
    bash scripts/qa/e434-backend-real/subir.sh api-e434 <URL_ADMIN> ~/projetos/_tmp/e434
    . ~/projetos/_tmp/e434/ambiente.sh; cd scripts/qa/e434-backend-real && npx playwright test -c playwright.config.ts

Confirme que o detector funciona: `E434_INJETAR=1 npx playwright test -c playwright.config.ts -g vendedor` tem de falhar.
Ao fim: `docker rm -f api-e434-auth api-e434-rest api-e434-edge; pg-descartavel apagar api-e434`.

Integrações externas (catálogo, CRM) não têm credencial aqui: respondem 500/503 e não contam como 403/404.
