# Auditoria planejado × implementado — revalidada em 14/12/2026 (main 88742ea9)

Continuação da auditoria de 05/12 (PR que reúne os planos, auditorias, relatórios e manifestos do repositório contra código e banco). Todos os achados foram **revalidados contra o estado de hoje** — 298 commits e 117 migrations entraram na `main` entre 05/12 e 13/12 — antes de entrar aqui.

Banco: snapshot de produção da branch `contexto` gerado em 14/12/2026 (`docs/contexto/supabase/`; `grants.md` e `edge-functions.md` vieram vazios, então deploy de edge e privilégios por papel ficam NÃO VERIFICADO). Sem SQL ao vivo nesta sessão.

## Método

1. **Achados novos de 05/12** — 7 frentes (A–G) leram planos e auditorias de `docs/execucao`, `docs/audits`, `reports/`, `public/reports`, `docs/plano-*`, `.lovable/memory`, `docs/pesquisa`, ADRs, runbooks, e cruzaram estruturalmente banco (RLS, funções SECURITY DEFINER, triggers, views, cron, storage, realtime, ledger × allowlist) e código (rotas, edges × allowlist, RPCs × snapshot, componentes inalcançáveis). 161 achados; um verificador independente derrubou 5 e confirmou 156; contraprova adversarial em todo P0/P1.
2. **Revalidação 14/12** — os 156 achados e os 193 itens P0/P1 da auditoria de fichas de 05/12 (`docs/execucao/auditoria-pendencias-2026-12-05/`) conferidos de novo contra o código de hoje e o snapshot de hoje.
3. **Fontes novas** — auditorias e planos criados entre 05/12 e 14/12 (`migrations-nao-aplicadas-2026-12-13`, `encerramento-lacunas-p1-2026-12-12`, `candidato-release-2026-12-13`, `ledger-medido`, `db01-schema-baseline`, `auditoria-zero-perda`, auditorias de branches, `reclassificacao-2026-12-13`, `docs/RECUPERACAO/*`, fichas novas DB-44/DB-45, `regras-orcamento.md`).
4. **Lacunas** — ângulos que nenhuma frente tinha coberto: índices, enums, extensões, filas, Vault, RLS_MATRIX/SELLER_SCOPE_CHECKER × policies reais, cron falhando, planos de teste × testes existentes, READMEs de scripts, `inventario/estado`.
5. **PRs abertas** — cada item aberto cruzado com as 20 PRs abertas de outros agentes (coluna `pr_aberta`).

Itens P2/P3 da auditoria de fichas de 05/12 **não** foram revalidados aqui: continuam valendo como estavam em `docs/execucao/auditoria-pendencias-2026-12-05/itens.csv`.

## Resultado

369 itens revalidados: **293 seguem abertos**, 76 já foram corrigidos desde 05/12 (mantidos no CSV com a evidência da correção). 21 itens são novos (fontes novas e lacunas; ids `NOVO-*`).

| status em 14/12 | itens |
|---|---|
| ABERTO | 202 |
| PARCIAL | 87 |
| CORRIGIDO | 76 |
| CORRIGIDO_SO_NO_CODIGO | 2 |
| NAO_VERIFICADO | 2 |

### Abertos por prioridade

| prioridade | itens |
|---|---|
| P3 | 131 |
| P2 | 116 |
| P1 | 40 |
| P0 | 6 |

### Abertos por camada

| camada | itens |
|---|---|
| front | 61 |
| banco | 51 |
| misto | 48 |
| ci | 46 |
| edge | 29 |
| doc | 26 |
| externo | 25 |
| infra | 7 |

### Abertos por categoria

| categoria | itens |
|---|---|
| IMPLEMENTADO_ERRADO | 118 |
| PARCIAL_EM_ANDAMENTO | 61 |
| PARALISADO_EXTERNO | 31 |
| PARALISADO_DECISAO_DONO | 30 |
| NAO_INICIADO | 23 |
| INICIADO_ABANDONADO | 21 |
| RESOLVIDO | 4 |
| FALSA_LACUNA_OU_OBSOLETO | 3 |
| PRONTO | 2 |

Legenda de status: `ABERTO` igual a 05/12; `PARCIAL` parte resolvida; `CORRIGIDO_SO_NO_CODIGO` correção existe no repositório mas não chegou a produção (migration fora do ledger/allowlist ou edge fora da allowlist de deploy); `NAO_VERIFICADO` impossível decidir com o snapshot.

