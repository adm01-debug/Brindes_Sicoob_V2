# PADRÃO-ALVO — Brindes Sicoob V2

Decidido em 23/12/2026 sobre a `main` `ca36a58`. Números medidos em [AUDITORIA.md](AUDITORIA.md); execução em [PLANO-150.md](PLANO-150.md).

**Critério de decisão:** o que já predomina no código vira o padrão, para mudar o mínimo. Só se afastou do predominante quando ele fere um piso (texto menor que 12 px, contraste abaixo de 4,5:1, botão de altura diferente do campo). As proporções foram conferidas com SAP Fiori, Shopify Polaris e IBM Carbon (links na AUDITORIA, seção 2): nenhum valor abaixo está fora do praticado por eles.

O documento tem duas partes: **Parte 1 — regra comum** (escala, espaço, proporção; serve para os outros sistemas) e **Parte 2 — próprio deste sistema** (cor e identidade, que não mudam).

---

# Parte 1 — Regra comum

## 1. Tela aprovada

Uma tela só está pronta quando passa nos quatro pontos, em 375, 1366 e 1920 px, no claro e no escuro, com nome de 80 caracteres, valor de 9 dígitos, lista vazia, com 1 item e com centenas:

1. **Sem espaço vazio.** O conteúdo ocupa a largura útil; colunas equilibradas; card, janela e painel do tamanho do conteúdo; lista vazia diz o próximo passo. Respiro da escala não é vazio.
2. **Sem quebra.** Nada estoura, corta, sobrepõe ou gera rolagem lateral; texto longo trunca com dica ou quebra de forma prevista; cards da mesma fileira com a mesma altura.
3. **Na proporção.** O maior elemento é o mais importante para a tarefa. Se tudo é grande, nada é.
4. **Primeiro dado útil sem rolar** em 1366×768, e tabela com ao menos 8 linhas à vista.

## 2. Tela de trabalho × vitrine

| Classe | Telas | Texto |
|---|---|---|
| **Vitrine** | `/login`, `/reset-password`, `/convite/:token`, `/sso/callback`, `/loja-demo`, `/demonstracao`, a faixa de abertura da Home `/` e as páginas públicas por link (orçamento, kit, coleção, comparação, favoritos, dossiê, Magic Up, verificação) | corpo 16 px, títulos até 48 px |
| **Trabalho** | todas as demais (lista, formulário, detalhe, painel, catálogo, configuração) | corpo 14 px, título de página 24 px, tamanhos fixos que não crescem com a largura |

Exceções aceitas: marca d'água do PDF (`PdfGenerationDialog`) e modo apresentação em projetor (`PresentationMode`).

## 3. Texto

Duas camadas: **primitivo** (classe do Tailwind) → **semântico** (nome do papel). Os nomes são criados na E059; até lá vale o primitivo equivalente.

| Papel (token semântico) | Primitivo | Tamanho / linha | Peso | Tracking | Uso |
|---|---|---|---|---|---|
| `text-page-title` | `text-2xl` | 24 / 32 | 700 | -0,01em | um por tela, no topo (teto 28 px) |
| `text-section-title` | `text-lg` | 18 / 24 | 600 | 0 | título de seção e de janela |
| `text-card-title` | `text-base` | 16 / 24 | 600 | 0 | título de card (CardTitle nasce assim) |
| `text-body` | `text-sm` | 14 / 20 | 400 | 0 | texto, célula, campo, botão (500) |
| `text-caption` | `text-xs` | 12 / 16 | 400 | 0 | apoio, etiqueta, rótulo de coluna (500) |
| `text-metric` | `text-2xl` | 24 / 32 | 700 | 0 | número de destaque, sempre `tabular-nums` (teto 32 px) |
| `text-lead` | `text-base` | 16 / 24 | 400 | 0 | corpo de vitrine |
| `text-display` e `text-display-lg` | `text-3xl` e `text-5xl` | 30/36 no celular, 48/52 no computador | 700 | -0,02em | **só vitrine** |

