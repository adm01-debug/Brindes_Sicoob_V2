import { lazyWithRetry } from "@/lib/lazyWithRetry";
import { defineRoute } from "@/lib/router-utils";

/**
 * Rotas de Ferramentas e Utilitários - Portal Sicoob
 * Refatoradas para excelência técnica 10/10
 */
export const toolRoutes = [
  defineRoute({
    path: "/ajuda",
    component: lazyWithRetry(() => import("@/pages/HelpCenterPage")),
  }),
  // Destino do item "Instalar App" do menu mobile (Header.tsx:118, quando o
  // navegador oferece a instalação do PWA). A página existia e o item de menu
  // também, mas a rota nunca foi registrada: o toque caía no NotFound.
  defineRoute({
    path: "/instalar",
    component: lazyWithRetry(() => import("@/pages/PWAInstallPage")),
  }),
  defineRoute({ 
    path: "/mockup-generator", 
    component: lazyWithRetry(() => import("@/pages/MockupGenerator")) 
  }),
  defineRoute({ 
    path: "/magic-up", 
    component: lazyWithRetry(() => import("@/pages/MagicUp")) 
  }),
  defineRoute({ 
    path: "/match", 
    component: lazyWithRetry(() => import("@/pages/ProductMatchPage")) 
  }),
  defineRoute({ 
    path: "/montar-kit", 
    component: lazyWithRetry(() => import("@/pages/KitBuilderPage")) 
  }),
  defineRoute({ 
    path: "/simulador", 
    component: lazyWithRetry(() => import("@/pages/SimuladorWizard")) 
  }),
  defineRoute({ 
    path: "/simulador-precos", 
    component: lazyWithRetry(() => import("@/pages/PriceSimulatorPage")) 
  }),
  defineRoute({ 
    path: "/busca-preco", 
    component: lazyWithRetry(() => import("@/pages/AdvancedPriceSearchPage")) 
  }),
  defineRoute({
    path: '/simulador-personalizacao',
    component: lazyWithRetry(() => import('@/pages/PersonalizationSimulator')),
  }),
  defineRoute({
    path: '/busca-avancada',
    component: lazyWithRetry(() => import('@/pages/AdvancedSearchPage')),
  }),
] as const;
