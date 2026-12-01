# 00 — Resumo para o dono

Auditoria de QA do portal Brindes Sicoob. Levantamento em 22–23/11/2026, **tudo remedido no código do dia
01/12/2026** (`main` em `e70fe6c`, 124 commits depois do primeiro levantamento). Nada foi alterado no
sistema: esta auditoria é **somente leitura** — nenhum código mudado, nenhuma migration aplicada, nenhuma
escrita em banco, storage ou serviço externo.

Os outros arquivos desta pasta: `01-INVENTARIO.md` (o que existe e o que foi coberto), `02-CENARIOS.md`
(o que foi simulado), `03-ACHADOS.md` (os problemas, com evidência), `04-PLANO.md` (as 300 etapas de
correção) e `05-PROGRESSO.md` (onde o agente executor marca o que já fez).

---

## Estado geral, em uma frase

O sistema está no ar e os fluxos do dia a dia funcionam, mas **três controles que o negócio acredita ter
não existem na prática** — limite de aprovação por categoria, escalada para a Diretoria e separação entre
quem é supervisor e quem é administrador técnico — e **as chaves de todas as integrações estão legíveis
em texto puro** para qualquer conta de administrador do portal.

## Os 10 maiores riscos, em ordem

| # | Risco | O que acontece hoje | Achado |
|---|---|---|---|
| 1 | **Supervisor pode virar administrador técnico** | Quem tem perfil de supervisor cria, sozinho, uma conta de desenvolvedor com a senha que quiser — ou troca a senha do desenvolvedor atual — e passa a mandar em segredos, conexões e banco. | `F-045`, `F-115` |
| 2 | **Chaves de integração em texto puro** | Qualquer conta admin ou dev lê, do próprio navegador, as chaves do CRM, do catálogo, do Bitrix e do e-mail. Um acesso admin comprometido entrega todas as integrações da empresa. | `F-103`, `AUD-D3-3` |
| 3 | **Limite de aprovação por categoria não vale nada** | O teto por categoria que o administrador cadastra na tela de Verbas nunca entra em vigor: pedido acima do teto passa sem aprovação, e a tela mostra o limite como se estivesse valendo. | `F-000`, `F-082` |
| 4 | **Escalada para a Diretoria é decidida pelo navegador** | Quem envia o pedido manda junto um "precisa de Diretoria: sim/não", e o servidor acredita. O limite por cooperativa configurado no admin não é lido por função nenhuma. | `F-076` |
| 5 | **Pedido pequeno não consegue ser aprovado** | O botão "Aprovar (Auto-Alçada)" pede uma transição de estado que o front e o banco recusam. O pedido trava em "Pendente" e o PA acredita que foi aprovado. | `F-036` |
| 6 | **Links de compartilhamento vazam em lista** | Qualquer pessoa na internet baixa a lista completa de coleções e comparações compartilhadas com clientes — nome do cliente, itens, observações e o link secreto de cada uma — sem precisar receber link nenhum. | `F-114` |
| 7 | **Upload aceita arquivo disfarçado e grava na pasta de outro cliente** | Quem está logado sobe um executável com nome de imagem, grava dentro da pasta de outro cliente e sobrescreve arte já aprovada. | `AUD-D16-3` |
| 8 | **Uma alteração pode chegar à produção sem nenhuma verificação** | Quando a PR é aberta pelo agente Copilot, os 10 checks obrigatórios são pulados — e check pulado conta como aprovado. | `F-092` |
| 9 | **Webhook cadastrado no painel nasce quebrado** | Toda integração por webhook criada em `/admin/conexoes` recusa o que chega ("assinatura inválida") e manda o que sai sem assinatura, porque o segredo exige uma variável de ambiente que o painel não provisiona. | `F-102` |
| 10 | **O mesmo orçamento mostra valores diferentes** | Na mesma tela, o botão de WhatsApp envia ao cliente o total com margem de negociação e o card de totais logo abaixo mostra um total menor — e é esse menor que sai no PDF da proposta. | `F-020` |

## Quanto foi encontrado

| Fonte | Itens | Crítica | Alta | Média | Baixa |
|---|---:|---:|---:|---:|---:|
| Esta auditoria (varredura por camada) | 113 | 11 | 41 | 48 | 13 |
| Esta auditoria (execução de comandos e CI) | 6 | 0 | 2 | 2 | 2 |
| Auditoria interna de 28/11/2026, itens ainda **não** resolvidos | 92 | 3 | 42 | 37 | 10 |
| **Total que alimenta o plano** | **211** | | | | |

Da auditoria de 28/11, nenhum dos 92 itens aparece como concluído: 77 continuam pendentes e 15 estão
pela metade. 31 problemas que a varredura levantou **caíram** na verificação contra o código atual — 21
deles porque o time corrigiu nos últimos dias. Esses 31 estão listados com o motivo em `03-ACHADOS.md`.

## O que foi simulado