- **Por que a linha dos títulos passa de 1,3:** 24/32 e 18/24 (1,33) e 16/24 (1,5) são os degraus que o Tailwind já usa na grade de 4 px; mantê-los evita mudar a altura de todas as telas. O 48/52 (1,08) é só de vitrine, com título curto. São 8 papéis; `text-display-lg` é o mesmo papel em tela larga.
- Nada abaixo de **12 px**. Fora da escala em tela de trabalho: `text-[8px]` a `text-[11px]`, `text-xl`, `text-3xl` ou maior.
- Rótulo de campo: 14 px, peso 500 (já é o valor de `src/components/ui/label.tsx:7`).
- Campo de digitação: **16 px no celular** (evita o zoom do iPhone), 14 px a partir de 768 px.
- Texto corrido com no máximo 75 caracteres por linha (`max-w-prose`).
- Coluna numérica: à direita, `tabular-nums`. Código e SKU: à esquerda.
- **Fontes:** 1 de interface (Plus Jakarta Sans); 1 display só em título (Outfit, já é da marca); mono do sistema só para código, SKU e tecla. Pesos carregados = usados = 400, 500, 600 e 700.

## 4. Espaço

Grade de 4 px. Escala: **4 · 8 · 12 · 16 · 24 · 32 · 48 · 64** (classes `1 2 3 4 6 8 12 16`). `0.5` (2 px) só dentro de etiqueta e para alinhar ícone.

| Onde | Valor |
|---|---|
| Página | 12 px no celular, 16 em `sm`, 24 em `lg` — **só o MainLayout aplica**; a tela não repete |
| Entre seções | 24 |
| Entre campos | 16 |
| Card | 16 no celular e em grade densa; 24 no computador |
| Ícone ↔ texto | 8 |
| Itens de uma barra | 8 |

**Largura:** `max-w-page` = 1920 px, uma só para todas as telas internas (já é a mais usada: 86 de 165 raízes de página). Texto corrido e formulário de coluna única ficam dentro dela, alinhados à esquerda.

## 5. Forma

| Item | Valores permitidos | Como |
|---|---|---|
| Raio | `sm` 4 (caixa de seleção, tecla) · `md` 12 (controle) · `lg` 14 (card, janela, painel) · `full` (etiqueta, avatar) | `rounded-xl`, `2xl` e `3xl` passam a valer 14 na configuração |
| Sombra | `sm` (card) · `md` (menu, dica) · `lg` (janela) | `xl` e `2xl` passam a valer `lg`; brilho colorido sai |
| Borda | 1 px, `border-border` | `border-2` só em seleção |
| Camada | `z-dropdown` 50 · `z-sticky` 60 · `z-overlay` 70 · `z-modal` 80 · `z-popover` 90 · `z-toast` 100 · `z-tooltip` 110 · `z-spotlight` 120 | já existem como `--z-*` em `src/index.css:258-265`; ninguém usa. Dentro de um componente valem `z-0` a `z-20` |

## 6. Controles

| Tamanho | Altura | Onde |
|---|---|---|
| compacto (`xs`, `icon-sm`) | 32 | dentro de linha de tabela e barra densa |
| `sm` | 36 | filtros e barra de ferramentas |
| padrão | 40 | formulário e ação da página |

- Campo, seletor e botão na mesma linha têm a **mesma altura**.
- No toque (`pointer: coarse`) nenhum alvo tem menos de **44 × 44**; no mouse, 24 × 24.
- **Um botão primário por tela.** Hierarquia: primário (`default`) → secundário (`outline`) → terciário (`ghost`) → destrutivo (`destructive`).
- Foco: anel de 2 px com 2 px de afastamento, sempre visível, contraste ≥ 3:1.
- Ícone: 16 px junto a texto de 12 e 14, 20 px junto a título, 24 px solto. Ilustração de estado vazio: 40 a 48 px. Biblioteca única: lucide-react, traço 2.