## P0 e P1 abertos (46)

| id | P | status 14/12 | camada | item | o que falta | PR aberta |
|---|---|---|---|---|---|---|
| EDG-28 | P0 | ABERTO | externo | Envio de NF-e e comprovante bloqueado pelo antivírus ausente | Se o scanner não estiver configurado, NF-e, comprovante e arte do pedido Sicoob são recusados. Falta o dono contratar o scanner, configurar SICOOB_MALWARE_SCANNER_URL/TOKEN e testar com PDF e XML reais. |  |
| F-01 | P0 | ABERTO | banco | Quem enxerga o pedido Sicoob consegue liberar ou mexer na verba dele por fora do fluxo | Quem cria o pedido ou o gerente do PA ainda consegue 'liberar' a verba reservada pela API e abrir saldo para novos pedidos, furando o teto de gasto; é preciso migration nova que revogue EXECUTE de authenticated em pa_budget_move_order (nenh |  |
| PLA-T075 | P0 | PARCIAL | externo | Scanner antimalware real | Falta o provedor real e a homologação com EICAR. No código, falta conferir o sha256 que volta no parecer e documentar SICOOB_MALWARE_* em docs/secrets.md. |  |
| PLA-T098 | P0 | ABERTO | doc | Preparar operação e autorizar piloto | A operação real não pode começar sem o pacote de prontidão (treinamento, custos, suporte) e a decisão registrada do dono autorizando o piloto. |  |
| PLB-58 | P0 | ABERTO | externo | Dados comerciais: SLA e origem de preço, estoque, tributo, frete | Sem decisão de quem vende e fatura, regra de imposto e frete, a proposta não é firme e a primeira venda real arrisca prejuízo; o dono precisa decidir e registrar. |  |
| PLC-40 | P0 | ABERTO | edge | Scanner antimalware de documentos não configurado | Os documentos fiscais e a arte do pedido Sicoob ficam bloqueados ou sem prova de varredura. Falta contratar o scanner, configurar os segredos e homologar com EICAR e timeout. |  |
| A-05 | P1 | ABERTO | banco | Delegado de aprovação Sicoob não consegue ler o pedido que deveria aprovar: produção perdeu a regra que está n | Quem recebe a delegação de aprovação não enxerga a fila nem o pedido, então a aprovação trava quando o titular sai; falta uma migration nova que inclua a delegação ativa na regra de leitura, com teste de RLS. |  |
| A-07 | P1 | ABERTO | banco | "Esqueci minha senha" não registra o pedido: o banco recusa quem ainda não fez login | Quem esqueceu a senha não consegue pedir recuperação, porque o banco recusa o pedido de quem ainda não entrou no sistema; falta uma migration que libere o INSERT para anon (só e-mail e status pendente) ou levar o pedido para uma edge com li |  |
| A-08 | P1 | ABERTO | banco | Cliente não consegue aprovar proposta com assinatura: a chave de evidência nunca foi criada no banco | Nenhum cliente consegue aprovar ou recusar proposta pelo link público e todos veem 'serviço indisponível'; o dono precisa criar o segredo no Vault e a linha ativa em quote_approval_evidence_keys, e depois fazer uma aprovação real de teste. |  |
| C-01 | P1 | ABERTO | misto | Pedido dentro da alçada não consegue ser aprovado | Pedido dentro da alçada não consegue ser aprovado: o botão sempre dá 'Transição de status inválida' e o pedido fica parado em Pendente. Correção só no front: liberar pending→confirmed no fluxo de aprovação, sem migration. |  |
| C-02 | P1 | ABERTO | edge | Inteligência comercial mostra faturamento de toda a plataforma a qualquer usuário logado | Qualquer usuário logado, de qualquer cooperativa, vê o faturamento, os pedidos e a conversão de toda a plataforma. É preciso filtrar pelo escopo de quem chama ou restringir a supervisor/dev. |  |
| C-03 | P1 | ABERTO | front | Editar um template de kit apaga os itens e a personalização dele | Qualquer edição de nome, preço ou ativo de um kit sugerido apaga em silêncio os itens e a personalização dele; o update precisa omitir esses dois campos (ou reenviar os atuais). |  |
| DOC-06 | P1 | ABERTO | infra | Configuração do Supabase Auth sem prova | Não há prova de que o cadastro aberto está desligado, então qualquer pessoa poderia criar conta. Falta acesso à Management API para comprovar disable_signup, HIBP e confirmação de e-mail, e tirar signUp do AuthContext. |  |
| DOC-42 | P1 | ABERTO | externo | Pós-incidente migrate-helper: rotação de credenciais e revisão de logs | Credenciais que podem ter vazado no incidente seguem as mesmas; o dono rotacionar service_role e senha do banco, revisar os logs e registrar a evidência. |  |
| EDG-21 | P1 | ABERTO | externo | Entrega via Resend não confirmada (aprovações e OTP step-up) | Aprovadores Sicoob e o código de segurança (OTP) não recebem e-mail; o dono precisa configurar Resend, remetente verificado e PUBLIC_APP_URL e testar uma entrega com recibo. |  |
| EXT-AUD10-03 | P1 | PARCIAL | misto | [AUDITORIA_10_10 S1] MFA só na interface: nenhuma edge nem policy de user_roles/integration_credentials exige  | Um admin que nunca cadastrou o 2º fator ainda cria admins e troca senhas só com a senha. Falta tornar o MFA obrigatório para papéis administrativos (bloquear a ação até o cadastro do fator). |  |
| EXT-AUD10-05 | P1 | ABERTO | edge | [AUDITORIA_10_10 S7] SSRF em analyze-logo-colors: fetch de URL arbitrária do usuário sem allowlist nem bloquei | Um usuário logado pode fazer o servidor buscar endereços internos da nuvem. Falta aceitar só data URL ou hosts permitidos, bloquear IPs privados, pôr timeout e proibir redirect. |  |
| EXT-AUD10-06 | P1 | ABERTO | banco | [AUDITORIA_10_10 C3/S8] Storage: qualquer logado grava em personalization-images em qualquer caminho (inclusiv | Qualquer usuário logado pode gravar arquivo de qualquer tipo em qualquer pasta das imagens de personalização, inclusive na pasta de 'verificados'. Falta policy por dono, bloquear verified/ e limitar o tipo de arquivo (DDL com o dono). |  |
| EXT-AUD10-07 | P1 | ABERTO | misto | [AUDITORIA_10_10 dim.2] Lockout de login só no navegador e log-login-attempt forjável (IP 'client' e success v | O bloqueio de força bruta some ao trocar de aba ou navegador, e o log de login pode ser forjado. Falta bloqueio no servidor, IP tirado da própria requisição e resultado do login decidido pelo servidor. |  |
| EXT-AUD10-09 | P1 | ABERTO | banco | [AUDITORIA_10_10 B4] Competência da verba calculada em UTC: pedido após 21h do último dia cai no mês seguinte | Pedido feito depois das 21h do último dia do mês consome a verba do mês seguinte. Falta uma migration que calcule a competência no fuso de Brasília. |  |
| EXT-RECUP-02 | P1 | ABERTO | ci | [RECUPERACAO/itens PR #112] Trace e vídeo do Playwright gravam senha e TOTP das contas técnicas no project set | Uma repetição do login técnico pode gravar senha e código TOTP em vídeo ou trace baixável. Falta trace:'off' e video:'off' no project setup. |  |
| EXT-WF-41 | P1 | ABERTO | ci | [plano-workflows-github-100, etapas 41 e 87] Auditoria 'compliance-audit' roda a cada push na main com service | O resultado da varredura de segurança de produção (RLS/ACL) fica disponível para download por 90 dias num repositório público. Falta tirar o gatilho de push, pôr retenção de até 7 dias e não publicar esses relatórios. |  |
| NOVO-1 | P1 | ABERTO | ci | Nada impede mesclar migration nova fora da lista de aplicação: tela vai ao ar e o banco fica para trás (3 veze | Catraca no CI que reprove PR com arquivo novo em supabase/migrations/ sem entrada em TARGETS (igual à que já existe para edges) e um aviso quando a main tiver migration autorizada ainda fora do ledger. Mexe em workflow: chamar o dono. |  |
| NOVO-12 | P1 | ABERTO | banco | Vendedor não consegue gerar o link de aprovação do orçamento para o cliente: o gatilho que cria o token chama  | Migration recriando public.generate_secure_token com extensions.gen_random_bytes (ou search_path 'public','extensions'), passando pelo fluxo de banco.md; depois gerar 1 link real em produção e abrir /proposta/<token>. Incluir o gatilho real |  |
| NOVO-4 | P1 | ABERTO | misto | Aba de arte/piloto do pedido Sicoob quebra: a tela nova pede colunas e uma visão que o banco de produção não t | Aplicar a migration 20261213170000_plb18_arte_por_item (já na allowlist) pelo APLICAR; até lá, a tela publicada lê colunas inexistentes e erra para qualquer pedido. |  |
| PLA-T005 | P1 | ABERTO | infra | Homologação segregada e personas de duas cooperativas | Não há ambiente seguro para testar com duas cooperativas; o dono aprovar o custo do projeto de homologação, com dados sintéticos e rotina de limpeza. |  |
| PLA-T048 | P1 | ABERTO | externo | Homologar provedores, templates e cron | Nenhum aviso por e-mail ou push está comprovado; falta o dono configurar Resend e VAPID e obter recibo real de um envio para destinatário autorizado. |  |
| PLA-T080 | P1 | ABERTO | misto | Homologar arte e documentos no canônico | Cooperativa não consegue subir arte para o pedido; depende do scanner (SIC-100) e depois de um ensaio completo com duas cooperativas. |  |
| PLA-T088 | P1 | PARCIAL | misto | Fechamento de competência e conciliação financeira | Hoje dá para fechar o mês com pedido entregue sem nota ou sem pagamento, escondendo prejuízo. Falta aplicar a 20261212290000 e criar o estorno tardio guiado e a conciliação com o financeiro. |  |
| PLA-T099 | P1 | ABERTO | externo | Piloto e operação real (30 dias) | Sem piloto autorizado não há 30 dias de operação real; autorizar o piloto, fazer a primeira compra até a conciliação e incluir a segunda cooperativa. |  |
| PLB-09 | P1 | PARCIAL | front | Frete por destino (tabela fixa) | O frete continua uma estimativa por estado e fora do total do kit, então o valor aprovado pode estourar a verba. Falta cotação por CEP (ou manual registrada) por destino, somada ao total. |  |
| PLB-10 | P1 | PARCIAL | front | Tributos incluídos ou pendentes na proposta | O vendedor preenche os tributos, mas o valor some ao salvar e a proposta sai como 'não informado'; é preciso fazer a função de gravação do orçamento salvar os dois campos (migration nova) e, à parte, o dono decidir a regra fiscal (PLB-58). |  |
| PLB-43 | P1 | CORRIGIDO_SO_NO_CODIGO | misto | Conciliação de proposta, entrega e documento financeiro | Em produção, a trava de fechamento não acha nenhum pedido: a cooperativa consegue fechar o mês pagando o que não recebeu. Falta rodar apply-sicoob-migrations com APLICAR e confirmar que 20261212290000 entrou no ledger. |  |
| PLB-56 | P1 | ABERTO | externo | Políticas institucionais por cooperativa | Sem o aceite formal, as regras de aprovação usadas no piloto não têm respaldo da cooperativa. Falta colher e arquivar o aceite de cada cooperativa piloto (ação do dono). |  |
| PLB-57 | P1 | ABERTO | externo | Aceite da marca Sicoob | Usar a marca Sicoob sem aceite formal arrisca retrabalho ou veto no lançamento; obter a validação do responsável de marca. |  |
| PLB-60 | P1 | ABERTO | externo | Homologação real: piloto, primeira compra e segunda cooperativa | Ninguém comprou de verdade pelo sistema; após autorizar o piloto, acompanhar uma compra até a conciliação e incluir a segunda cooperativa. |  |
| PLC-41 | P1 | ABERTO | edge | Entrega real de notificações (e-mail e Slack) e reconciliação | Avisos por e-mail e Slack nunca foram entregues de verdade; configurar os provedores e ensaiar entrega, falha, nova tentativa e reconciliação. |  |
| PLC-64 | P1 | PARCIAL | externo | Homologação integral, gate de release e piloto | Já existe a checagem de 'pode lançar?', que hoje reprova; falta o dono decidir o piloto e fazer as compras de teste com 2 cooperativas, os aceites e o acompanhamento de 30 dias. |  |
| QA-11 | P1 | PARCIAL | ci | Gate E2E praticamente nunca verde | Os fluxos com login (orçamento, pedido, aprovação) não são testados nas PRs, e uma regressão nesses fluxos chega à produção. Falta o dono cadastrar as contas de teste no e2e-qa e incluir a metade autenticada no gate. |  |
| QA-62 | P1 | CORRIGIDO_SO_NO_CODIGO | edge | error-monitor não publicado nem agendado | O vigia de erros não existe em produção (limite de funções do plano Supabase), então o robô chama um endereço vazio a cada 10 minutos e um pico de erros só aparece quando o cliente reclama; é preciso liberar vaga de função (ou pagar o plano |  |
| SIC-026 | P1 | PARCIAL | misto | Alçadas configuráveis que o servidor ignora | A alçada por categoria e a alçada individual configuradas na tela continuam sem efeito, e dois gatilhos de alçada brigam no orçamento. Falta aplicar esses limites no servidor (ou tirá-los da tela) e autorizar e aplicar a 20261213160000. |  |
| SIC-054 | P1 | ABERTO | banco | Aprovação da Singular imposta só pelo navegador | O vendedor pode enviar ao cliente um orçamento de PA sem a Singular aprovar, furando a governança. Falta o servidor exigir approved_singular antes de pending ou sent quando o orçamento for de PA. |  |
| SIC-072 | P1 | PARCIAL | misto | Upload de arte sem quarentena nem scanner | Se o scanner não estiver configurado, o envio de arte do pedido Sicoob falha em produção. Falta configurar o scanner (EDG-28) e testar o envio de uma arte real. |  |
| SIC-100 | P1 | ABERTO | externo | Scanner de malware não configurado | Todo envio de arquivo do portal Sicoob é recusado até contratar e configurar o antivírus e testar com arquivo limpo e com amostra sintética. |  |
| SIC-112 | P1 | ABERTO | externo | Provedores de notificação não configurados nem homologados | Nenhum aviso de aprovação sai por e-mail ou Slack; configurar Resend, remetente, PUBLIC_APP_URL e webhook do Slack e homologar a entrega. |  |
| SIC-142 | P1 | ABERTO | externo | Piloto, primeira compra real e segunda cooperativa | Ainda não há venda real; o dono precisa formalizar a cooperativa piloto, os responsáveis e a janela de observação. |  |

## Demais abertos

Os 247 itens P2/P3 abertos estão em `itens.csv` (colunas: id, origem, prioridade, categoria, camada, status_1412, titulo, o_que_falta, evidencia, pr_aberta), ordenados por prioridade.

## Corrigidos desde 05/12 (76)

`PLA-T087`, `A-01`, `A-02`, `A-09`, `A-14`, `A-29`, `ADM-15`, `ADM-19`, `ADM-34`, `ADM-35`, `ADM-38`, `ADM-43`, `DB-19`, `DB-22`, `DB-43`, `DOC-01`, `DOC-02`, `DOC-24`, `DOC-29`, `EDG-03`, `EDG-16`, `EXT-AUD10-01`, `EXT-AUD10-02`, `EXT-AUD10-23`, `EXT-ENC-T031`, `EXT-RECUP-15`, `F-02`, `F-04`, `F-05`, `F-07`, `FE-001`, `FE-002`, `FE-003`, `FE-005`, `FE-010`, `FE-012`, `FE-015`, `FE-020`, `FE-041`, `FE-060`, `FE-087`, `FE-095`, `FE-100`, `FE-110`, `FE-130`, `FE-140`, `G-01`, `G-02`, `G-07`, `G-08`, `G-10`, `G-11`, `PLA-T037`, `PLA-T039`, `PLB-19`, `PLB-33`, `PLC-01`, `QA-05`, `QA-09`, `QA-12`, `QA-33`, `QA-38`, `QA-44`, `QA-56`, `SIC-010`, `SIC-017`, `SIC-021`, `SIC-024`, `SIC-040`, `SIC-041`, `SIC-042`, `SIC-051`, `SIC-053`, `SIC-060`, `SIC-071`, `SIC-111`

## Limites

- Produção lida por snapshot (14/12 00:05 UTC); sem SQL ao vivo. Deploy de edge e privilégios por papel: NÃO VERIFICADO (coleta vazia).
- Bitrix24 será descomissionado (decisão do dono, 28/11/2026): item de Bitrix vale só como "descomissionar".
- Itens que dependem de contratação, segredo ou decisão do dono estão marcados como `PARALISADO_EXTERNO`/`PARALISADO_DECISAO_DONO` — não há o que o código resolva sozinho.
