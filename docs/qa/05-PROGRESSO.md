# 05 — Progresso da execução

Uma linha por etapa de `04-PLANO.md`. O agente executor marca `[x]` **somente** quando a PR está
mergeada, o deploy confirmado e a verificação da etapa executada com a saída anotada. Etapa parada
vira `[!]` com o motivo na mesma linha.

Legenda: `[ ]` não iniciada · `[~]` em andamento (PR aberta) · `[x]` concluída e verificada ·
`[!]` parada (motivo obrigatório) · `[-]` descartada porque o código já não corresponde à evidência.

| Marca | Etapa | Título | Onda | Sev. | PR | Evidência da verificação |
|---|---|---|---|---|---|---|
| [ ] | 001 | Criar no banco o helper que diz se a sessao passou pelo segundo fator | 1 | Crítica | | |
| [ ] | 002 | Escrever o cenario em Postgres descartavel que prova a exigencia de segundo fator | 1 | Crítica | | |
| [ ] | 003 | Exigir segundo fator para gravar papeis de usuario | 1 | Crítica | | |
| [ ] | 004 | Exigir segundo fator quando um administrador altera o perfil de outra pessoa | 1 | Crítica | | |
| [ ] | 005 | Recusar nas duas edges administrativas qualquer chamada sem segundo fator | 1 | Crítica | | |
| [ ] | 006 | Conferir o conteudo real do arquivo enviado antes de gravar no Storage | 1 | Crítica | | |
| [ ] | 007 | Mandar para quarentena o arquivo que o antivirus nunca viu, em vez de liberar | 1 | Crítica | | |
| [ ] | 008 | Impedir que um usuario grave na pasta de outro no bucket de imagens de personalizacao | 1 | Crítica | | |
| [ ] | 009 | Fechar o bucket secundario de imagens, hoje aberto para qualquer um na internet | 1 | Crítica | | |
| [ ] | 010 | Tirar as credenciais do canal de tempo real que o navegador escuta | 1 | Crítica | | |
| [ ] | 011 | Retirar a tabela de credenciais da publicacao de tempo real do banco | 1 | Crítica | | |
| [ ] | 012 | Revogar a leitura da coluna que guarda o valor do segredo | 1 | Crítica | | |
| [ ] | 013 | Restringir a leitura das credenciais a administrador estrito com segundo fator | 1 | Crítica | | |
| [ ] | 014 | Atualizar a matriz de policies do teste de conexoes para o novo gate | 1 | Crítica | | |
| [ ] | 015 | Provar em Postgres descartavel que a tela de conexoes continua operando depois do fechamento | 1 | Crítica | | |
| [ ] | 016 | Fazer o botao de aprovacao dentro da alcada pedir o status que o fluxo aceita | 1 | Crítica | | |
| [ ] | 017 | Corrigir a aprovacao em lote, que falha pelo mesmo motivo | 1 | Crítica | | |
| [ ] | 018 | Impedir que manage-users conceda o papel 'dev' na ação create quando quem chama não é dev | 1 | Crítica | | |
| [ ] | 019 | Reforçar o teste de CSP para comparar todos os blocos de header e não só o primeiro | 1 | Alta | | |
| [ ] | 020 | Passar a ler as evidências de QA por URL assinada e validar tipo e tamanho no upload | 1 | Alta | | |
| [ ] | 021 | Publicar a rota e a página de política de privacidade, com link visível no portal | 1 | Alta | | |
| [ ] | 022 | Trocar has_role(...,'admin') por helper semântico nas duas policies de leitura de verba | 1 | Alta | | |
| [ ] | 023 | Agregar os números de market-intelligence-insights com o cliente do próprio usuário, respeitando a RLS | 1 | Alta | | |
| [ ] | 024 | Criar migration que restringe o SELECT das coleções/comparações compartilhadas a authenticated e expõe o link público por RPC de token | 1 | Alta | | |
| [ ] | 025 | Trocar as duas páginas públicas para chamar as RPCs por token e travar o contrato com teste | 1 | Alta | | |
| [ ] | 026 | Fazer o coletor de contexto publicar os campos de política de senha do Auth no resumo de auth.md | 1 | Alta | | |
| [ ] | 027 | Endurecer a política de senha do Auth no projeto oficial e registrar o estado conferido | 1 | Alta | | |
| [ ] | 028 | Criar migration com policy RESTRICTIVE que bloqueia INSERT direto em order_audit_events | 1 | Alta | | |
| [ ] | 029 | Exigir sessão autenticada e prender o caminho na edge dropbox-list, ajustando o manifesto de autorização | 1 | Alta | | |
| [ ] | 030 | Apagar src/services/encryption.ts e a referência que o dossiê faz a ele | 1 | Média | | |
| [ ] | 031 | Apagar o componente de login de teste QuickTestLogin e as declarações de ambiente que só ele usava | 1 | Média | | |
| [ ] | 032 | Remover 'unsafe-inline' do script-src nas três cópias da CSP, movendo os scripts embutidos do index.html para arquivos | 1 | Média | | |
| [ ] | 033 | Criar migration que tira integration_credentials do Realtime e publica em seu lugar o log de sincronização sem segredo | 1 | Média | | |
| [ ] | 034 | Trocar a assinatura do banner de credenciais para o log de sincronização, sem a linha do segredo | 1 | Média | | |
| [ ] | 035 | Ativar o fluxo PKCE no cliente Supabase do portal | 1 | Média | | |
| [ ] | 036 | Aceitar na tela de nova senha apenas o evento de recuperação, removendo a leitura do token pelo fragmento da URL | 1 | Média | | |
| [ ] | 037 | Recusar update_password, update_email e delete quando o usuário alvo é dev e quem chama não é dev | 2 | Crítica | | |
| [ ] | 038 | Remover os domínios da Lovable e o cdn.gpteng.co das três cópias da CSP | 2 | Alta | | |
| [ ] | 039 | Fechar os buckets qa-evidences e personalization-images-secondary e trocar as policies anônimas de leitura | 2 | Alta | | |
| [ ] | 040 | Registrar a data de consentimento da newsletter em coluna própria, sem fabricar consentimento antigo | 2 | Alta | | |
| [ ] | 041 | Apagar tentativas de login com mais de 90 dias no mesmo cron de limpeza de segurança | 2 | Alta | | |
| [ ] | 042 | Mascarar e-mail, CPF/CNPJ e telefone antes de qualquer coisa sair pelo logger do front | 2 | Alta | | |
| [ ] | 043 | Provar em Postgres descartável que supervisor e dev leem a verba, com dois atores novos no cenário de QA | 2 | Alta | | |
| [ ] | 044 | Invalidar o cache quente de insights e travar o escopo com teste de regressão | 2 | Alta | | |
| [ ] | 045 | Criar migration que converte pa_category_thresholds.category_id para UUID com chave estrangeira para product_categories | 2 | Alta | | |
| [ ] | 046 | Gravar e exibir a categoria da alçada como UUID na tela de verbas, sem parseInt | 2 | Alta | | |
| [ ] | 047 | Comparar a categoria por UUID no cálculo de alçada e cobrir com teste unitário | 2 | Alta | | |
| [ ] | 048 | Criar migration que converte pa_category_thresholds.category_id de INTEGER para uuid com FK para product_categories(id) | 2 | Alta | | |
| [ ] | 049 | Criar migration que define a politica ON DELETE das FKs para auth.users: SET NULL nas colunas de auditoria e RESTRICT explicito nas financeiras | 2 | Alta | | |
| [ ] | 050 | Parar de zerar os itens e a personalizacao do template de kit ao editar | 2 | Alta | | |
| [ ] | 051 | Zerar favoritos e comparacao em memoria no logout e remover a limpeza morta do Header | 2 | Alta | | |
| [ ] | 052 | Registrar em admin_audit_log toda ação aceita de manage-users e travar as duas guardas com teste em tests/security | 3 | Crítica | | |
| [ ] | 053 | Tirar os domínios da Lovable da allowlist de CORS das edge functions e trocar a origem de fallback | 3 | Alta | | |
| [ ] | 054 | Fazer o invariante de hardening acusar qualquer bucket público novo, em vez de conferir quatro nomes fixos | 3 | Alta | | |
| [ ] | 055 | Tirar o parseInt e as coercoes String do limite por categoria no front, alinhando os tipos a coluna uuid | 3 | Alta | | |
| [ ] | 056 | Traduzir a violacao de FK (23503) em mensagem em portugues na edge manage-users ao excluir usuario | 3 | Alta | | |
| [ ] | 057 | Carregar os limites por categoria e a lista de categorias na montagem da pagina de Verbas | 3 | Alta | | |
| [ ] | 058 | Criar o gate scripts/check-edge-zod-schema.mjs com a allowlist congelada das 20 edges sem validacao | 3 | Alta | | |
| [ ] | 059 | Criar supabase/functions/deno.json com o mapa de imports unico das edge functions | 3 | Alta | | |
| [ ] | 060 | Criar migration com a tabela durável de falhas de rotina e a função que a alimenta | 3 | Alta | | |
| [ ] | 061 | Criar a edge alert-dispatcher que lê as falhas materializadas e declara-la no manifesto de authz | 3 | Alta | | |
| [ ] | 062 | Incluir alert-dispatcher na allowlist do workflow de publicação e configurar o segredo de envio | 3 | Alta | | |
| [ ] | 063 | Agendar a varredura por migration e provar o aviso ao dono em até 15 minutos | 3 | Alta | | |
| [ ] | 064 | Criar a tabela de métricas por requisição das edges com RLS, índice e poda | 3 | Alta | | |
| [ ] | 065 | Gravar a métrica no respond() do logger estruturado sem bloquear nem derrubar a resposta | 3 | Alta | | |
| [ ] | 066 | Criar a RPC que devolve total, taxa de erro e p95 por função e por hora | 3 | Alta | | |
| [ ] | 067 | Mostrar taxa, erros e p95 por hora no painel de telemetria com os três estados de tela | 3 | Alta | | |
| [ ] | 068 | Fazer a RPC de aprovação decidir o nível lendo o limiar da cooperativa, ignorando o booleano do cliente | 3 | Alta | | |
| [ ] | 069 | Provar em Postgres descartável que gerente de PA não aprova pedido acima do limiar da cooperativa | 3 | Alta | | |
| [ ] | 070 | Parar de mandar a escalação como decisão do cliente no front e exibir o nível resolvido pelo servidor | 3 | Alta | | |
| [ ] | 071 | Derivar o IP do cabeçalho e exigir token quando o login deu certo na edge de registro de tentativas | 3 | Alta | | |
| [ ] | 072 | Fazer o front parar de enviar o IP e mandar o token no registro de login bem-sucedido | 3 | Alta | | |
| [ ] | 073 | Incluir log-login-attempt na allowlist de publicação e provar a correção em produção | 3 | Alta | | |
| [ ] | 074 | Fazer o desconto digitado em reais entrar na verificação de alçada do orçamento | 3 | Alta | | |
| [ ] | 075 | Aplicar o limite padrão institucional ao vendedor que não tem linha de limite cadastrada | 3 | Alta | | |
| [ ] | 076 | Provar as duas travas de desconto em Postgres descartável e fazer a tela ler o padrão do banco | 3 | Alta | | |
| [ ] | 077 | Criar migration que faz o disparador de aprovacoes sair cedo quando a fila esta vazia | 3 | Alta | | |
| [ ] | 078 | Criar migration que reduz o custo do monitor de aprovacoes sem perder a janela de 5 segundos | 3 | Alta | | |
| [ ] | 079 | Registrar as duas migrations na allowlist e aplicar pelo workflow oficial | 3 | Alta | | |
| [ ] | 080 | Fazer o catch das duas funcoes de IA de kit devolver o status real em vez de 500 fixo | 3 | Alta | | |
| [ ] | 081 | Exigir papel de agente nas duas funcoes de IA de kit usando authorize() | 3 | Alta | | |
| [ ] | 082 | Acrescentar a allowlist de migrations as cinco pendentes ja mescladas na main | 3 | Alta | | |
| [ ] | 083 | Disparar o workflow oficial de migrations e conferir ledger e policies em producao | 3 | Alta | | |
| [ ] | 084 | Criar migration com trigger de auditoria em pa_budgets e cooperativa_budgets | 3 | Alta | | |
| [ ] | 085 | Registrar a migration de auditoria de verbas na allowlist e aplicar em producao | 3 | Alta | | |
| [ ] | 086 | Remover a opcao de cancelar pedido entregue da tela de status | 3 | Alta | | |
| [ ] | 087 | Criar migration que fecha a transicao de pedido entregue para cancelado | 3 | Alta | | |
| [ ] | 088 | Fazer o PDF da proposta usar os totais gravados no orcamento com fallback para orcamento legado | 3 | Alta | | |
| [ ] | 089 | Cobrir com teste o montador do PDF da proposta: markup, orcamento legado e frete | 3 | Alta | | |
| [ ] | 090 | Bloquear SSRF em analyze-logo-colors reusando o helper de fetch externo | 3 | Alta | | |
| [ ] | 091 | Incluir analyze-logo-colors na allowlist de deploy de edge functions e publicar | 3 | Alta | | |
| [ ] | 092 | Recusar webhook de entrada com assinatura invalida sem gravar linha e limitar a frequencia | 3 | Alta | | |
| [ ] | 093 | Exigir carimbo de hora recente no webhook de entrada com assinatura sobre timestamp e corpo | 3 | Alta | | |
| [ ] | 094 | Tomar advisory lock transacional dentro de generate_quote_number antes do SELECT MAX | 3 | Alta | | |
| [ ] | 095 | Adicionar CHECK de quantidade positiva e preco nao negativo em quote_items | 3 | Média | | |
| [ ] | 096 | Adicionar CHECK de total, subtotal, desconto em valor e desconto percentual em quotes | 3 | Média | | |
| [ ] | 097 | Tornar sicoob_order_items.order_id obrigatorio depois de contar orfaos | 3 | Média | | |
| [ ] | 098 | Criar indice unico de CNPJ normalizado em cooperativas | 3 | Média | | |
| [ ] | 099 | Dar chave de entrega a inbound_webhook_events e fazer webhook-inbound deduplicar retentativa | 3 | Média | | |
| [ ] | 100 | Redigir dados pessoais dentro do emit do logger estruturado, sem truncar o resto | 3 | Média | | |
| [ ] | 101 | Migrar expert-chat, bi-copilot, comparison-ai-advisor e trends-insights para o logger estruturado | 3 | Média | | |
| [ ] | 102 | Migrar external-db-bridge, crm-db-bridge, connections-auto-test e connections-health-check para o logger estruturado | 3 | Média | | |
| [ ] | 103 | Migrar webhook-dispatcher, webhook-inbound, send-notification e send-scheduled-reports para o logger estruturado | 3 | Média | | |
| [ ] | 104 | Migrar kit-ai-builder, kit-identity-suggest, get-visitor-info e detect-new-device e zerar a lacuna de logger na allowlist de deploy | 3 | Média | | |
| [ ] | 105 | Trocar o CORS curinga das 4 edges publicas pelo publicCorsHeaders de _shared/cors.ts | 3 | Média | | |
| [ ] | 106 | Centralizar o CORS das 4 edges publicaveis: webhook-inbound, process-batch-export, send-scheduled-reports e sicoob-approval-notifications | 3 | Média | | |
| [ ] | 107 | Centralizar o CORS das 7 edges internas de cron e fila | 3 | Média | | |
| [ ] | 108 | Centralizar o CORS das 4 edges de QA e seed e zerar a contagem de edges com CORS a mao | 3 | Média | | |
| [ ] | 109 | Criar _shared/supabase-client.ts como fabrica unica do cliente de servico e adotar nas 4 edges publicaveis | 3 | Média | | |
| [ ] | 110 | Criar migration aditiva com os 5 indices de chave estrangeira que faltam em pa_budget_entries, pa_budgets e sicoob_orders | 3 | Média | | |
| [ ] | 111 | Criar migration que remove o indice idx_sicoob_orders_id_text, redundante com a chave primaria de sicoob_orders | 3 | Média | | |
| [ ] | 112 | Criar migration com retencao de 90 dias em telemetry_events e query_telemetry, agendada por pg_cron | 3 | Média | | |
| [ ] | 113 | Trocar o DELETE de 365 dias em admin_audit_log por DROP das particoes vencidas | 3 | Média | | |
| [ ] | 114 | Criar o modulo unico de totais de orcamento em centavos, com teste que espelha save_quote_atomic | 3 | Média | | |
| [ ] | 115 | Fazer src/utils/quote-calculations.ts delegar ao modulo unico, sem mudar a assinatura usada pelo montador | 3 | Média | | |
| [ ] | 116 | Fazer src/hooks/quotes/quoteHelpers.ts delegar ao modulo unico, mantendo o contrato usado por QuoteService | 3 | Média | | |
| [ ] | 117 | Fazer o PDF da proposta usar o modulo unico e parar de ignorar o desconto em reais | 3 | Média | | |
| [ ] | 118 | Adicionar em QuoteService um metodo de listagem paginada no servidor, com filtros e contagem exata | 3 | Média | | |
| [ ] | 119 | Ligar a tela de lista de orcamentos a paginacao do servidor, mandando status, busca e ordenacao para o banco | 3 | Média | | |
| [ ] | 120 | Adaptar os agregadores de orcamento (dashboard, kanban, BI executivo) para nao dependerem da lista inteira em memoria | 3 | Média | | |
| [ ] | 121 | Remover o limite de 500 de QuoteService.list e fazer a consolidacao varrer o escopo inteiro por paginas | 3 | Média | | |
| [ ] | 122 | Criar a tabela de feriados e o helper SQL de prazo em horas uteis no fuso America/Sao_Paulo | 3 | Média | | |
| [ ] | 123 | Substituir o prazo de 48 horas corridas pelo calculo em horas uteis nos gatilhos de SLA do pedido | 3 | Média | | |
| [ ] | 124 | Avisar automaticamente quando o prazo de aprovacao vence, pela fila de notificacoes que ja existe | 3 | Média | | |
| [ ] | 125 | Alinhar a contagem de prazo na tela e as assercoes do script de QA ao SLA em horas uteis | 3 | Média | | |
| [ ] | 126 | Tornar a mascara e o validador de CNPJ de src/utils/masks.ts alfanumericos | 3 | Média | | |
| [ ] | 127 | Fazer as telas de fornecedor pararem de apagar as letras antes de validar o CNPJ | 3 | Média | | |
| [ ] | 128 | Aceitar CNPJ alfanumerico na exibicao do orcamento e na chave PIX | 3 | Média | | |
| [ ] | 129 | Aceitar CNPJ alfanumerico no schema da edge function cnpj-lookup | 3 | Média | | |
| [ ] | 130 | Resolver a competencia da verba em UTC no budgetService | 3 | Média | | |
| [ ] | 131 | Resolver a competencia da verba em UTC no painel do gestor | 3 | Média | | |
| [ ] | 132 | Fixar em teste que nenhum leitor de pa_budgets volta a usar o fuso local | 3 | Média | | |
| [ ] | 133 | Criar a migration que recria as policies de cms_config com helper semantico de admin | 3 | Média | | |
| [ ] | 134 | Aplicar a migration de cms_config em producao e confirmar que o admin consegue gravar | 3 | Média | | |
| [ ] | 135 | Mostrar na tela de CMS o erro real do banco em vez de mensagem genérica | 3 | Média | | |
| [ ] | 136 | Criar e aplicar migration com CHECK nos status de quotes e sicoob_orders | 3 | Média | | |
| [ ] | 137 | Tornar sicoob_orders.total_amount obrigatorio | 3 | Média | | |
| [ ] | 138 | Padronizar a escala das colunas de dinheiro em numeric(14,2) | 3 | Média | | |
| [ ] | 139 | Trocar a exclusao fisica de orcamento por soft delete no QuoteService | 3 | Média | | |
| [ ] | 140 | Criar e aplicar migration trocando as FKs de historico de CASCADE para RESTRICT | 3 | Média | | |
| [ ] | 141 | Estreitar a policy de DELETE de orcamentos e garantir o historico visivel apos o soft delete | 3 | Média | | |
| [ ] | 142 | Criar fonte unica dos escopos MCP em supabase/functions/_shared/contracts e fazer os dois arquivos atuais reexportarem dela | 3 | Média | | |
| [ ] | 143 | Mover a whitelist de nomes de segredos para o mesmo arquivo de contrato e fazer tela e edge reexportarem | 3 | Média | | |
| [ ] | 144 | Criar migration que define file_size_limit e allowed_mime_types em todos os buckets de upload | 3 | Média | | |
| [ ] | 145 | Fazer a edge secure-upload recusar tamanho acima do teto e tipo que nao bate com os bytes, antes de gravar no bucket | 3 | Média | | |
| [ ] | 146 | Remover o botao "Notificar SLA" da barra de acoes em lote, que so mostra toast de sucesso sem enviar nada | 3 | Média | | |
| [ ] | 147 | Fechar o bucket qa-evidences (public=false, leitura so para supervisor ou acima) e trocar getPublicUrl por URL assinada na tela | 3 | Média | | |
| [ ] | 148 | Reintroduzir o escopo de ator em has_role, is_admin e is_dev por migration nova, mantendo a checagem de ator ativo | 3 | Média | | |
| [ ] | 149 | Tirar o EXCEPTION WHEN OTHERS de audit_user_role_changes para que falha de trilha nao deixe mudanca de papel passar sem registro | 3 | Média | | |
| [ ] | 150 | Adicionar CHECK de dominio em sicoob_orders.status e trocar a lista negativa da RPC de transicao por allowlist positiva | 3 | Média | | |
| [ ] | 151 | Criar os indices compostos que as consultas do painel do Gestor de Compras realmente usam e derrubar o indice duplicado da chave primaria | 3 | Média | | |
| [ ] | 152 | Mapear as chaves feature_* do banco para o enum FeatureFlag e expor um hidratador de overrides em feature-flags.ts | 3 | Média | | |
| [ ] | 153 | Hidratar as flags a partir de system_settings no boot do app e trocar o update que mente por upsert na tela de admin | 3 | Média | | |
| [ ] | 154 | Fazer a trava de verba do PA obedecer a chave feature_budget_enforcement na validacao de envio do orcamento | 3 | Média | | |
| [ ] | 155 | Criar o catalogo unico de nomes de servico externo e usar esse catalogo nas chamadas de fetchWithBreaker | 3 | Média | | |
| [ ] | 156 | Fazer o wrapper de chamadas externas recusar a integracao desligada na chave integrations_enabled, com cache em memoria e falha permissiva | 3 | Média | | |
| [ ] | 157 | Dar ao administrador o painel de liga/desliga por integracao em /admin/conexoes gravando a chave integrations_enabled | 3 | Média | | |
| [ ] | 158 | Espelhar no front os tres ramos que o banco exige para aprovar pedido, numa funcao pura testada | 3 | Média | | |
| [ ] | 159 | Trocar o calculo de alcada no cliente pela RPC de autoridade que a fila de aprovacoes ja usa | 3 | Média | | |
| [ ] | 160 | Criar no banco a funcao canonica de competencia no fuso de Brasilia, sem trocar nenhum chamador ainda | 3 | Média | | |
| [ ] | 161 | Recriar as funcoes de verba de 20261122120000 usando a competencia de Brasilia nos seis pontos de EXTRACT | 3 | Média | | |
| [ ] | 162 | Comparar a validade da proposta publica pela data de Brasilia em vez de CURRENT_DATE em UTC | 3 | Média | | |
| [ ] | 163 | Fazer os quatro pontos do front que leem ano/mes de verba usarem o unico helper de competencia do repo | 3 | Média | | |
| [ ] | 164 | Virar o helper de competencia do front para o fuso de Brasilia, no mesmo relogio que o banco passou a usar | 3 | Média | | |
| [ ] | 165 | Derivar o tipo de status do pedido publico do enum order_status do banco e apagar as duas copias escritas a mao | 3 | Média | | |
| [ ] | 166 | Fixar no banco o vocabulario de status do pedido Sicoob com uma restricao CHECK validada | 3 | Média | | |
| [ ] | 167 | Amarrar a lista de status Sicoob do codigo a restricao do banco com um teste de contrato | 3 | Média | | |
| [ ] | 168 | Remover por migration nova a policy morta de pa_budgets que cita a coluna inexistente singular_id | 3 | Média | | |
| [ ] | 169 | Registrar logistics_tracking como objeto declarado e nao aplicado, com a evidencia que mede isso | 3 | Média | | |
| [ ] | 170 | Criar migration de reconciliacao que dropa e recria os indices cujo nome colide com definicao diferente | 3 | Média | | |
| [ ] | 171 | Criar migration que dropa os indices duplicados e os prefixos redundantes das tabelas de notificacao e orcamento | 3 | Média | | |
| [ ] | 172 | Fixar search_path das quatro funcoes de notificacao, inclusive a sobrecarga is_dnd_active(uuid) | 3 | Média | | |
| [ ] | 173 | Criar a view mensal de disponibilidade e orcamento de erro das edge functions | 3 | Média | | |
| [ ] | 174 | Validar o corpo das 3 edges de seguranca de sessao: force-global-logout, block-ip-temporarily e step-up-verify | 4 | Alta | | |
| [ ] | 175 | Validar o corpo das 4 edges Sicoob que estao na allowlist de publicacao e chegam a producao | 4 | Alta | | |
| [ ] | 176 | Validar o corpo das 8 edges de negocio e relatorio restantes | 4 | Alta | | |
| [ ] | 177 | Validar o corpo das 5 edges administrativas e de QA, zerando a allowlist do gate | 4 | Alta | | |
| [ ] | 178 | Fazer o CI ler o mapa de imports das edges, trocando --no-config por --config no deno check | 4 | Alta | | |
| [ ] | 179 | Unificar zod e a biblioteca padrao do Deno numa versao so, trocando as 6 funcoes que ainda usam serve() do std por Deno.serve | 4 | Alta | | |
| [ ] | 180 | Unificar o cliente de banco das edge functions em supabase-js 2.119.0 | 4 | Alta | | |
| [ ] | 181 | Criar as RPCs de reserva e conclusao de entrega para notification_digests e scheduled_notifications | 4 | Alta | | |
| [ ] | 182 | Implementar a entrega do resumo em send-digest, consumindo notification_digests | 4 | Alta | | |
| [ ] | 183 | Implementar a entrega da fila agendada em process-queue, consumindo scheduled_notifications | 4 | Alta | | |
| [ ] | 184 | Agendar os dois workers por migration com segredo do Vault, publicar as funcoes e aposentar o cron-config.sql morto | 4 | Alta | | |
| [ ] | 185 | Remover o fallback de produtos ficticios da tela de Match e apagar o arquivo de mock | 4 | Média | | |
| [ ] | 186 | Apagar o servico de preco orfao de 350 linhas e as duas reexportacoes que o mantem vivo | 4 | Média | | |
| [ ] | 187 | Criar os schemas zod de fornecedor e de verba em src/lib/validations com teste unitario | 4 | Média | | |
| [ ] | 188 | Passar o formulario de verba de PA para react-hook-form com zodResolver | 4 | Média | | |
| [ ] | 189 | Passar o formulario de fornecedor para react-hook-form com zodResolver, substituindo os setters avulsos | 4 | Média | | |
| [ ] | 190 | Tirar os dados ficticios de Tendencias de dentro de src/pages sem perder o modo demo | 4 | Baixa | | |
| [ ] | 191 | Plugar o gate de validacao de corpo no CI e registrar a mudanca no doc de CI | 5 | Alta | | |
| [ ] | 192 | Extrair o calculo oficial do total do orcamento para um modulo puro com teste de paridade | 5 | Alta | | |
| [ ] | 193 | Fazer a tela de visualizacao e o PDF da proposta usarem o total oficial, com markup e custo corretos | 5 | Alta | | |
| [ ] | 194 | Limpar o cache do React Query no logout e no estado anônimo do AuthContext | 5 | Alta | | |
| [ ] | 195 | Particionar as queryKeys de useFavoriteLists por usuário | 5 | Alta | | |
| [ ] | 196 | Particionar por usuário as oito queryKeys globais de dado pessoal restantes | 5 | Alta | | |
| [ ] | 197 | Dar chave de cache própria a cada formato de cooperativas e postos_atendimento | 5 | Alta | | |
| [ ] | 198 | Tirar o setState de dentro do queryFn de CooperativasTab e dar queries próprias a centrais e temas | 5 | Alta | | |
| [ ] | 199 | Decidir a whitelist de IP só pelo IP observado na borda, ignorando o campo ip do corpo | 5 | Alta | | |
| [ ] | 200 | Buscar a geolocalização por HTTPS com disjuntor e negar quando a whitelist de cidade está ligada e a consulta falha | 5 | Alta | | |
| [ ] | 201 | Dar chave de cache própria a cada consulta de alertas inteligentes | 5 | Alta | | |
| [ ] | 202 | Eliminar as tres copias de calcPersTotal e fazer quote-calculations reexportar o modulo unico | 5 | Média | | |
| [ ] | 203 | Criar a catraca de tamanho de arquivo com baseline congelado nos 60 arquivos de hoje | 5 | Média | | |
| [ ] | 204 | Rodar a catraca de tamanho de arquivo no CI | 5 | Média | | |
| [ ] | 205 | Quebrar src/hooks/useQuoteBuilderState.ts (1.125 linhas) em módulos e baixar o baseline | 5 | Média | | |
| [ ] | 206 | Quebrar src/components/admin/connections/SecretField.tsx (920 linhas) e baixar o baseline | 5 | Média | | |
| [ ] | 207 | Quebrar src/components/quotes/QuoteConsolidationPanel.tsx (912 linhas) e baixar o baseline | 5 | Média | | |
| [ ] | 208 | Quebrar src/pages/FavoritesPage.tsx (783 linhas) e baixar o baseline | 5 | Média | | |
| [ ] | 209 | Quebrar src/pages/sicoob/SicoobInvitationsPage.tsx (755 linhas) e baixar o baseline | 5 | Média | | |
| [ ] | 210 | Quebrar src/pages/KitBuilderPage.tsx (741 linhas) e baixar o baseline | 5 | Média | | |
| [ ] | 211 | Fazer a chamada ao gateway de IA em _shared/ai-usage.ts passar por fetchExternal com timeout parametrizado | 5 | Média | | |
| [ ] | 212 | Trocar o fetch de geolocalizacao em texto claro de validate-access por fetchExternal em HTTPS e fechar o gateway de IA de market-intelligence-insights | 5 | Média | | |
| [ ] | 213 | Passar as tres chamadas a api.github.com de github-credentials-test pelo wrapper e travar a regressao com teste de cenario | 5 | Média | | |
| [ ] | 214 | Publicar cache de um ano para /assets no vercel.json e espelhar as regras em public/_headers | 6 | Alta | | |
| [ ] | 215 | Trocar o no-store do service worker por cache-first apenas nos caminhos com hash sob /assets, com limpeza de versoes antigas | 6 | Alta | | |
| [ ] | 216 | Transformar o nome do produto no card do catalogo em link real para a pagina do produto | 7 | Alta | | |
| [ ] | 217 | Transformar o nome do produto em link na tabela e na lista do catalogo | 7 | Alta | | |
| [ ] | 218 | Transformar o titulo do card de pedido Sicoob em link para o detalhe do pedido | 7 | Alta | | |
| [ ] | 219 | Dar contrato de teclado ao card do kanban de pedidos e travar a regressao com teste de acessibilidade | 7 | Alta | | |
| [ ] | 220 | Mover as 20 ferramentas de desenvolvimento de dependencies para devDependencies num unico commit | 8 | Alta | | |
| [ ] | 221 | Atualizar todos os pacotes dentro da faixa semver declarada, sem nenhum salto de major | 8 | Alta | | |
| [ ] | 222 | Subir os majors de ferramenta de teste e lint: jsdom, vitest, eslint e plugins, prettier | 8 | Alta | | |
| [ ] | 223 | Subir os majors de biblioteca de runtime de baixo acoplamento: date-fns, zustand e recharts | 8 | Alta | | |
| [ ] | 224 | Subir o TypeScript para a versao 7 com a divida de typecheck mantida em zero | 8 | Alta | | |
| [ ] | 225 | Trocar o ignore generico de majors do dependabot por ignores nomeados apenas dos pacotes de quebra de arquitetura | 8 | Alta | | |
| [ ] | 226 | Registrar em docs/DR.md a decisao do dono sobre destino, retencao e criptografia do backup externo | 8 | Alta | | |
| [ ] | 227 | Criar scripts/backup/dump-dados.sh que gera dump com dados, comprime e criptografa, sem enviar nada | 8 | Alta | | |
| [ ] | 228 | Criar .github/workflows/backup-dados.yml semanal que roda o dump e envia o arquivo criptografado ao bucket | 8 | Alta | | |
| [ ] | 229 | Adicionar job de restore que recupera o dump num Postgres descartavel e falha se as tabelas vierem vazias | 8 | Alta | | |
| [ ] | 230 | Aplicar retencao de 30 dias por ciclo de vida no bucket e publicar o runbook de restauracao em docs/RUNBOOKS/ | 8 | Alta | | |
| [ ] | 231 | Criar scripts/ci/replay-schema.mjs que reaplica baseline mais migrations novas num Postgres descartavel e normaliza o diff | 8 | Alta | | |
| [ ] | 232 | Gerar e versionar o baseline pg_dump --schema-only da producao por run autorizado do dono | 8 | Alta | | |
| [ ] | 233 | Plugar o job schema-replay no CI como check informativo, com Postgres 17 de servico | 8 | Alta | | |
| [ ] | 234 | Promover schema-replay a required check e atualizar a tabela de perimetro em docs/agentes/github-ci.md | 8 | Alta | | |
| [ ] | 235 | Criar o projeto Supabase exclusivo de homologacao e registrar o ref em PENDENCIAS.md, sem segredo | 8 | Alta | | |
| [ ] | 236 | Cadastrar os 18 segredos e as 2 variaveis no environment e2e-qa, publicar a edge e2e-cleanup no projeto novo e validar por dispatch | 8 | Alta | | |
| [ ] | 237 | Fazer e2e-authenticated rodar em PR sem entregar o service_role a codigo de fork | 8 | Alta | | |
| [ ] | 238 | Provar e2e-authenticated verde numa PR real e baixar o bloqueio registrado em PENDENCIAS.md | 8 | Alta | | |
| [ ] | 239 | Separar um job de smoke autenticado enxuto, com nome de check estavel, do e2e-authenticated atual | 8 | Alta | | |
| [ ] | 240 | Medir a estabilidade do smoke autenticado em cinco PRs seguidas antes de propor o gate | 8 | Alta | | |
| [ ] | 241 | Adicionar o check de smoke autenticado a branch protection da main | 8 | Alta | | |
| [ ] | 242 | Atualizar a tabela de perimetro em docs/agentes/github-ci.md e os registros de PENDENCIAS.md e e2e.yml | 8 | Alta | | |
| [ ] | 243 | Trocar a checagem crua de papel de block-ip-temporarily pelo helper authorize com requireRole supervisor | 8 | Alta | | |
| [ ] | 244 | Trocar as checagens cruas de github-credentials-test e connection-tester por authorize com requireRole dev | 8 | Alta | | |
| [ ] | 245 | Trocar a checagem crua de rls-integration-tests por authorize com requireRole dev e fechar o grep de alias legado | 8 | Alta | | |
| [ ] | 246 | Extrair a precificacao do wizard do simulador para um modulo puro, sem mudar nenhum valor calculado | 8 | Alta | | |
| [ ] | 247 | Testar a precificacao pura em tabela e fazer o teste de paridade importar a funcao real em vez da copia | 8 | Alta | | |
| [ ] | 248 | Cobrir as transicoes de status do pedido com teste em tabela escrito a mao | 8 | Alta | | |
| [ ] | 249 | Cobrir os exports puros de preco de gravacao e a leitura de alcada de aprovacao | 8 | Alta | | |
| [ ] | 250 | Declarar no manifesto como cada edge de servico se protege, criando o mecanismo service-role aceito pelo contrato | 8 | Alta | | |
| [ ] | 251 | Estender o passo 4c do gate as edges de servico e cobrir o caso novo no teste do gate | 8 | Alta | | |
| [ ] | 252 | Declarar o contrato de gateway em todas as entradas do manifesto e tornar o campo obrigatorio no gate | 8 | Alta | | |
| [ ] | 253 | Criar o deno.json raiz das edge functions e trocar --no-config por --config no CI, sem endurecer nenhuma regra | 8 | Alta | | |
| [ ] | 254 | Ligar noUncheckedIndexedAccess para os modulos compartilhados das edges e zerar os erros que aparecerem | 8 | Alta | | |
| [ ] | 255 | Estender noUncheckedIndexedAccess aos pontos de entrada das 106 edge functions | 8 | Alta | | |
| [ ] | 256 | Criar catraca de deno lint que congela a contagem de tipo frouxo nas edge functions | 8 | Alta | | |
| [ ] | 257 | Criar o workflow reutilizavel que abre ou atualiza uma unica issue ci-main-red | 8 | Alta | | |
| [ ] | 258 | Pendurar o notificador na esteira de qualidade continua quando a main falhar | 8 | Alta | | |
| [ ] | 259 | Pendurar o notificador nos workflows de drift de migration e de compliance e fechar o doc de CI | 8 | Alta | | |
| [ ] | 260 | Criar o gerador do cabeçalho datado de PENDENCIAS.md e RELATORIO_CI.md, com sentinelas, e remover o título duplicado | 8 | Alta | | |
| [ ] | 261 | Ensinar mudou-conteudo.mjs a ignorar o cabeçalho gerado, para o workflow não abrir PR vazia toda semana | 8 | Alta | | |
| [ ] | 262 | Fazer o workflow semanal carimbar as duas páginas e incluí-las no PR do inventário | 8 | Alta | | |
| [ ] | 263 | Corrigir no docs/RUNBOOK.md as sete referências ao publicador antigo (Lovable Cloud) | 8 | Alta | | |
| [ ] | 264 | Escrever no docs/RUNBOOK.md a seção de rollback de deploy do front, com o aviso de que banco e edge não voltam | 8 | Alta | | |
| [ ] | 265 | Cronometrar um rollback real na Vercel e preencher o tempo, a data e o id do deployment no runbook | 8 | Alta | | |
| [ ] | 266 | Criar o gate de formatação incremental (só os arquivos alterados na PR) e plugá-lo no ci.yml | 8 | Alta | | |
| [ ] | 267 | Reformatar os 1744 arquivos de src com o Prettier, em PR sozinha e com a fila vazia | 8 | Alta | | |
| [ ] | 268 | Trocar o gate incremental de formatação pelo gate global sobre toda a src | 8 | Alta | | |
| [ ] | 269 | Instalar o Deno e medir o resultado real dos 47 testes das Edge Functions, entregando um runner versionado | 8 | Alta | | |
| [ ] | 270 | Corrigir a causa raiz de cada teste Deno que a medição apontou como vermelho | 8 | Alta | | |
| [ ] | 271 | Trocar no ci.yml os 5 testes Deno nomeados pelo runner dos 47, com contagem no log | 8 | Alta | | |
| [ ] | 272 | Gravar o snapshot OpenAPI do projeto oficial em arquivo versionado e medir a divergência atual contra o types.ts | 8 | Alta | | |
| [ ] | 273 | Atualizar o snapshot OpenAPI automaticamente por PR, num job protegido da main | 8 | Alta | | |
| [ ] | 274 | Adicionar ao ci.yml o check offline que barra divergência entre o banco e o types.ts | 8 | Alta | | |
| [ ] | 275 | Medir a cobertura real de src/** e versionar o piso medido com um script de catraca | 8 | Alta | | |
| [ ] | 276 | Fazer o piso global de src/** e os 80% dos 9 arquivos críticos coexistirem no vitest.config.ts | 8 | Alta | | |
| [ ] | 277 | Pendurar a catraca de cobertura no CI, para o piso não poder descer | 8 | Alta | | |
| [-] | 278 | Subir cross-spawn para 7.1.0 ou maior via override e lockfile | 8 | Alta | — | obsoleta: feita na `main` pelo commit `ab30f8a` (PR #559) |
| [-] | 279 | Mergear a correcao e provar os dois checks de dependencia verdes na main | 8 | Alta | — | obsoleta: feita na `main` pelo commit `ab30f8a` (PR #559) |
| [ ] | 280 | Destravar o check Migration ledger drift aplicando as 7 migrations autorizadas pendentes | 8 | Alta | | |
| [ ] | 281 | Destravar o check Monthly DB Audit regerando o snapshot do contrato da Data API | 8 | Alta | | |
| [ ] | 282 | Liberar o dominio do Sentry em connect-src nas tres ocorrencias de CSP | 8 | Alta | | |
| [ ] | 283 | Cadastrar VITE_SENTRY_DSN na Vercel, redeployar e confirmar o primeiro evento | 8 | Alta | | |
| [ ] | 284 | Criar o gate que conta telas falando direto com o banco, com orcamento congelado por arquivo | 8 | Alta | | |
| [ ] | 285 | Ligar o gate de tela-sem-banco no CI e no pre-push | 8 | Alta | | |
| [ ] | 286 | Criar o gerador de PENDENCIAS.md que preserva a secao curada e regenera a medida | 8 | Alta | | |
| [ ] | 287 | Gerar RELATORIO_CI.md e ensinar mudou-conteudo.mjs a comparar os dois markdown | 8 | Alta | | |
| [ ] | 288 | Ligar os dois geradores no workflow semanal e incluir os arquivos no PR automatico | 8 | Alta | | |
| [ ] | 289 | Aceitar o input de funcoes no workflow de publicacao, validado contra a allowlist | 8 | Alta | | |
| [ ] | 290 | Aceitar publicacao de versao anterior, com o SHA validado como ancestral da main | 8 | Alta | | |
| [ ] | 291 | Registrar em docs/evidencias a evidencia datada do plano Supabase e da janela de PITR | 8 | Alta | | |
| [ ] | 292 | Corrigir docs/DR.md para citar a evidencia e declarar a janela real de PITR | 8 | Alta | | |
| [ ] | 293 | Ligar o gate de publicacao da Vercel ao check Qualidade continua, com caminho de emergencia definido | 8 | Alta | | |
| [ ] | 294 | Corrigir AGENTS.md e docs/agentes/servicos.md depois que o gate de publicacao estiver ligado | 8 | Alta | | |
| [ ] | 295 | Substituir o prompt() nativo de rejeição da fila do gestor por diálogo com mínimo de 10 caracteres, repassar a mensagem do servidor e tratar falha de carregamento da lista | 8 | Alta | | |
| [ ] | 296 | Fazer o secure-upload falhar fechado quando VIRUSTOTAL_API_KEY não existir e parar de registrar auditoria afirmando verificação que não houve | 8 | Alta | | |
| [ ] | 297 | Fazer o webhook-dispatcher recusar a entrega quando o secret_ref do webhook não resolver em variável de ambiente, nas duas ocorrências | 8 | Alta | | |
| [ ] | 298 | Remover o `if: github.actor != 'Copilot'` dos 11 jobs que produzem os 10 checks obrigatórios, para que nenhum gate da main possa nascer como skipped | 8 | Alta | | |
| [ ] | 299 | Reescrever docs/RUNBOOK.md para o fluxo real: Vercel como publicador, workflows de dispatch para edge e migrations, e Instant Rollback no lugar do painel Lovable | 8 | Alta | | |
| [ ] | 300 | Contratar o monitor gratuito de disponibilidade, apontá-lo para o site e para o /health-check, e registrar provedor, URLs e destinatário do alerta no repositório | 8 | Alta | | |

---

## Achados novos

Problema encontrado durante a execução que **não** está em `03-ACHADOS.md`. Não corrija na hora:
registre aqui e siga a etapa em curso.

| Data | Etapa em que apareceu | Arquivo:linha | O que está errado | Severidade estimada |
|---|---|---|---|---|
| | | | | |

## Etapas que o código já não sustenta

Etapa cuja evidência não existe mais no código atual (corrigida por outro agente, arquivo movido,
trecho reescrito). Registre o estado atual com `arquivo:linha` e marque a etapa como `[-]` acima.

| Data | Etapa | Estado atual encontrado (arquivo:linha) |
|---|---|---|
| 01/12/2026 | 278 e 279 (`F-200`) | `package-lock.json:5868-5870` já traz `cross-spawn` 7.1.2, posto pelo commit `ab30f8a` (PR #559). Na `main` `9f0987a` o gate imprime `✅ SECURITY GATE PASSED.` com `total: 0`. Nada a fazer. |