## 7. Padrões de tela

| Padrão | Regra |
|---|---|
| Topo da página | `PageHeader`: título (24 px) + descrição de uma linha + ações à direita; no celular as ações descem. Sem segunda seta de voltar e sem segundo caminho |
| Tabela | cabeçalho de 40 px fixo ao rolar; célula `px-3 py-2`; linha de **37 px** (só texto) a **49 px** (com botão de 32); teto de **64 px** com dois textos; texto à esquerda, número à direita; trunca com dica; paginação única |
| Formulário | uma coluna por grupo; rótulo sempre visível (texto de exemplo não é rótulo); obrigatório marcado; erro abaixo do campo dizendo como corrigir; máscara de CNPJ, CPF, CEP, telefone e moeda |
| Detalhe | situação ao lado do título, valor total logo abaixo, ações à direita; o resto em blocos |
| Painel | o número que pede ação vem primeiro; destaque por posição e peso, não por fonte gigante |
| Card de catálogo | foto → nome → preço → estoque → **uma** ação, sempre nessa ordem; largura mínima de 220 px (160 px no celular) |
| Janela | larguras 400, 512, 640, 768 e 1024 px; altura máxima 85% da tela com rolagem no corpo; rodapé de ações sempre à vista; fecha no Esc e devolve o foco |

## 8. Retorno

- Toda busca de dados tem **carregando** (esqueleto), **vazio** (`EmptyState` com o próximo passo) e **erro** (`ErrorState` com "Tentar novamente"). Erro nunca aparece como lista vazia ou R$ 0,00.
- Toda ação confirma sucesso ou falha, por um sistema de aviso só (sonner). Falha diz o que fazer; mensagem técnica fica no registro, não na tela.
- Botão que grava mostra que está gravando e não aceita segundo clique.
- Ação que apaga ou decide pede confirmação **citando o item** (`ConfirmDialog`); `confirm()` e `prompt()` do navegador não são usados.
- Aba, busca e filtro ficam no endereço, para voltar e recarregar sem perder.

## 9. Movimento

150 ms (cor e hover) · 200 ms (abrir e fechar) · 250 ms (painel lateral, teto). Curva única `ease-out`. `transition-colors` ou a propriedade certa, nunca `transition-all`. Tudo respeita "reduzir movimento".

## 10. Textos

pt-BR; só a primeira letra maiúscula em título, botão, aba e rótulo; verbo no botão ("Salvar rascunho"); plural de verdade, sem "item(ns)"; data `dd/MM/aaaa`, hora `HH:mm`, moeda `R$ 1.234,56`, porcentagem `12,5%`.

---

# Parte 2 — Próprio deste sistema

## 11. Cor

O que aparece na tela vem do preset `corporate` de `src/lib/theme-presets.ts`, que vence o `src/index.css`. Os 63 tokens comuns passam a ser iguais nos dois (hoje 57 divergem); `brand`, `destructive`, `success`, `warning` e `info` existem só no CSS. **A identidade não muda** — verde-escuro, turquesa e verde-limão continuam; o que muda é o tom usado em texto, para dar leitura.

