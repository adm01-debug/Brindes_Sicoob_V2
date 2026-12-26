# 🎁 Brindes Sicoob V2 — Portal corporativo de brindes

> Sistema completo de catálogo, orçamentos, simulação de preços e inteligência comercial para vendedores de brindes promocionais.

[![Stack](https://img.shields.io/badge/Stack-React%2018%20%2B%20TypeScript%205%20%2B%20Supabase-blue)]()
[![Build](https://img.shields.io/badge/Build-Vite%205-purple)]()
[![Design](https://img.shields.io/badge/UI-Tailwind%20CSS%20%2B%20shadcn%2Fui-cyan)]()

---

## 📋 Sumário

- [🛡️ Relatório de Auditoria](#-relatório-de-auditoria)
- [🎯 Visão Geral](#-visão-geral)
- [🛠 Stack Tecnológico](#-stack-tecnológico)
- [🏗 Arquitetura](#-arquitetura)
- [🚀 Setup Local](#-setup-local)
- [📁 Estrutura de Pastas](#-estrutura-de-pastas)
- [📦 Módulos Principais](#-módulos-principais)
- [🔐 Autenticação e Autorização](#-autenticação-e-autorização)
- [🗄 Banco de Dados](#-banco-de-dados)
- [⚡ Edge Functions](#-edge-functions)
- [🔌 Integrações](#-integrações)
- [📝 Convenções de Código](#-convenções-de-código)
- [🚢 Deploy](#-deploy)
- [🔧 Troubleshooting](#-troubleshooting)

---

## 🛡️ Relatório de Auditoria

O sistema está em construção e passa por auditorias de segurança, banco,
contratos e experiência. O relatório consolidado mais recente é:

- 📄 **[Execução e preflight do banco canônico — 01/10/2026](./docs/execucao/execucao-plano-2026-10-01.md)** — correções consolidadas, testes do candidato e consulta administrativa atual do Supabase.

- 📄 **[Revisão das 150 etapas e dos workflows — 01/10/2026](./docs/execucao/revisao-do-plano-2026-10-01.md)** — implementação atual, falha de autorização reproduzida e limites de validação do banco.

- 📄 **[Revisão dos planos — 27/09/2026](./docs/execucao/revisao-do-plano-2026-09-27.md)** — avanços em main, lacunas reproduzidas e limites de implantação.

- 📄 **[Auditoria de validação — 22/09/2026](./docs/auditoria-validacao-2026-09-22.md)**

---

## 🎯 Visão Geral

**Brindes Sicoob V2** é um portal B2B para cooperativas, gestores e compradores
do Sicoob que integra:

- **Catálogo** com 6.100+ produtos, filtros avançados e infinite scroll virtualizado
- **Simulador de Preços** com cálculo de personalização (gravação, serigrafia, etc.)
- **Criador de Orçamentos** com versionamento e aprovação do cliente
- **Flow — Assistente IA** para recomendação de produtos e propostas comerciais
- **Montador de Kits** com preview visual e exportação PDF
- **Gerador de Mockups** com IA generativa
- **Dashboard BI** com métricas de vendas e análise de tendências
- **Agente de Voz** com reconhecimento por fala e TTS

---

## 🛠 Stack Tecnológico

| Camada | Tecnologia |
|---|---|
| **Frontend** | React 18, TypeScript 5, Vite 6 |
| **Estilização** | Tailwind CSS 3, shadcn/ui, Framer Motion |
| **Estado** | TanStack Query (server state), Zustand (client state) |
| **Backend** | Supabase (Auth, DB, Storage, Edge Functions) |
| **Banco Externo** | PostgreSQL via Edge Function bridge (Promobrind) |
| **IA** | Lovable AI Gateway (Gemini, GPT-5) |
| **Integrações** | CRM nativo (Supabase), n8n automações, ElevenLabs TTS |
| **Testes** | Vitest, Testing Library |

---

## 🏗 Arquitetura

```
┌─────────────────────────────────────────────────┐
│                   Frontend (SPA)                 │
│  React 18 + TypeScript + TanStack Query          │
├─────────────────────────────────────────────────┤
│              Supabase Edge Functions             │
│  expert-chat │ external-db-bridge │ mockup-gen   │
├──────────┬──────────┬───────────────────────────┤
│ Supabase │ External │ Integrações               │
│ Database │ DB (PG)  │ CRM nativo · n8n · ElevenLabs│
└──────────┴──────────┴───────────────────────────┘
```

### Padrões Arquiteturais

- **Feature-based** — código organizado por funcionalidade, não por tipo
- **Hooks como camada de lógica** — separação clara entre UI e lógica de negócio
- **Edge Functions como BFF** — backend leve para integrações e AI
- **Schema-first** — tipos gerados automaticamente do banco (`supabase gen types`)

---

## 🚀 Setup Local

### Pré-requisitos

- Node.js `>=24 <25` (faixa definida em `package.json`)
- npm

### Instalação

```bash
# Clone o repositório
git clone <repo-url>
cd Brindes_Sicoob_V2

# Instale exatamente as dependências registradas no lockfile
npm ci

# Configure as variáveis de ambiente necessárias para o seu ambiente.
# Nunca reutilize credenciais de produção em desenvolvimento ou testes.

# Rode o servidor de desenvolvimento
npm run dev
```

### Comandos Disponíveis

| Comando | Descrição |
|---|---|
| `npm run dev` | Servidor de desenvolvimento (porta 8080) |
| `npm run build` | Build de produção |
| `npm run preview` | Preview do build |
| `npm run typecheck` | TypeScript completo: projetos da aplicação e Node |
| `npm run typecheck:baseline` | Gate contra o baseline de TypeScript; não substitui a checagem completa |
| `npm run lint:baseline` | Gate de lint que impede regressões em relação ao baseline |
| `npm test` | Suíte Vitest completa |
| `npm run test:scenarios` | Cenários de integração em Node |
| `npm run test:coverage` | Testes com relatório de cobertura |

---

## 📁 Estrutura de Pastas

```
src/
├── assets/           # Imagens e assets estáticos
├── components/       # Componentes React organizados por feature
│   ├── admin/        # Painel administrativo (produtos, BI, cadastros)
│   ├── catalog/      # Catálogo de produtos (grid, lista, tabela)
│   ├── compare/      # Comparador de produtos
│   ├── errors/       # Error boundaries (global + rota)
│   ├── expert/       # Flow — Assistente IA (chat, filtros)
│   │   └── chat/     # Componentes do chat (Header, MessageList, InputBar)
│   ├── filters/      # Sistema de filtros avançados
│   ├── kit-builder/  # Montador de kits customizados
│   ├── layout/       # Layout principal, sidebar, header
│   ├── mockup/       # Gerador de mockups com IA
│   ├── orders/       # Gestão de pedidos
│   ├── products/     # Cards, quick view, detalhes de produto
│   ├── quotes/       # Criador de orçamentos + aprovação
│   ├── search/       # Busca global (Command Palette)
│   ├── seo/          # Meta tags e SEO
│   ├── simulator/    # Simulador de preços de personalização
│   ├── ui/           # Componentes base (shadcn/ui)
│   └── voice/        # Agente de voz (orb, overlay)
├── contexts/         # React Contexts (Auth, etc.)
├── hooks/            # Custom hooks (dados, filtros, estado)
├── integrations/     # Supabase client e tipos (auto-gerados)
├── lib/              # Utilitários, serviços, helpers
│   ├── external-db/  # Bridge para banco externo
│   ├── logger.ts     # Logger estruturado
│   └── personalization/ # Engine de cálculo de personalização
├── pages/            # Páginas/rotas da aplicação
├── stores/           # Zustand stores
└── types/            # Tipos TypeScript globais

supabase/
├── config.toml       # Configuração do projeto Supabase
├── functions/        # 106 Edge Functions com entrypoint
│   ├── _shared/      # Utilitários compartilhados (CORS, auth, validação)
│   ├── expert-chat/  # Assistente IA
│   ├── external-db-bridge/ # Bridge para banco externo
│   └── ...
└── migrations/       # 534 migrations SQL versionadas
```

---

## 📦 Módulos Principais

### 1. Catálogo (`/` e `/filtros`)
- Grid virtualizado com 20k+ itens renderizados eficientemente
- 3 layouts: Grade, Lista, Tabela — com paridade funcional total
- Filtros: categoria, material, cor, preço, fornecedor, técnica, público-alvo
- Seleção em lote para comparação e orçamentos
- Deep linking completo (gênero, tamanhos, cores, views)

### 2. Simulador de Preços (`/simulador`)
- Wizard de 4 etapas: Local → Grupo → Variação → Configuração
- Cálculo de personalização com faixas de quantidade
- Comparação visual entre técnicas e fornecedores
- Persistência de rascunhos no banco

### 3. Criador de Orçamentos (`/orcamentos/novo`)
- Stepper animado de 6 etapas com micro-interações
- Versionamento de orçamentos com histórico completo
- Aprovação do cliente via link público com token único
- Exportação PDF profissional

### 4. Flow — Assistente IA
- Chat com streaming (SSE) e Markdown renderizado
- Filtros de produto integrados ao contexto da conversa
- Modo CRM: análise de cliente, propostas personalizadas
- TTS (Text-to-Speech) e entrada por voz
- Histórico de conversas com busca e filtro por data

### 5. Montador de Kits (`/montar-kit`)
- Drag-and-drop de produtos
- Preview visual do kit com cálculo de volume
- Estimativa de frete (SEDEX/PAC)
- Compartilhamento via link público

### 6. Dashboard BI (`/bi`)
- Métricas de vendas em tempo real (Recharts)
- Análise de tendências e sazonalidade
- Top produtos, categorias e fornecedores
- Exportação de relatórios

---

## 🔐 Autenticação e Autorização

### Auth
- Supabase Auth com email/senha e verificação obrigatória
- Google OAuth como login social
- Refresh automático de tokens via `AuthContext`
- Sign-up desativado (plataforma fechada/convite)
- Proteção HIBP e restrição por IP/Geolocalização

### RBAC
- 3 papéis: `admin`, `manager`, `vendedor`
- Tabela `user_roles` com enum `app_role`
- Função `has_role()` (SECURITY DEFINER) para queries sem recursão RLS
- Tabela `role_permissions` para permissões granulares
- `AdminRoute` wrapper para proteção de rotas sensíveis

### RLS
- RLS é auditada por gates estáticos e remotos; a comprovação do ambiente exige credenciais administrativas e execução verde do workflow de compliance
- Policies baseadas em `auth.uid()` e `has_role()`
- **Isolamento efetivo é por cooperativa** (e pelo posto de atendimento dentro dela): `current_user_cooperativa_id()` resolve o tenant do usuário e as policies de pedido, arte, aprovação, verba e entrega filtram por ela. A prova cruzada entre duas cooperativas roda em `scripts/qa/simular-rls-cruzada-sicoob.py`.
- `organization_id` existe em `quotes`, `orders` e `order_items` (coluna **anulável**, `REFERENCES organizations`), mas **não** é o eixo de isolamento — é legado da promessa original de multi-tenancy, que não foi adotada. Não use essa coluna para autorizar acesso.

---

## 🗄 Banco de Dados

### Supabase (Interno)
- 35+ tabelas com RLS completo
- 534 migrations versionadas; o ledger remoto deve ser confrontado antes de qualquer deploy
- Tipos gerados automaticamente (`supabase gen types`)
- Connection pooling via Supabase pooler

### Banco Externo (Promobrind)
- Acesso via Edge Function `external-db-bridge`
- Cache em memória com TTL de 10 minutos
- Fallback progressivo para resiliência
- Retry com backoff exponencial

---

## ⚡ Edge Functions

104 Edge Functions com entrypoint, classificadas no manifesto de autorização:

| Categoria | Funções |
|---|---|
| **IA** | `expert-chat`, `generate-ad-image`, `generate-mockup-*` |
| **Dados** | `external-db-bridge`, `fetch-product-details` |
| **Auth** | `verify-email`, `rate-limit-check` |
| **Integrações** | `webhook-dispatcher`, `crm-db-bridge` |
| **Utilitários** | `generate-pdf`, `send-email`, `tts-*` |

### Padrões
- CORS com allowlist restritiva (`_shared/cors.ts`)
- Autenticação via JWT (`authenticateRequest()`)
- Validação de input com Zod (`_shared/validate.ts`)
- Error handling estruturado com try/catch

---

## 🔌 Integrações

| Sistema | Uso | Protocolo |
|---|---|---|
| **CRM nativo** | Contatos, empresas e deals em `crm_companies`/`crm_deals` (substitui o Bitrix24 — ADR-0011) | Supabase RPC |
| **n8n** | Automações (webhooks, emails) | Webhooks |
| **ElevenLabs** | Text-to-Speech no Agente de Voz | WebSocket |
| **Lovable AI** | Chat IA, geração de imagens | API Gateway |

---

## 📝 Convenções de Código

### TypeScript
- `strict: true` está configurado; o repositório ainda controla dívida histórica por baseline e bloqueia novas regressões
- Zero `any` (exceto em type guards justificados)
- Return types explícitos em funções públicas
- Validação runtime com Zod nas Edge Functions

### Componentes
- `forwardRef` obrigatório em componentes de UI reutilizáveis
- Hooks como camada de lógica (não lógica em JSX)
- Máximo ~200 linhas por arquivo (extrair sub-componentes)
- Semantic tokens do design system (nunca cores hardcoded)

### Logging
- `logger.info/warn/error` (nunca `console.log` em produção)
- Logs estruturados com contexto

---

## 🚢 Deploy

### Quem é produção

A **única** origem de produção deste repositório é o projeto Vercel `brindes-sicoob-v2`
(team `juca1`): `https://brindes-sicoob-v2.vercel.app`. Nenhum outro domínio publica esta base de
código — `promogifts.com.br` pertence a outro produto e não está ligado a este repositório.
`tests/scenarios/producao-publicada.mjs` consulta essa URL a cada execução de
`npm run test:scenarios` e falha quando a raiz deixa de responder 200 ou deixa de entregar a CSP
do `vercel.json`, então a declaração acima não apodrece em silêncio.

O publicador oficial do frontend é o **Vercel** (decisão de 08/11/2026 — ver `docs/DEPLOYMENT.md`):

1. Merge em `main` → build automático via Vite → deploy em produção. O Vercel **não** espera a
   execução do CI terminar; o gate praticável é `.github/workflows/pipeline-entrega.yml`, cujo job
   `dry-run` precisa passar em `pull_request` antes do merge.
2. Preview automático por PR.
3. Edge Functions **não** são automáticas: só via `.github/workflows/deploy-sicoob-functions.yml` ou
   `pipeline-entrega.yml`, sobre a allowlist de `scripts/ci/verify-supabase-functions-published.mjs`
   (101 funções) — ver `docs/DEPLOYMENT.md` > "Publicar Edge Functions Sicoob".

### URLs
- **Produção**: `https://brindes-sicoob-v2.vercel.app`
- **Preview**: `https://brindes-sicoob-v2-<hash>-juca1.vercel.app` (por PR)

---

## 🔧 Troubleshooting

| Problema | Causa | Solução |
|---|---|---|
| "Failed to fetch dynamically imported module" | Cache do browser com chunks antigos | `EnhancedErrorBoundary` faz auto-recovery. Se persistir, Ctrl+Shift+R |
| Produtos não carregam | Limite de 1000 rows ou timeout do banco externo | Verificar paginação e status do `external-db-bridge` |
| "new row violates row-level security" | Usuário não autenticado ou sem permissão | Verificar token JWT e policies RLS |
| Edge Function timeout | Queries pesadas ou API externa lenta | Verificar logs da função |
| Tela branca após deploy | Chunk loading error | Limpar cache do navegador e recarregar |

---

## 📊 Métricas do Projeto

| Métrica | Valor |
|---|---|
| Arquivos TypeScript | ~907 |
| Linhas de código | ~180.000 |
| Edge Functions com entrypoint | 104 |
| Migrations SQL | 529 |
| RLS | gate automatizado; validação remota ainda depende de personas e credenciais |
| Testes | 381 arquivos Vitest + cenários Node e simulações PostgreSQL |
| TypeScript sem regressão | ✅ baseline controlado; dívida existente documentada |

---

## 📜 Licença

Projeto proprietário — todos os direitos reservados.

---

**Portal Brindes Sicoob V2 — em construção.**
