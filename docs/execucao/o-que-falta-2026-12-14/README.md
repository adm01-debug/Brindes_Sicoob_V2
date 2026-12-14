# O que falta no sistema — 14/12/2026 (main `e1ee41e14`)

**723 itens abertos. 433 dependem de decisão, credencial, contratação ou aprovação do dono.** Lista completa, um item por linha, com evidência arquivo:linha: [`itens.csv`](itens.csv). Código órfão em `src/` (139 arquivos e 11 rotas sem link): [`orfaos/`](orfaos/README.md).

Fontes juntadas aqui, sem contar nada duas vezes:

1. **293 itens abertos da auditoria revalidada em 14/12** (`docs/execucao/auditoria-planejado-vs-implementado-2026-12-14/`, PR #1003, mergeada). Cada um ganhou nesta rodada uma área de negócio e a marcação "depende do dono".
2. **473 itens P2/P3 da auditoria de 05/12** (`docs/execucao/auditoria-pendencias-2026-12-05/itens.csv`) que nenhuma auditoria posterior tinha conferido. Todos foram **revalidados hoje** contra a `main` `e1ee41e14` e o snapshot de produção da branch `contexto` (14/12 01:52 UTC). Nos 67 dados como corrigidos ou obsoletos houve contraprova independente: 20 não se sustentaram e voltaram a aberto ou parcial. Resultado: **426 seguem abertos e 47 foram fechados** desde 05/12.
3. **4 itens novos desta auditoria**: produção fora do ar e deploy bloqueado na Vercel, proteção da `main` divergente da documentação, e os 2 achados da auditoria de órfãos.

| Fonte | Itens | Abertos | Fechados |
|---|---|---|---|
| 05/12 P2/P3 revalidado em 14/12 | 473 | 426 | 47 |
| 14/12 revalidado (PR #1003) | 369 | 293 | 76 |
| auditoria 14/12 (esta PR) | 2 | 2 | 0 |
| auditoria de órfãos 14/12 (esta PR) | 2 | 2 | 0 |

## Por situação

| Situação | Itens | Dependem de você |
|---|---|---|
| Existe, mas falta ligar ou terminar | 236 | 130 |
| Implementado com falha | 179 | 56 |
| Planejado e nunca iniciado | 92 | 76 |
| Regra de negócio indefinida (decisão sua) | 78 | 77 |
| Iniciado e abandonado | 65 | 26 |
| Parado por dependência externa | 55 | 54 |
| Bitrix24 (descomissionar) | 10 | 7 |
| Não verificável daqui | 6 | 5 |
| Corrigido no código, falta aplicar em produção | 2 | 2 |

## Por área

| Área | Itens | P0 | P1 | Dependem de você |
|---|---|---|---|---|
| Infra, CI, testes e deploy | 152 | 1 | 8 | 98 |
| Segurança, LGPD e acesso | 103 | 3 | 9 | 65 |
| Portal Sicoob (cooperativas, PA, verba, aprovação) | 88 | 2 | 12 | 73 |
| Vendas, orçamentos e pedidos | 60 | 1 | 5 | 32 |
| Telas e UX | 60 | 0 | 0 | 13 |
| Catálogo, produtos e preços | 57 | 0 | 0 | 27 |
| Documentação | 55 | 0 | 0 | 12 |
| Dados e banco | 40 | 0 | 0 | 34 |
| Notificações e comunicação | 38 | 0 | 4 | 33 |
| Personalização, mockup e arte | 23 | 0 | 3 | 16 |
| Integrações externas | 22 | 0 | 0 | 17 |
| IA e automações | 15 | 0 | 0 | 6 |
| Bitrix24 (descomissionar) | 10 | 0 | 0 | 7 |

### Área × situação

| Área \ Situação | Existe, mas falta ligar ou terminar | Implementado com falha | Planejado e nunca iniciado | Regra de negócio indefinida (decisão sua) | Iniciado e abandonado | Parado por dependência externa | Bitrix24 (descomissionar) | Não verificável daqui | Corrigido no código, falta aplicar em produção |
|---|---|---|---|---|---|---|---|---|---|
| Infra, CI, testes e deploy | 53 | 23 | 30 | 20 | 13 | 9 |  | 3 | 1 |
| Segurança, LGPD e acesso | 27 | 45 | 6 | 9 | 8 | 8 |  |  |  |
| Portal Sicoob (cooperativas, PA, verba, aprovação) | 42 | 15 | 14 | 9 | 4 | 2 |  | 1 | 1 |
| Vendas, orçamentos e pedidos | 25 | 12 | 8 | 4 | 10 | 1 |  |  |  |
| Telas e UX | 18 | 27 | 4 | 2 | 7 | 2 |  |  |  |
| Catálogo, produtos e preços | 18 | 6 | 13 | 8 | 7 | 5 |  |  |  |
| Documentação | 9 | 32 | 4 | 7 | 2 | 1 |  |  |  |
| Dados e banco | 14 | 5 | 7 | 7 | 5 |  |  | 2 |  |
| Notificações e comunicação | 14 | 4 | 2 | 2 | 3 | 13 |  |  |  |
| Personalização, mockup e arte | 6 | 3 | 2 | 5 | 4 | 3 |  |  |  |
| Integrações externas | 6 | 3 | 1 | 4 |  | 8 |  |  |  |
| IA e automações | 4 | 4 | 1 | 1 | 2 | 3 |  |  |  |
| Bitrix24 (descomissionar) |  |  |  |  |  |  | 10 |  |  |

## Por prioridade

| Prioridade | Itens | Dependem de você |
|---|---|---|
| P0 | 7 | 7 |
| P1 | 41 | 35 |
| P2 | 379 | 264 |
| P3 | 296 | 127 |

### Por estado medido hoje

| Estado medido | Itens |
|---|---|
| ABERTO | 471 |
| PARCIAL | 244 |
| NAO_VERIFICADO | 6 |
| CORRIGIDO_SO_NO_CODIGO | 2 |

### Por camada técnica

| Camada | Itens |
|---|---|
| front | 170 |
| misto | 152 |
| ci | 108 |
| banco | 106 |
| edge | 71 |
| doc | 61 |
| externo | 42 |
| infra | 13 |

## O que mais pesa no negócio

1. **Produção fora do ar e deploy travado (agora).**
   - O último deploy de produção que subiu na Vercel foi em 13/12 às 23:49 UTC (commit `88742ea`). A configuração do projeto `brindes-sicoob-v2` foi alterada em 14/12 às 00:05 UTC (`updatedAt` da API). Desde então, os 12 deploys criados saíram `BLOCKED`, de todos os agentes, inclusive o merge desta auditoria e o da #1003.
   - Às 03:11 UTC, o CI fez uma requisição real à raiz `https://brindes-sicoob-v2.vercel.app/` e recebeu **503** (`tests/scenarios/producao-publicada.mjs:36`, job 151358349442).
   - Esse teste está no check obrigatório "Segurança, contratos e build". Enquanto a raiz não voltar a 200, ele reprova toda PR de código e nada novo chega ao ar.
   - A causa está na configuração do projeto na Vercel, que é infra: depende de você. (`NOVO-1412-VERCEL`)
2. **Cliente não consegue aprovar proposta.**
   - O link público de aprovação responde "serviço indisponível": a chave de evidência nunca foi criada no Vault (`A-08`).
   - O vendedor nem consegue gerar o link: o gatilho que cria o token chama uma função fora do `search_path` (`NOVO-12`).
   - Sem isso não há venda assinada.
3. **Antivírus de arquivos não contratado.** Sem ele, NF-e, comprovante e arte do pedido Sicoob são recusados (`EDG-28`, `PLC-40`, `SIC-100`, `PLA-T075`, `SIC-072`, `PLA-T080`). O upload genérico passa sem análise quando falta a chave do VirusTotal (`EDG-34`). Contratar e configurar é com você.
4. **Verba do PA tem furos.**
   - Quem enxerga o pedido consegue "liberar" a verba reservada pela API, furando o teto (`F-01`).
   - A competência é calculada em UTC: pedido feito depois das 21h do último dia cai no mês seguinte (`EXT-AUD10-09`).
   - O vendedor envia orçamento de PA sem a Singular aprovar (`SIC-054`).
   - A alçada configurada na tela não vale no servidor (`SIC-026`).
   - Pedido dentro da alçada não consegue ser aprovado (`C-01`).
   - O delegado de aprovação não enxerga o pedido (`A-05`).
5. **Vazamento e acesso indevido.**
   - Qualquer usuário logado vê o faturamento de toda a plataforma (`C-02`).
   - O servidor busca URL arbitrária, abrindo caminho para SSRF (`EXT-AUD10-05`).
   - Qualquer logado grava em qualquer pasta de imagens de personalização (`EXT-AUD10-06`).
   - O bloqueio de força bruta existe só no navegador (`EXT-AUD10-07`).
   - O trace do Playwright grava senha e TOTP (`EXT-RECUP-02`).
   - O resultado da varredura de segurança fica público por 90 dias (`EXT-WF-41`).
   - As credenciais do incidente migrate-helper nunca foram rotacionadas (`DOC-42`).
6. **Nenhum aviso por e-mail, push ou Slack foi entregue de verdade.** Aprovadores e o código de segurança (OTP) não recebem e-mail (`EDG-21`, `PLA-T048`, `PLC-41`, `SIC-112`). Falta você configurar Resend, VAPID e o webhook do Slack.
7. **Código pronto que nunca foi aplicado em produção.**
   - A aba de arte do pedido Sicoob quebra porque a migration já mergeada não foi aplicada (`NOVO-4`).
   - A trava de fechamento de mês não acha pedido (`PLB-43`) e a conciliação está pendente (`PLA-T088`).
   - O vigia de erros não está publicado por causa do teto de funções do plano Supabase (`QA-62`).
   - Nada impede mergear migration fora da lista de aplicação (`NOVO-1`).
   - Cada um precisa do APLICAR, ou de decisão de plano, por você.
8. **Operação real não começou.** Não há piloto autorizado (`PLA-T098`, `PLA-T099`, `SIC-142`, `PLB-60`, `PLC-64`). Faltam o aceite da marca Sicoob (`PLB-57`), as políticas por cooperativa (`PLB-56`) e as regras de imposto, frete e faturamento (`PLB-58`, `PLB-09`, `PLB-10`). Sem essas decisões a primeira venda real arrisca prejuízo.
9. **Perda silenciosa de dado.** Editar um template de kit apaga os itens e a personalização dele (`C-03`). "Esqueci minha senha" não registra o pedido para quem ainda não entrou (`A-07`).
10. **Bitrix24.** Os 10 itens ligados a ele ficam marcados como "descomissionar", conforme sua decisão de 28/11. Não vale corrigir; a saída é remover.

## P0 abertos (7)

| id | área | estado | você? | PR aberta | o que é | o que falta |
|---|---|---|---|---|---|---|
| EDG-28 | Segurança, LGPD e acesso | ABERTO | sim |  | Envio de NF-e e comprovante bloqueado pelo antivírus ausente | Se o scanner não estiver configurado, NF-e, comprovante e arte do pedido Sicoob são recusados. Falta o dono contratar o scanner, configurar SICOOB_MALWARE_SCANNER_URL/TOKEN e testar com PDF e XML reais. |
| F-01 | Portal Sicoob (cooperativas, PA, verba, aprovação) | ABERTO | sim |  | Quem enxerga o pedido Sicoob consegue liberar ou mexer na verba dele por fora do fluxo | Quem cria o pedido ou o gerente do PA ainda consegue 'liberar' a verba reservada pela API e abrir saldo para novos pedidos, furando o teto de gasto; é preciso migration nova que revogue EXECUTE de authenticated em pa_budget_move_order (nenhuma tela usa) e aplicá-la pela allowlist. |
| PLA-T075 | Segurança, LGPD e acesso | PARCIAL | sim |  | Scanner antimalware real | Falta o provedor real e a homologação com EICAR. No código, falta conferir o sha256 que volta no parecer e documentar SICOOB_MALWARE_* em docs/secrets.md. |
| PLA-T098 | Portal Sicoob (cooperativas, PA, verba, aprovação) | ABERTO | sim |  | Preparar operação e autorizar piloto | A operação real não pode começar sem o pacote de prontidão (treinamento, custos, suporte) e a decisão registrada do dono autorizando o piloto. |
| PLB-58 | Vendas, orçamentos e pedidos | ABERTO | sim |  | Dados comerciais: SLA e origem de preço, estoque, tributo, frete | Sem decisão de quem vende e fatura, regra de imposto e frete, a proposta não é firme e a primeira venda real arrisca prejuízo; o dono precisa decidir e registrar. |
| PLC-40 | Segurança, LGPD e acesso | ABERTO | sim |  | Scanner antimalware de documentos não configurado | Os documentos fiscais e a arte do pedido Sicoob ficam bloqueados ou sem prova de varredura. Falta contratar o scanner, configurar os segredos e homologar com EICAR e timeout. |
| NOVO-1412-VERCEL | Infra, CI, testes e deploy | ABERTO | sim |  | Produção fora do ar (503) e todo deploy da Vercel sai BLOCKED desde 14/12 00:31 UTC | Destravar o projeto brindes-sicoob-v2 na Vercel (configuração alterada em 14/12 00:05 UTC). Enquanto a raiz responder 503, o check obrigatório 'Segurança, contratos e build' reprova toda PR que o executa e nada mergeado chega ao ar. |

## P1 abertos (41)

| id | área | estado | você? | PR aberta | o que é | o que falta |
|---|---|---|---|---|---|---|
| A-05 | Portal Sicoob (cooperativas, PA, verba, aprovação) | ABERTO | sim |  | Delegado de aprovação Sicoob não consegue ler o pedido que deveria aprovar: produção perdeu a regra que está no repositório | Quem recebe a delegação de aprovação não enxerga a fila nem o pedido, então a aprovação trava quando o titular sai; falta uma migration nova que inclua a delegação ativa na regra de leitura, com teste de RLS. |
| A-07 | Segurança, LGPD e acesso | ABERTO | sim |  | "Esqueci minha senha" não registra o pedido: o banco recusa quem ainda não fez login | Quem esqueceu a senha não consegue pedir recuperação, porque o banco recusa o pedido de quem ainda não entrou no sistema; falta uma migration que libere o INSERT para anon (só e-mail e status pendente) ou levar o pedido para uma edge com limite de tentativas. |
| A-08 | Vendas, orçamentos e pedidos | ABERTO | sim |  | Cliente não consegue aprovar proposta com assinatura: a chave de evidência nunca foi criada no banco | Nenhum cliente consegue aprovar ou recusar proposta pelo link público e todos veem 'serviço indisponível'; o dono precisa criar o segredo no Vault e a linha ativa em quote_approval_evidence_keys, e depois fazer uma aprovação real de teste. |
| C-01 | Portal Sicoob (cooperativas, PA, verba, aprovação) | ABERTO | sim |  | Pedido dentro da alçada não consegue ser aprovado | Pedido dentro da alçada não consegue ser aprovado: o botão sempre dá 'Transição de status inválida' e o pedido fica parado em Pendente. Correção só no front: liberar pending→confirmed no fluxo de aprovação, sem migration. |
| C-02 | Segurança, LGPD e acesso | ABERTO | não |  | Inteligência comercial mostra faturamento de toda a plataforma a qualquer usuário logado | Qualquer usuário logado, de qualquer cooperativa, vê o faturamento, os pedidos e a conversão de toda a plataforma. É preciso filtrar pelo escopo de quem chama ou restringir a supervisor/dev. |
| C-03 | Vendas, orçamentos e pedidos | ABERTO | não |  | Editar um template de kit apaga os itens e a personalização dele | Qualquer edição de nome, preço ou ativo de um kit sugerido apaga em silêncio os itens e a personalização dele; o update precisa omitir esses dois campos (ou reenviar os atuais). |
| DOC-06 | Segurança, LGPD e acesso | ABERTO | sim |  | Configuração do Supabase Auth sem prova | Não há prova de que o cadastro aberto está desligado, então qualquer pessoa poderia criar conta. Falta acesso à Management API para comprovar disable_signup, HIBP e confirmação de e-mail, e tirar signUp do AuthContext. |
| DOC-42 | Segurança, LGPD e acesso | ABERTO | sim |  | Pós-incidente migrate-helper: rotação de credenciais e revisão de logs | Credenciais que podem ter vazado no incidente seguem as mesmas; o dono rotacionar service_role e senha do banco, revisar os logs e registrar a evidência. |
| EDG-21 | Notificações e comunicação | ABERTO | sim |  | Entrega via Resend não confirmada (aprovações e OTP step-up) | Aprovadores Sicoob e o código de segurança (OTP) não recebem e-mail; o dono precisa configurar Resend, remetente verificado e PUBLIC_APP_URL e testar uma entrega com recibo. |
| EXT-AUD10-03 | Segurança, LGPD e acesso | PARCIAL | sim |  | [AUDITORIA_10_10 S1] MFA só na interface: nenhuma edge nem policy de user_roles/integration_credentials exige aal2; manage-users cria admin/troca senha sem 2º fator | Um admin que nunca cadastrou o 2º fator ainda cria admins e troca senhas só com a senha. Falta tornar o MFA obrigatório para papéis administrativos (bloquear a ação até o cadastro do fator). |
| EXT-AUD10-05 | Segurança, LGPD e acesso | ABERTO | não |  | [AUDITORIA_10_10 S7] SSRF em analyze-logo-colors: fetch de URL arbitrária do usuário sem allowlist nem bloqueio de IP privado | Um usuário logado pode fazer o servidor buscar endereços internos da nuvem. Falta aceitar só data URL ou hosts permitidos, bloquear IPs privados, pôr timeout e proibir redirect. |
| EXT-AUD10-06 | Segurança, LGPD e acesso | ABERTO | sim |  | [AUDITORIA_10_10 C3/S8] Storage: qualquer logado grava em personalization-images em qualquer caminho (inclusive verified/) e no bucket secundário sem limite de MIME | Qualquer usuário logado pode gravar arquivo de qualquer tipo em qualquer pasta das imagens de personalização, inclusive na pasta de 'verificados'. Falta policy por dono, bloquear verified/ e limitar o tipo de arquivo (DDL com o dono). |
| EXT-AUD10-07 | Segurança, LGPD e acesso | ABERTO | não |  | [AUDITORIA_10_10 dim.2] Lockout de login só no navegador e log-login-attempt forjável (IP 'client' e success vindos do corpo) | O bloqueio de força bruta some ao trocar de aba ou navegador, e o log de login pode ser forjado. Falta bloqueio no servidor, IP tirado da própria requisição e resultado do login decidido pelo servidor. |
| EXT-AUD10-09 | Portal Sicoob (cooperativas, PA, verba, aprovação) | ABERTO | sim |  | [AUDITORIA_10_10 B4] Competência da verba calculada em UTC: pedido após 21h do último dia cai no mês seguinte | Pedido feito depois das 21h do último dia do mês consome a verba do mês seguinte. Falta uma migration que calcule a competência no fuso de Brasília. |
| EXT-RECUP-02 | Infra, CI, testes e deploy | ABERTO | não |  | [RECUPERACAO/itens PR #112] Trace e vídeo do Playwright gravam senha e TOTP das contas técnicas no project setup | Uma repetição do login técnico pode gravar senha e código TOTP em vídeo ou trace baixável. Falta trace:'off' e video:'off' no project setup. |
| EXT-WF-41 | Infra, CI, testes e deploy | ABERTO | sim |  | [plano-workflows-github-100, etapas 41 e 87] Auditoria 'compliance-audit' roda a cada push na main com service role de produção e publica reports/ como artefato sem retenção, num repositório agora público | O resultado da varredura de segurança de produção (RLS/ACL) fica disponível para download por 90 dias num repositório público. Falta tirar o gatilho de push, pôr retenção de até 7 dias e não publicar esses relatórios. |
| NOVO-1 | Infra, CI, testes e deploy | ABERTO | sim |  | Nada impede mesclar migration nova fora da lista de aplicação: tela vai ao ar e o banco fica para trás (3 vezes em 5 dias) | Catraca no CI que reprove PR com arquivo novo em supabase/migrations/ sem entrada em TARGETS (igual à que já existe para edges) e um aviso quando a main tiver migration autorizada ainda fora do ledger. Mexe em workflow: chamar o dono. |
| NOVO-12 | Vendas, orçamentos e pedidos | ABERTO | sim |  | Vendedor não consegue gerar o link de aprovação do orçamento para o cliente: o gatilho que cria o token chama uma função de criptografia que o banco não encontra | Migration recriando public.generate_secure_token com extensions.gen_random_bytes (ou search_path 'public','extensions'), passando pelo fluxo de banco.md; depois gerar 1 link real em produção e abrir /proposta/<token>. Incluir o gatilho real na fixture de QA para o teste pegar a regressão. |
| NOVO-4 | Personalização, mockup e arte | ABERTO | sim |  | Aba de arte/piloto do pedido Sicoob quebra: a tela nova pede colunas e uma visão que o banco de produção não tem | Aplicar a migration 20261213170000_plb18_arte_por_item (já na allowlist) pelo APLICAR; até lá, a tela publicada lê colunas inexistentes e erra para qualquer pedido. |
| PLA-T005 | Infra, CI, testes e deploy | ABERTO | sim |  | Homologação segregada e personas de duas cooperativas | Não há ambiente seguro para testar com duas cooperativas; o dono aprovar o custo do projeto de homologação, com dados sintéticos e rotina de limpeza. |
| PLA-T048 | Notificações e comunicação | ABERTO | sim |  | Homologar provedores, templates e cron | Nenhum aviso por e-mail ou push está comprovado; falta o dono configurar Resend e VAPID e obter recibo real de um envio para destinatário autorizado. |
| PLA-T080 | Personalização, mockup e arte | ABERTO | sim |  | Homologar arte e documentos no canônico | Cooperativa não consegue subir arte para o pedido; depende do scanner (SIC-100) e depois de um ensaio completo com duas cooperativas. |
| PLA-T088 | Portal Sicoob (cooperativas, PA, verba, aprovação) | PARCIAL | sim |  | Fechamento de competência e conciliação financeira | Hoje dá para fechar o mês com pedido entregue sem nota ou sem pagamento, escondendo prejuízo. Falta aplicar a 20261212290000 e criar o estorno tardio guiado e a conciliação com o financeiro. |
| PLA-T099 | Portal Sicoob (cooperativas, PA, verba, aprovação) | ABERTO | sim |  | Piloto e operação real (30 dias) | Sem piloto autorizado não há 30 dias de operação real; autorizar o piloto, fazer a primeira compra até a conciliação e incluir a segunda cooperativa. |
| PLB-09 | Vendas, orçamentos e pedidos | PARCIAL | sim |  | Frete por destino (tabela fixa) | O frete continua uma estimativa por estado e fora do total do kit, então o valor aprovado pode estourar a verba. Falta cotação por CEP (ou manual registrada) por destino, somada ao total. |
| PLB-10 | Vendas, orçamentos e pedidos | PARCIAL | sim |  | Tributos incluídos ou pendentes na proposta | O vendedor preenche os tributos, mas o valor some ao salvar e a proposta sai como 'não informado'; é preciso fazer a função de gravação do orçamento salvar os dois campos (migration nova) e, à parte, o dono decidir a regra fiscal (PLB-58). |
| PLB-43 | Portal Sicoob (cooperativas, PA, verba, aprovação) | CORRIGIDO_SO_NO_CODIGO | sim |  | Conciliação de proposta, entrega e documento financeiro | Em produção, a trava de fechamento não acha nenhum pedido: a cooperativa consegue fechar o mês pagando o que não recebeu. Falta rodar apply-sicoob-migrations com APLICAR e confirmar que 20261212290000 entrou no ledger. |
| PLB-56 | Portal Sicoob (cooperativas, PA, verba, aprovação) | ABERTO | sim |  | Políticas institucionais por cooperativa | Sem o aceite formal, as regras de aprovação usadas no piloto não têm respaldo da cooperativa. Falta colher e arquivar o aceite de cada cooperativa piloto (ação do dono). |
| PLB-57 | Portal Sicoob (cooperativas, PA, verba, aprovação) | ABERTO | sim |  | Aceite da marca Sicoob | Usar a marca Sicoob sem aceite formal arrisca retrabalho ou veto no lançamento; obter a validação do responsável de marca. |
| PLB-60 | Portal Sicoob (cooperativas, PA, verba, aprovação) | ABERTO | sim |  | Homologação real: piloto, primeira compra e segunda cooperativa | Ninguém comprou de verdade pelo sistema; após autorizar o piloto, acompanhar uma compra até a conciliação e incluir a segunda cooperativa. |
| PLC-41 | Notificações e comunicação | ABERTO | sim |  | Entrega real de notificações (e-mail e Slack) e reconciliação | Avisos por e-mail e Slack nunca foram entregues de verdade; configurar os provedores e ensaiar entrega, falha, nova tentativa e reconciliação. |
| PLC-64 | Infra, CI, testes e deploy | PARCIAL | sim |  | Homologação integral, gate de release e piloto | Já existe a checagem de 'pode lançar?', que hoje reprova; falta o dono decidir o piloto e fazer as compras de teste com 2 cooperativas, os aceites e o acompanhamento de 30 dias. |
| QA-11 | Infra, CI, testes e deploy | PARCIAL | não |  | Gate E2E praticamente nunca verde | Os fluxos com login (orçamento, pedido, aprovação) não são testados nas PRs, e uma regressão nesses fluxos chega à produção. Falta o dono cadastrar as contas de teste no e2e-qa e incluir a metade autenticada no gate. |
| QA-62 | Infra, CI, testes e deploy | CORRIGIDO_SO_NO_CODIGO | sim |  | error-monitor não publicado nem agendado | O vigia de erros não existe em produção (limite de funções do plano Supabase), então o robô chama um endereço vazio a cada 10 minutos e um pico de erros só aparece quando o cliente reclama; é preciso liberar vaga de função (ou pagar o plano) e publicar, e ligar um canal externo (e-mail). |
| SIC-026 | Portal Sicoob (cooperativas, PA, verba, aprovação) | PARCIAL | sim |  | Alçadas configuráveis que o servidor ignora | A alçada por categoria e a alçada individual configuradas na tela continuam sem efeito, e dois gatilhos de alçada brigam no orçamento. Falta aplicar esses limites no servidor (ou tirá-los da tela) e autorizar e aplicar a 20261213160000. |
| SIC-054 | Portal Sicoob (cooperativas, PA, verba, aprovação) | ABERTO | sim |  | Aprovação da Singular imposta só pelo navegador | O vendedor pode enviar ao cliente um orçamento de PA sem a Singular aprovar, furando a governança. Falta o servidor exigir approved_singular antes de pending ou sent quando o orçamento for de PA. |
| SIC-072 | Personalização, mockup e arte | PARCIAL | sim |  | Upload de arte sem quarentena nem scanner | Se o scanner não estiver configurado, o envio de arte do pedido Sicoob falha em produção. Falta configurar o scanner (EDG-28) e testar o envio de uma arte real. |
| SIC-100 | Segurança, LGPD e acesso | ABERTO | sim |  | Scanner de malware não configurado | Todo envio de arquivo do portal Sicoob é recusado até contratar e configurar o antivírus e testar com arquivo limpo e com amostra sintética. |
| SIC-112 | Notificações e comunicação | ABERTO | sim |  | Provedores de notificação não configurados nem homologados | Nenhum aviso de aprovação sai por e-mail ou Slack; configurar Resend, remetente, PUBLIC_APP_URL e webhook do Slack e homologar a entrega. |
| SIC-142 | Portal Sicoob (cooperativas, PA, verba, aprovação) | ABERTO | sim |  | Piloto, primeira compra real e segunda cooperativa | Ainda não há venda real; o dono precisa formalizar a cooperativa piloto, os responsáveis e a janela de observação. |
| PLA-T019 | Infra, CI, testes e deploy | ABERTO | sim |  | Proteger revisão, merge e publicação | O repositório ainda aceita merge comum e rebase, não só squash, e a aprovação do último push segue desligada. |

P2 (379) e P3 (296) estão no `itens.csv`. Para ver só os seus, filtre `depende_do_dono=true`.

## Fechados desde 05/12 (revalidação de hoje, com contraprova confirmada)

| id | área | resultado | evidência |
|---|---|---|---|
| ADM-13 | Segurança, LGPD e acesso | Corrigido | src/lib/rbac/route-matrix.ts:57 agora tem /sso/callback e :90 marca /tendencias como ProtectedRoute; tests/lib/rbac/route-matrix-consistency.test.ts:32-56 reprova rota fantasma ou fora da matriz comparando com src/routes/config/*.ts e App.tsx (a matriz não é g |
| DB-06 | Catálogo, produtos e preços | Corrigido | supabase/functions/visual-search/index.ts:167-194 lê candidatos no catálogo e chama ranquearCandidatos; supabase/functions/visual-search/rerank.ts:42-56 chama search_products_semantic com _query/_products/_limit e, se a RPC falhar, devolve os candidatos (fallb |
| DOC-30 | Segurança, LGPD e acesso | Corrigido | supabase/functions/ownership-audit/index.ts:27-31 aceita o segredo interno OU JWT de dev (authorize requireRole 'dev', enforceServerSide); botão em src/pages/admin/OwnershipAuditAdminPage.tsx:434. Publicação da versão nova NÃO VERIFICADA / contraprova confirmo |
| DOC-50 | Documentação | Corrigido | .github/workflows/ci.yml:104 roda npm run check:routes-map (package.json:78 → scripts/generate-routes-map.mjs --check); docs/ROUTES.md já contém gestor/verbas e admin/centrais / contraprova confirmou: O CI roda o gerador e falha quando há divergência: .github/ |
| DOC-54 | Documentação | Corrigido | docs/order-workflow.md:14 aponta src/hooks/orders/useOrders.ts; :101-106 cita tests/constants/order-status-transitions.test.ts (existe) e registra que os testes antigos não existem / contraprova confirmou: docs/order-workflow.md:14 aponta src/hooks/orders/useO |
| EDG-25 | Notificações e comunicação | Corrigido | supabase/functions/quote-followup-reminders/index.ts:94 grava workspace_notifications (sino do app) e :112 enfileira push antes de :123-130 marcar is_sent. Publicação NÃO VERIFICADA / contraprova confirmou: supabase/functions/quote-followup-reminders/index.ts  |
| EDG-29 | Vendas, orçamentos e pedidos | Corrigido | supabase/functions/quote-approval/index.ts:81-85 passa _response_notes; snapshot functions/public/submit_signed_quote_response__c08fae53c543cd8f.sql:1 tem _response_notes; src/pages/QuoteApprovalPage.tsx:55 envia notes; src/components/quotes/QuoteApprovalLinkC |
| EXT-RECUP-05 | Vendas, orçamentos e pedidos | Corrigido | src/hooks/useCrmCompanies.ts:172-215 useCrmClientsPage pagina no servidor (limit/offset, count exact, busca no bridge); usado em src/pages/ClientsPage.tsx:19. DIRECTORY_CAP=200 (:37) segue só no seletor de diretório, com busca no servidor (:46-47) / contraprov |
| FE-014 | Segurança, LGPD e acesso | Corrigido | src/lib/rbac/route-matrix.ts:57 (/sso/callback) e :90 (/tendencias ProtectedRoute, decidido, igual a src/routes/config/products.ts:62); tests/lib/rbac/route-matrix-consistency.test.ts trava divergência; ROUTES.md checado em .github/workflows/ci.yml:104 / contr |
| FE-120 | Catálogo, produtos e preços | Corrigido | src/pages/PriceSimulatorPage.tsx:49-50 monta <QuantityPriceCalculator /> sem props fixas; src/components/pricing/QuantityPriceCalculator.tsx:28-46 seleciona produto real do catálogo (preço) e técnicas via TechniqueMultiSelector / contraprova confirmou: src/pag |
| ADM-08 | Segurança, LGPD e acesso | Corrigido | src/pages/admin/AuditEvidenceDashboard.tsx:186-190 lê a tabela audit_evidence (snapshot tables/public/audit_evidence.md), sem item 'Blockchain'; AuditEnterprisePage deixou de ser órfã: src/routes/config/admin.ts:133-136 (/admin/auditoria/enterprise) e usa RPCs |
| DB-33 | Infra, CI, testes e deploy | Corrigido | src/lib/qa-seed.ts:20-22 e :57 chama a edge sicoob-seed-qa; snapshot functions/public/seed_qa_scenario__2b814343244f0fc9.sql:8-11 agora lança exceção apontando para a edge (o stub de sucesso falso saiu) / contraprova confirmou: src/lib/qa-seed.ts:57-59 chama a |
| DOC-22 | Documentação | Corrigido | docs/API.md:169-173 marca useGamification() como REMOVIDO e diz que nunca existiu; docs/FUNCIONALIDADES_E_FERRAMENTAS.md:492-496 diz 'nao implementado' e lista os arquivos inexistentes como removidos (PR #736, 06/12) / contraprova confirmou: Confirmado. docs/A |
| EDG-48 | Integrações externas | Corrigido | supabase/functions/_shared/connection-test-runner.ts:215-260 pingMcp faz initialize/tools/list JSON-RPC real no mcp-server; :451-466 o caso 'mcp' usa o resultado real do ping (a contagem de chaves virou só complemento da mensagem) / contraprova confirmou: Conf |
| FE-172 | Telas e UX | Corrigido | src/pages/ClientsPage.tsx:451 data-tour='clients' (passo com route /clientes em src/constants/onboarding.ts:44-50); src/components/notifications/NotificationDrawer.tsx:338 data-tour='notifications'; texto final em onboarding.ts aponta 'Reiniciar Tour' no menu  |
| QA-30 | Telas e UX | Corrigido | public/manifest.json:12-31 ícones /icon-192.png, /icon-512.png e maskable 192/512; :43 screenshot /screenshot-desktop.png no próprio domínio; index.html:28 apple-touch-icon; arquivos presentes em public/ / contraprova confirmou: Confirmado. public/manifest.jso |
| QA-48 | Infra, CI, testes e deploy | Corrigido | package.json sem test:e2e:smoke:2h; :111 test:fuzzing roda tests/unit/fuzzing.test.ts que importa o schema real (fuzzing.test.ts:2 productFormSchema); :52 test:strict-ref ligado a tests/setup-ref-warning-capture.ts:14; scripts/simulate-webhooks.mjs:11-14 sai c |
| ADM-36 | Vendas, orçamentos e pedidos | Corrigido | src/pages/BusinessIntelligencePage.tsx:45 importa e :129 monta <ExportDossierButton clientId={clientId} /> / contraprova confirmou: Confirmado. src/pages/BusinessIntelligencePage.tsx:45 importa e :129 monta <ExportDossierButton clientId={clientId} /> dentro de |
| ADM-49 | Personalização, mockup e arte | Corrigido | src/hooks/useMockupTemplates.ts:72 grava/lê mockup_templates; src/components/mockup/MockupTemplatesMenu.tsx:151-173 usa o hook, TemplateSelector e SaveTemplateDialog; montado em src/components/mockup/MultiAreaManager.tsx:121 → MockupConfigPanel.tsx:20 → src/pa |
| FE-121 | Personalização, mockup e arte | Corrigido | src/components/simulator/wizard/StepSpecs.tsx:33,215 monta UpsellSuggestions (usa UpsellPlusPlus, UpsellSuggestions.tsx:10,104); src/components/simulator/wizard/StepComparison.tsx:20,109 monta ScenarioComparePanel (cenários A x B, hook src/hooks/simulator/useS |
| PLC-06 | Infra, CI, testes e deploy | Corrigido | .github/workflows/edge-published-drift.yml:10 (cron diário 05:00 UTC), :53 baixa o fonte publicado com SUPABASE_ACCESS_TOKEN via scripts/check-edge-published-source.mjs e :57 aplica a catraca scripts/ci/edge-published-drift-gate.mjs (falha na divergência); wor |
| QA-07 | Infra, CI, testes e deploy | Corrigido | vitest.config.ts:30 setupFiles inclui './tests/setup-ref-warning-capture.ts'; .github/workflows/ci.yml:250 job strict-ref e :267-268 'Strict ref-warning gate' roda npm run test:strict-ref (package.json:52) / contraprova confirmou: Confirmado. vitest.config.ts: |
| SIC-046 | Portal Sicoob (cooperativas, PA, verba, aprovação) | Corrigido | src/components/orders/ConsolidationHistoryColumn.tsx:63-80 botão chama dispatchQuoteConsolidation e mostra pedidos gerados ('Desdobrada em pedidos', :26); supabase/migrations/20261207450000_sic046_desdobrar_consolidacao_redesenhada.sql:28 cria dispatch_sicoob_ |
| EDG-49 | Infra, CI, testes e deploy | Corrigido | src/components/system/MigrationHealthCard.tsx:34 invoca 'migration-health-check'; montado em src/pages/SystemStatusPage.tsx:7,517; manifesto supabase/functions/_shared/edge-authz-manifest.ts:75 (categoria dev) / contraprova confirmou: Confirmado no código. src |
| EXT-RELEXA-02 | Dados e banco | Obsoleto | premissa falsa: a função não está morta. Snapshot docs/contexto/supabase/functions.md:233 mostra guard_quote_personalization_content_write ligada ao trigger public.quote_item_personalizations.aaa_guard_quote_personalization_content_write (tabela existe em tabl |
| FE-093 | Vendas, orçamentos e pedidos | Corrigido | RevisionRequest em src/components/orders/OrderSellerActions.tsx:7,59 (montado em src/pages/OrderDetailPage.tsx:85); PilotApprovalPanel e OrderTrackingTimeline em src/pages/OrderDetailPage.tsx:29-30,110,114; OrderEmptyState e OrderSkeletonCard em src/pages/sico |
| FE-112 | Catálogo, produtos e preços | Corrigido | src/pages/KitLibraryPage.tsx:37,742 monta KitComparisonDialog; src/lib/kit-builder/mock-data.ts não existe mais (ls-tree origin/main src/lib/kit-builder/) / contraprova confirmou: Confirmado. src/pages/KitLibraryPage.tsx:37 importa KitComparisonDialog e a linh |
| FE-180 | Infra, CI, testes e deploy | Corrigido | decisão registrada: fonte única remota em src/lib/system-features.ts (system_settings, :74 migrou isUserInCanary), arquivo legado mantido de propósito como inventário em src/lib/feature-flags.ts:1-16; __ENABLE_DEMO_PAGES__ documentado em vite.config.ts:60-66,  |
| PLC-53 | Catálogo, produtos e preços | Corrigido | src/components/compare/ExportComparisonButton.tsx:11 importa exportWhitelabelComparisonPDF; botão montado em src/pages/ComparePage.tsx:41,144 / contraprova confirmou: Confirmado. src/components/compare/ExportComparisonButton.tsx:11 importa exportWhitelabelComp |
| QA-08 | Personalização, mockup e arte | Corrigido | tests/lib/personalization/adapters/price-response.adapter.test.ts:160-172 teste 'garante markup default quando ausente no payload' ativo (sem it.skip/TODO no arquivo); adapter usa withDefault(0, ...) em src/lib/personalization/adapters/price-response.adapter.t |
| DB-37 | Dados e banco | Corrigido | supabase/migrations/20261209260000_expurgo_cache_insights_ia.sql:24-29 agenda DELETE de ai_insights_cache vencido; aplicada (snapshot migrations.md:256) e ativa em produção (snapshot cron.md:43, job 79 expurgo-cache-insights-ia) / contraprova confirmou: Não co |
| EDG-09 | Integrações externas | Corrigido | supabase/functions/expert-chat/index.ts:613 e supabase/functions/external-db-bridge/index.ts:471 respondem ?op=creds_health (commit e3725c71f, #783, 08/12); publicação em produção não comprovável daqui: snapshot edge-functions.md sem Management API / contrapro |
| PLB-22 | Telas e UX | Corrigido | src/components/kit-builder/SelectedItemsBadges.tsx:50 e :60 botões 'Mover ... para cima/para baixo'; :177 'arraste ou use as setas para reordenar' / contraprova confirmou: Não consegui refutar, e o fluxo está ligado de ponta a ponta. Em src/components/kit-buil |
| ADM-07 | Segurança, LGPD e acesso | Corrigido | src/components/layout/SidebarReorganized.tsx:429 item 'Trilha de auditoria' -> /admin/auditoria; rota em src/routes/config/admin.ts:114 / contraprova confirmou: Não consegui refutar. src/components/layout/SidebarReorganized.tsx:429 tem o item 'Trilha de audito |
| ADM-09 | Segurança, LGPD e acesso | Corrigido | src/components/admin/security/keys/audit/useFullScopeGrants.ts:57 lê v_full_scope_grants; FullScopeGrantsPanel montado em src/pages/admin/AdminSegurancaChavesPage.tsx:67 (rota src/routes/config/dev.ts:73) / contraprova confirmou: Não consegui refutar. src/comp |
| ADM-21 | Segurança, LGPD e acesso | Corrigido | src/App.tsx:126 /seguranca -> MinhaSegurancaPage, que importa SecuritySettings (src/pages/MinhaSegurancaPage.tsx:6); src/components/layout/Header.tsx:131 item 'Segurança'; MFA e sessões também em src/pages/MeuPerfilPage.tsx:396,489 / contraprova confirmou: Não |
| EDG-42 | Segurança, LGPD e acesso | Corrigido | supabase/functions/ownership-audit/index.ts:29-32 aceita segredo interno OU JWT dev via authorize (DOC-30); a página é DevRoute (src/routes/config/dev.ts:100) e invoca em src/pages/admin/OwnershipAuditAdminPage.tsx:434 / contraprova confirmou: Correto no códig |
| FE-170 | Telas e UX | Corrigido | index.html:27 link rel=manifest, :28 apple-touch-icon /icon-192.png; public/icon-192.png, icon-512.png, icon-maskable-*.png, screenshot-desktop.png; public/manifest.json:12-43 ícones e screenshot locais / contraprova confirmou: Não consegui refutar. index.html |
| PLA-D10 | Segurança, LGPD e acesso | Corrigido | v_full_scope_grants exibida por src/components/admin/security/keys/audit/FullScopeGrantsPanel.tsx em src/pages/admin/AdminSegurancaChavesPage.tsx:67; sicoob_budget_audit em BudgetAuditCard via /gestor/auditoria / contraprova confirmou: Não consegui refutar. O  |
| PLC-49 | Telas e UX | Corrigido | src/components/layout/SidebarReorganized.tsx:426-431 grupo 'Auditoria de dados' com 'Trilha de auditoria' -> /admin/auditoria (sem devOnly); src/lib/rbac/route-matrix.ts:152 / contraprova confirmou: Falta era uma entrada de menu para /admin/auditoria. Hoje src |
| PLC-50 | Telas e UX | Corrigido | src/components/admin/connections/PerformanceReportPanel.tsx:76 chama rpc generate_sicoob_performance_report, montado em src/pages/admin/AdminPerformancePage.tsx:274 (rota src/routes/config/dev.ts:16); src/hooks/useQuoteAccessLog.ts:56 lê quote_audit_logs via s |
| PLC-51 | Segurança, LGPD e acesso | Corrigido | src/components/admin/security/keys/audit/useFullScopeGrants.ts:57 .from('v_full_scope_grants'); FullScopeGrantsPanel montado em src/pages/admin/AdminSegurancaChavesPage.tsx:67 (fica na página de chaves, não no AuditEvidenceDashboard, mas o painel existe) / con |
| ADM-28 | Notificações e comunicação | Corrigido | src/components/settings/NotificationPreferences.tsx:101-102 canSeeOmnichannel = isAdmin // roles.includes('dev'); aba e conteúdo condicionados em :124 e :131 / contraprova confirmou: src/components/settings/NotificationPreferences.tsx:101-102 define canSeeOmni |
| DB-27 | Segurança, LGPD e acesso | Corrigido | Convites: src/pages/sicoob/SicoobInvitationsPage.tsx:7,685 InvitationEventsTimeline (src/services/sicoob/invitationEventsService.ts lê sicoob_invitation_events); Consolidação: src/pages/sicoob/GestorConsolidatedOrdersPage.tsx:23,644 DeliveryReceiptHistoryDialo |
| FE-016 | Telas e UX | Corrigido | src/routes/config/dev.ts:61 component lazyWithRetry(() => import('@/pages/QAPage')) / contraprova confirmou: src/pages/QAPage.tsx existe em origin/main (ls-tree) e está roteado em src/routes/config/dev.ts:59-61 (path '/admin/qa/laboratorio', lazyWithRetry(() = |
| EXT-MIG-1 | Dados e banco | Corrigido | snapshot migrations.md:207 (20261202143000 aplicada) e :192 (20261130130000_adm39 aplicada); functions.md:107 cleanup_workspace_notification_alerts; cron.md:33 job 62 workspace-notification-alert-retention; cron-runs.md:240-242 succeeded 11-13/12; stats.md:187 |
| FE-051 | Vendas, orçamentos e pedidos | Corrigido | MiniCart.tsx não existe mais em src/components/cart; CouponInput integrado em src/components/cart/CartHeaderButton.tsx:20,319; botão cart-checkout-cta (:348-353) leva ao orçamento /orcamentos/novo; montado em src/components/layout/Header.tsx:45 / contraprova c |

## Correções que a contraprova derrubou (20)

Um agente deu o item como corrigido ou obsoleto. Um segundo agente, independente, tentou refutar e conseguiu. O item segue aberto ou parcial no CSV.

| id | status final | por que a correção não se sustentou |
|---|---|---|
| ADM-18 | PARCIAL | Os três entregáveis existem. A migration supabase/migrations/20261207120000_cupom_resgate_atomico.sql está aplicada. A RPC do snapshot redeem_coupon__f89e850612eb9a1e.sql trava a linha com FOR UPDATE e faz usage_count+1. A tabela coupon_redemptions.md tem RLS ligada e 2 policies de SELECT. A aba de  |
| DB-32 | PARCIAL | O nome do job foi corrigido. O snapshot check_hardening_status__12ae32cb1ec02d01.sql:41-43 procura 'cleanup-security-logs', que é o job 9 em cron.md:14, e a migration 20261207370000_db32 aparece aplicada em migrations.md:234. Já a medição de MFA continua fraca. As linhas :46-52 usam EXISTS de UM fat |
| FE-131 | PARCIAL | O link foi trocado: src/components/products/ProductCategoryBadges.tsx:76 navega para /mockup-generator?product_id=<id>. A pré-seleção, porém, só funciona se o produto já estiver no cache do ProductsContext. src/hooks/useMockupGenerator.ts:350-358 chama getProductById uma única vez. ProductsContext.t |
| PLA-X02 | PARCIAL | A constante EVIDENCES saiu do código: AuditEvidenceDashboard.tsx:186-192 lê .from('audit_evidence'), e a tabela existe no snapshot (tables/public/audit_evidence.md, policies.md:75-76). Mas os 'dados reais' são os mesmos 4 itens fixos da tela antiga, agora como seed (supabase/migrations/2026120725000 |
| DOC-03 | PARCIAL | O botão existe: ClientDetailHeader.tsx:9,59 monta <ExpertChatButton clientId={client.id} clientName={name} /> e o clientId chega ao edge (useExpertChat.ts:128,176). Mas a rota /clientes/:id está aberta a qualquer autenticado (App.tsx:168, fora de guarda de papel). Já supabase/functions/expert-chat/i |
| DOC-18 | PARCIAL | TemplateSelector está ligado (MockupTemplatesMenu.tsx:12,165 → MultiAreaManager.tsx:121 → MockupConfigPanel.tsx:199). ArtFileUpload está montado em MockupConfigPanel.tsx:22,107-118 (ArtFilesSection), mas recebe só userId. Os anexos ficam em useState local (:109). ArtFileUpload.tsx:108 grava art_file |
| FE-050 | PARCIAL | O card está montado: QuoteBuilderProductSearch.tsx:12,161-169, e o RPC get_bundle_suggestions existe (snapshot functions.md:185). Mas o botão Adicionar não faz nada. O card só aparece quando a busca devolve exatamente 1 produto (getBundleAnchor, :111-113). O onAdd (:164-166) procura o complemento em |
| FE-070 | PARCIAL | Os componentes estão montados: ComparePage.tsx:41,47-49,136-144 (WeightsPopover, FocusModeToggle, ShortcutsCheatsheet, ExportComparisonButton) e CompareTableView.tsx:21-24,164,186,193 (ImageZoomCell, HistoricalPriceOverlay, SortableColumnsProvider). exportWhitelabelComparisonPDF é usado em ExportCom |
| FE-082 | ABERTO | O badge está no código (QuoteBuilderSummaryColumn.tsx:23 e :241), mas só aparece se mostraInsight for verdadeiro, e mostraInsight exige props.marginPercent > 0 (:223-229). O único caller, src/pages/QuoteBuilderPage.tsx:142, não passa marginPercent nem profit. Então margem é sempre null e o badge nun |
| DB-20 | PARCIAL | Tela e EXPLAIN real existem: o snapshot generate_sicoob_performance_report__e8ccde7919ce5230.sql:51 roda EXPLAIN e a linha 57 faz o INSERT. O PerformanceReportPanel é montado em AdminPerformancePage.tsx:274, com rota em src/routes/config/dev.ts:16. Mas a medição 'por papel' é fictícia. A função é SE |
| EXT-RECUP-11 | PARCIAL | 3 dos 4 testes existem na main: tests/security/privileged-client-data-guards.test.ts, tests/components/operational-data-truth.test.tsx e tests/scripts/scheduled-edge-deploy-parity.test.ts. O auth-role-contract não foi descartado de forma definitiva. docs/RECUPERACAO/auditoria-descartes-2026-12-08.md |
| FE-122 | PARCIAL | A página deixou de ser órfã: rota em src/routes/config/tools.ts:48-51 e menu em src/components/layout/SidebarReorganized.tsx:255. Mas a ação pedida era 'remover o arquivo', e o que foi feito é o oposto: a calculadora didática foi publicada no menu de vendas, sem registro de decisão do dono. src/page |
| FE-194 | PARCIAL | A tela existe: src/pages/admin/AdminCadastrosPage.tsx:20-21,117 monta RamosSegmentosManager, que usa useCreate/Update/Delete/Toggle em mutations.ts:8,23-26, com rota /admin/cadastros em src/routes/config/admin.ts:26-27. Mas toda escrita falha. src/services/ramoAtividadeService.ts:12-17 envia as oper |
| FE-173 | PARCIAL | Refutado em parte. O filtro por papel a partir do SICOOB_ROUTE_ACCESS existe: src/lib/navigation/mobile-nav-roles.ts:13-25 usa rolesForSicoobPath (src/lib/access/role-policy.ts:32-58 e :68-71). SmartMobileNav.tsx:46-66 aplica o filtro e o componente está montado em src/components/layout/MainLayout.t |
| ADM-45 | PARCIAL | O bloco existe: src/pages/CommercialIntelligencePage.tsx:9,173 monta RevenueTrendChart, que consome useRevenueTrend (RevenueTrendChart.tsx:22). Mas ele mostra dado errado. Em src/hooks/useCommercialIntelligence.ts:410, point.quotes += 1 é uma CONTAGEM de cotações, e RevenueTrendChart.tsx:64 a exibe  |
| EDG-27 | PARCIAL | O código de envio existe: supabase/functions/detect-new-device/index.ts:145-166 renderTemplate('security_new_device'), o case existe em templates.ts:174, depois deliverTransactionalEmail e update email_sent:true. Mas o alerta nunca dispara. O único chamador da edge é checkDevice, em src/hooks/useDev |
| FE-141 | PARCIAL | Mesmo componente de ADM-45. O card existe (CommercialIntelligencePage.tsx:173 -> RevenueTrendChart -> useRevenueTrend), mas os valores estão errados. 'Cotado' soma a contagem de cotações (useCommercialIntelligence.ts:410) e a formata como R$ (RevenueTrendChart.tsx:64,72). O tooltip rotula o faturado |
| FE-143 | PARCIAL | O card existe: src/pages/sicoob/vendedor/SellerDashboardPage.tsx:16,215 MonthlyGoalCard, na rota /vendedor/dashboard (sicoob-rbac.ts:34, menu em SidebarReorganized.tsx:147). Mas o 'Realizado' nunca é alimentado. sales_goals.current_value tem default 0 e não há trigger que o atualize: o único trigger |
| DB-38 | PARCIAL | O job existe e roda: snapshot cron.md:42 (id 72, sicoob-webhook-health a cada 15 min), e cron-runs.md:313-319 mostra 'succeeded' em 13/12. Mas o alerta provavelmente não chega a ninguém. check_webhook_delivery_health (functions/public/check_webhook_delivery_health__12ae32cb1ec02d01.sql:37-54, igual  |
| PLA-D06 | PARCIAL | O módulo deixou de ser código morto e foi religado com o cliente do CRM, mas a refutação procede em parte: para vendedor e agente, o cabeçalho white-label falha sem aviso. Ligação real: src/lib/pdf/whitelabel-comparison.ts:5 e :18-19, com selectCrmById('companies', ...). Ele é importado em src/compo |

## Como foi feito

- **Código:** lido como está na `main` de hoje (`git show origin/main:<arquivo>`, `git grep … origin/main`), sem checkout e sem alterar nada.
- **Banco:** snapshot de produção da branch `contexto` gerado em 14/12 às 01:52 UTC (`docs/contexto/supabase/`: policies, tables, functions, cron, migrations). Não houve SQL ao vivo.
- **Revalidação:** 10 agentes, cada um com cerca de 48 itens de 05/12. Para cada item, o "o que falta" original foi conferido contra o código e o snapshot e reclassificado como ABERTO, PARCIAL, CORRIGIDO, OBSOLETO ou NAO_VERIFICADO, com evidência arquivo:linha.
- **Contraprova:** todo item dado como CORRIGIDO ou OBSOLETO foi entregue a outro agente com a instrução de refutar. Na dúvida, o item não fecha.
- **Áreas:** os 293 abertos de 14/12 receberam área de negócio e a marcação "depende do dono", sem reavaliar o estado.
- **PR aberta:** cada item teve as evidências cruzadas com os 165 arquivos das 26 PRs abertas às 03:20 UTC (coluna `pr_aberta`). O cruzamento dos itens de 14/12 vem da auditoria de origem.
- **Vercel:** API da Vercel (projeto `prj_lfycqIw7X4LjHmxjAyaIxixl10iG`, deploys de produção e `updatedAt` do projeto). O 503 vem do log do job do CI.

Colunas do `itens.csv`: `id`, `fonte`, `prioridade`, `status` (estado medido hoje), `situacao`, `area`, `camada`, `depende_do_dono`, `pr_aberta`, `categoria_original`, `titulo`, `o_que_falta`, `evidencia` (da revalidação de hoje, mais o veredito da contraprova quando houve).

## NÃO VERIFICADO

- **SQL ao vivo:** o MCP do Supabase recusou ("You do not have permission") e a Management API respondeu "Invalid access token". Tudo que é banco vem do snapshot, que estava 12h28 atrasado no índice da branch `contexto` (seção do banco "parcial").
- **Publicação de edge functions:** o snapshot `edge-functions.md` veio vazio. Itens corrigidos em edge estão corrigidos **no código**, sem prova de que a versão nova está publicada.
- **Causa exata do `BLOCKED` na Vercel:** a API não devolve evento nem motivo nos deploys bloqueados. Só se vê que a configuração do projeto mudou às 00:05 UTC.
- **Teste direto da raiz de produção a partir desta sessão:** o proxy recusa o host. O 503 vem do runner do GitHub.
- **Itens com estado NAO_VERIFICADO:**

| id | área | motivo |
|---|---|---|
| PLB-32 | Portal Sicoob (cooperativas, PA, verba, aprovação) | A estrutura está em produção: snapshot pa_budgets.md:25,30-32 com verba_consumida, verba_planejada, verba_reservada e verba_comprometida, e as funções pa_budget_apply_state, pa_budget_replace_allocations e tg_pa_budget_entries_immutable tratam estorno. O snaps |
| QA-57 | Infra, CI, testes e deploy | docs/agentes/github-ci.md:36 afirma enforce_admins=true e :38 review=0 deliberado; .github/CODEOWNERS segue com dono único (@adm01-debug, deliberado). Leitura ao vivo de enforce_admins falhou (gh api .../protection e .../enforce_admins: HTTP 403 nesta sessão). |
| EXT-RECUP-13 | Infra, CI, testes e deploy | RELATORIO_CI.md:956 (2 de 20 ausentes, medição antiga); .github/workflows/edge-published-drift.yml:1-10 (cron diário); snapshot edge-functions.md:3 'Management API desabilitada' |
| PLC-28 | Dados e banco | AGENTS.md seção Banco (DDL só via apply-sicoob-migrations.yml, proibido db push); scripts/db/supabase-sql-client.mjs readOnly default; tokens externos fora do alcance do repo e do snapshot |
| EXT-PEND-02 | Dados e banco | PENDENCIAS.md (registro rls-e2e-* de 31/10); snapshot de produção não traz contagem por prefixo; sem SQL ao vivo nesta auditoria |
| QA-60 | Infra, CI, testes e deploy | gh api .../environments → 403 nesta sessão; docs/agentes/github-ci.md:44 (medição de 08/11: 7 environments, órfão 'Production – sicoob-csp-…', construction sem revisor); .github/workflows/edge-published-drift.yml:75 usa secrets.VITE_SUPABASE_ANON_KEY |