| Papel (token) | Claro | Escuro | Contraste do texto no card (claro / escuro) | Etapa |
|---|---|---|---|---|
| `foreground` texto principal | sem mudança | sem mudança | 17,94 / passa | — |
| `muted-foreground` texto de apoio | `190 12% 38%` | sem mudança | 5,81 / 9,32 | E008, E064 |
| `brand` ação principal (turquesa) | `175 100% 24%` | sem mudança | 5,20 / 8,69 | E093 |
| `primary` identidade (verde-escuro) | sem mudança | `190 40% 75%`, letra `190 100% 9%` | 12,88 / ≥ 7 | E065 |
| `ring` anel de foco | sem mudança | `175 90% 42%` | 12,88 / 8,69 | E066 |
| `accent` passagem do mouse | neutro `190 14% 92%` | neutro `240 5% 16%` | — | E067 |
| `destructive` erro | `0 74% 40%` | `0 84% 72%`, letra `0 60% 10%` | 6,89 / 6,72 | E068 |
| `success` sucesso | `155 72% 24%` | fundo igual, letra `190 100% 9%` | 6,69 / 7,33 | E069 |
| `warning` aviso | fundo igual; texto `32 95% 26%` | texto `44 100% 55%` | 7,43 / 10,92 | E070 |
| `orange` item ativo do menu (turquesa) | `175 100% 22%` | `175 90% 42%`, letra `190 100% 9%` | 5,96 / 8,69 | E071 |
| `info` informação | sem mudança nesta rodada: só como fundo e ícone, com texto `foreground` | idem | 2,53 / 7,42 — **não usar como texto no claro** | backlog |
| `input` borda de campo | sem mudança nesta rodada | idem | 1,24 / 1,11 — **abaixo de 3:1** | backlog |

Valores em HSL. Os do texto principal, `brand` e `info` vêm da medição; os demais foram calculados com a mesma fórmula e, no ensaio das etapas E059 a E079 em cópia do código, os textos reprovados no escuro caíram de 3.008 para cerca de 368 em 44 telas (medição própria do ensaio; não se compara com a AUDITORIA, que mediu 40 rotas).

Regras: em tela só entram tokens semânticos; estado nunca só por cor (cor + ícone ou texto); texto ≥ 4,5:1, texto grande, ícone e borda de controle ≥ 3:1. Verde-limão (`sicoob-green`) só como detalhe gráfico: nunca fundo de letra branca (1,73:1) nem cor de texto no claro. Hex permitido apenas em PDF, cor física de produto (Pantone, fornecedor) e marca de terceiros.

## 12. Vocabulário

| Conceito | Termo único | Não usar |
|---|---|---|
| Documento de preço | **orçamento** (dentro do sistema); **proposta** só no documento enviado ao cliente | cotação |
| Unidade que compra | **posto de atendimento (PA)** | posto, ponto, agência |
| Entidade Sicoob acima do PA | **Singular**; "cooperativa" só para parceira | — |
| Segunda aprovação | **Diretoria** | alçada superior, board |
| Dizer não | **Recusar** | rejeitar, reprovar |
| Tela de indicadores | **Painel** | dashboard |
| Conjunto pronto | **modelo** | template |
| Dinheiro do PA | **verba** | budget, orçamento do PA |

Nomes de ferramenta da casa (Magic Up, Match, Flow) ficam como estão.

---

# Tabela de migração: valor atual → token