| Tipo | Quantos | Como |
|---|---:|---|
| Verificações de ambiente, CI e ferramenta (23/11 e 01/12) | 44 | EXECUTADO |
| Cenários de uso (ator × estado do dado × entrada × condição) | 42 | EXECUTADO |
| Cenários de uso seguidos pelo código, sem execução | 71 | RASTREADO |
| **Total** | **157** | **86 executados, 71 rastreados** |

"EXECUTADO" significa que um comando, consulta ou request foi rodado e o resultado foi visto.
"RASTREADO" significa que o caminho foi seguido pelo código, sem execução — é mais fraco, e está marcado
como tal em toda linha de `02-CENARIOS.md`.

## O plano de correção

**300 etapas**, numeradas 001 a 300 em `04-PLANO.md`, cada uma do tamanho de uma PR. Cada etapa diz o que
está errado hoje (com arquivo e linha), a causa, por onde começar, que padrão do próprio repositório
seguir, que atalho evitar, o que não tocar, de que etapa depende e como verificar que ficou pronto.

| Onda | Tema | Etapas |
|---|---|---:|
| 1 | Segurança e risco de perda de dado | 36 |
| 2 | Fluxos principais quebrados | 15 |
| 3 | Integridade de dados e regras de negócio | 122 |
| 4 | Funcionalidades incompletas | 17 |
| 5 | Robustez: erros, estados, concorrência | 23 |
| 6 | Performance | 2 |
| 7 | Experiência de uso e consistência | 4 |
| 8 | Higiene: código morto, CI, observabilidade | 81 |

**191 das 300 etapas param para a sua aprovação** antes do merge — são as que mexem em banco de produção,
CI, segredos ou infraestrutura. As outras 109 o agente executa e mergeia sozinho.

Sobraram **97 achados fora das 300 etapas** (61 de severidade Média e 36 Baixa, estimados em 195 etapas).
Estão no fim de `04-PLANO.md`, cada um com evidência, arquivos e verificação — prontos para virar etapa
quando a fila esvaziar.

A seleção usou a severidade consolidada por causa raiz. Em **20 achados** essa severidade ficou abaixo da
que o levantamento havia registrado (19 de Alta para Média ou Baixa, e `F-102` de Crítica para Média), e
por isso eles ficaram no backlog em vez de entrar nas 300. Eles estão listados em separado, no início da
seção de backlog de `04-PLANO.md`, sob o título "Backlog prioritário". Quatro merecem sua atenção mesmo
com o rótulo rebaixado: o bloqueio de acesso por IP decidido pelo endereço que o próprio navegador
informa (`F-046`, `F-049`), um servidor de automação ligado a um repositório público com acesso de
administrador à máquina (`F-093`) e uma chave de serviço de outro sistema enviada dentro do endereço da
requisição (`F-108`).

## O que não foi verificado

Três camadas ficaram sem cobertura direta, e o motivo é de acesso, não de escopo:

1. **Banco de produção ao vivo.** Nenhuma das conexões disponíveis nesta sessão aponta para o projeto
   oficial do portal, e a credencial de administração do banco não está presente. Tudo que esta auditoria
   afirma sobre banco vem do SQL das 646 migrations versionadas e do estado medido em
   `inventario/estado/`, não de consulta ao banco em uso. Consequência prática: se alguém aplicou algo
   direto no banco sem passar por migration, esta auditoria não vê.
2. **Navegação real no portal (Playwright).** O ambiente de testes de ponta a ponta está sem os segredos
   necessários, e apontar esses testes para produção escreveria dados — proibido nesta sessão. Logo,
   nenhum clique real foi dado: os achados de tela vêm de leitura de código e de testes unitários.
3. **Comportamento das edge functions em produção.** Não foi feita nenhuma chamada real às funções de
   servidor; os achados de autorização e contrato vêm do código versionado.

Além disso, três verificações automáticas do próprio sistema de entrega não protegem nada hoje:
`drift-check` e `performance-audit` falham por falta de segredo (`SUPABASE_ACCESS_TOKEN`), e a
verificação de vulnerabilidade de dependência **passa verde no sistema de entrega enquanto a mesma
verificação, rodada aqui sobre o mesmo arquivo de dependências, acusa uma falha crítica** — medido no
run 46667899073 em 01/12. Por que a mesma verificação dá resultados diferentes dentro e fora do sistema
de entrega é uma pergunta que esta auditoria **não respondeu**. Os três estão registrados com a saída do
log em `03-ACHADOS.md` (`F-200`, `F-202`).

## Uma divergência que vale a sua atenção

A auditoria interna de 28/11 marcou como "refutado" o problema do arquivo de dependências travar a
instalação fora do ambiente da Lovable. Esta sessão mediu o contrário: fora daquele servidor, a
instalação **não conclui** — foi preciso liberar o host `europe-west1-npm.pkg.dev` na rede do ambiente
para conseguir instalar as dependências e rodar os testes. Registrado como `F-204`, com o log do erro.