| Hoje | Usos | Vira |
|---|---|---|
| **Texto** | | |
| `text-[6px]`, `[8px]`, `[9px]`, `[10px]`, `[10.5px]`, `[11px]`, `[11.5px]` | 2.223 | `text-caption` (12) |
| `text-[12px]`, `text-[0.8rem]`, `text-xs` | 3.475 | `text-caption` (12) |
| `text-[13px]`, `[15px]`, `[0.875rem]`, `[0.975rem]`, `text-sm` | 2.327 | `text-body` (14) |
| `text-base` em título de card | 256 (todos os usos) | `text-card-title` (16) |
| `text-lg` | 288 | `text-section-title` (18) |
| `text-xl` | 95 | `text-section-title` (18) em título; `text-metric` (24) em número |
| `text-2xl` | 265 | `text-page-title` em h1; `text-metric` em número |
| `text-3xl` a `text-7xl` em tela de trabalho | 132 lugares com 30 px ou mais (inclui título sem classe) | `text-page-title` ou `text-metric` (24) |
| `text-3xl` a `text-7xl` em vitrine | o restante | `text-display` |
| `<h1>` a `<h4>` sem classe (regra global de 24 a 48 px) | 54 | 24 / 18 / 16 / 14 fixos |
| pesos 450, 550, 650, 750 (regra global, tema claro) | 98,7% dos textos medidos | 400, 500, 600, 700 |
| `font-extrabold`, `font-black` | 6 | `font-bold` |
| `font-mono` em número e rótulo | ao menos 109 | fonte de interface + `tabular-nums` |
| **Espaço** | | |
| `0.5` fora de etiqueta | parte dos 909 | `1` (4) ou 0 |
| `1.5` (6 px) | 1.698 | `2` (8) |
| `2.5` (10 px) | 394 | `3` (12) em recuo; `2` (8) em vão |
| `3.5` (14 px) | 20 | `4` (16) |
| `5` (20 px) | 189 | `4` (16) ou `6` (24) |
| `7`, `9`, `10`, `11`, `14`, `20`, `28` | 218 | degrau vizinho da escala (exceção: recuo de campo com ícone) |
| recuo de página repetido na tela | 138 raízes | remover (fica só o do MainLayout) |
| `max-w-[1920px]`, `[1500px]`, `[1600px]`, `container`, `4xl` a `7xl` em raiz de página | 165 raízes | `max-w-page` |
| **Forma** | | |
| `rounded` (4 px) | 421 | `rounded-sm` (4) |
| `rounded-sm` (10 px hoje) | 37 | `rounded-sm` (4) |
| `rounded-xl`, `2xl`, `3xl`, `[28px]`, `[2rem]` | 658 | `rounded-lg` (14) |
| `shadow-xl`, `shadow-2xl` | 87 | `shadow-lg` |
| `shadow-glow*` e sombra colorida entre colchetes | 47 + 69 | sem brilho: `shadow-sm` ou nenhuma |
| `z-50` em janela, menu e dica | 61 | `z-modal`, `z-dropdown`, `z-tooltip` conforme a peça |
| `z-[60]` a `z-[9999]` | 25 | camada nomeada equivalente |
| `transition-all` | 522 | `transition-colors` ou a propriedade certa |
| `duration-300`, `500`, `700`, `1000` | 194 | `duration-200` (abrir e fechar) ou `250` ms (painel) |
| **Controles** | | |
| `<Button>` padrão (sai com 44 px) | 1.002 de 3.080 botões medidos | 40 no mouse, 44 no toque |
| `h-7`, `h-8` escritos à mão em `<Button>` (o `min-h` anula) | 602 pedidos em 300 arquivos | `size="xs"` ou `size="icon-sm"` (32) |
| `TableHead h-12` + `TableCell p-4` | linha de 77 px em 13 de 36 telas | `h-10` + `px-3 py-2` (37 a 49 px) |
| 12 variantes de botão | 6 delas somam 15 usos em 2.048 | `default`, `outline`, `secondary`, `ghost`, `destructive`, `link` |
| **Cor** | | |
| `amber-*`, `yellow-*` | 344 | `warning` |
| `emerald-*`, `green-*` | 372 | `success` |
| `red-*`, `rose-*` | 110 | `destructive` |
| `blue-*`, `sky-*`, `cyan-*` | 121 | `info` |
| `violet`, `indigo`, `purple`, `fuchsia`, `pink` | 196 | `primary` |
| `zinc-*`, `slate-*`, `gray-*` | 79 | `muted`, `muted-foreground`, `border` |
| `#003641` | 76 | `primary` (fundo) ou `foreground` (texto) |
| `#4D6869` | 32 | `muted-foreground` |
| `#007A70`, `#005E55` | 43 | `brand` |
| `#D9E7E5`, `#D6E4E2` | 12 | `border` |
| `#E3F5F2`, `#F0F7F6` | 12 | `brand/10` |
| `text-muted-foreground` com opacidade (`/20` a `/90`) | 263 | `text-muted-foreground` sem opacidade |
| **Formato** | | |
| 81 formatadores de moeda próprios em 80 arquivos | — | `formatCurrency` de `src/lib/format.ts` |
| 31 formatos de data | 203 | `dd/MM/aaaa`, `dd/MM/aaaa HH:mm`, `dd/MM`, `HH:mm` |
