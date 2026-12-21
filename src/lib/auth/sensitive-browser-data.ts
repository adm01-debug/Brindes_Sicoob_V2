/**
 * Dado do usuário que o logout tem de apagar do navegador.
 *
 * Tudo aqui é por usuário e fica em `localStorage`, que sobrevive ao logout:
 * sem a limpeza, o próximo vendedor a entrar na mesma máquina vê o que o
 * anterior fez. `sessionStorage` é limpo inteiro porque nada nele precisa
 * sobreviver à sessão.
 */
import { useNavigationStore } from '@/stores/useNavigationStore';

/**
 * Prefixos de chave por usuário que o logout tem de varrer.
 *
 * Lista estática não alcança chave dinâmica. O autosave de orçamento grava em
 * `autosave_quote:<escopo>:<id>` e `autosave_draft:<escopo>:<id>`
 * (`src/components/quotes/QuoteAutoSave.tsx:255-260` monta a chave,
 * `src/hooks/useAutoSave.ts:36` grava com o prefixo `autosave_`), e o conteúdo
 * é o rascunho inteiro: cliente, itens e preços. Sem a varredura por prefixo,
 * esse dado comercial ficava no `localStorage` da máquina compartilhada para o
 * vendedor seguinte — exatamente o que o comentário acima diz que o logout tem
 * de impedir.
 *
 * A varredura é por prefixo porque o rascunho é chaveado por ATOR (usuário e
 * unidade), não por uma lista fixa. Chaves por ator que caem aqui:
 *
 * - `mockup_draft_v1_<userId>_<draftKey>` — cliente, produto, técnica e áreas
 *   de personalização (`src/hooks/useMockupDraft.ts:36`).
 * - `search-history:<escopo>` — termos buscados, com nomes de cliente
 *   (`src/hooks/useSearch.ts:9`).
 * - `simulator_wizard_session` — produto, quantidade e personalizações do
 *   simulador (`src/hooks/simulator/useWizardPersistence.ts:7`).
 * - `voice-command-history` / `voice_command_history` — ditados do vendedor.
 * - `simulator_preferences` — preferências de apuração.
 *
 * Sem eles, o vendedor seguinte na mesma máquina lê o que o anterior estava
 * orçando antes de qualquer clique.
 */
export const SENSITIVE_LOCAL_STORAGE_PREFIXES = [
  'autosave_',
  'mockup_draft_v1_',
  'search-history',
  'simulator_wizard_session',
  'voice-command-history',
  'voice_command_history',
  'simulator_preferences',
  // VAR-158: fila de reenvio do sync_quote_to_crm (CRM nativo). Um usuário não
  // pode reenviar o orçamento de outro na mesma aba.
  'sicoob:quote-crm-sync-queue',
  // VAR-159: cache do diretorio de empresas do seletor. Expoe razao social e
  // CNPJ de clientes da base para quem abrir a mesma maquina depois.
  'sicoob:crm-companies-selector-cache',
] as const;

export const SENSITIVE_LOCAL_STORAGE_KEYS = [
  'product-favorites',
  'product-comparison',
  'recently-viewed-products',
  'duplicate_product',
  // Histórico de navegação: guarda até 20 entradas com o TÍTULO da página
  // visitada (useNavigationStore), ou seja, nomes de orçamentos, de kits e de
  // clientes. Ficava para trás no logout e aparecia para o vendedor seguinte.
  'navigation-history',
] as const;

export function clearSensitiveBrowserData(): void {
  try {
    sessionStorage.clear();
    // O store vem primeiro: remover a chave não esvazia o que já está hidratado
    // nesta aba — o menu de histórico continuaria mostrando as páginas do
    // usuário anterior até alguém recarregar. E `clear()` regrava a chave pelo
    // middleware de persistência, então ele tem de rodar ANTES do removeItem,
    // senão a chave volta.
    useNavigationStore.getState().clear();
    SENSITIVE_LOCAL_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
    // Varredura por prefixo, para as chaves que não cabem em lista estática.
    // Coleta antes de remover: `localStorage.key(i)` reindexa a cada remoção, e
    // remover dentro do laço pularia chaves.
    const porPrefixo: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && SENSITIVE_LOCAL_STORAGE_PREFIXES.some((p) => key.startsWith(p))) {
        porPrefixo.push(key);
      }
    }
    porPrefixo.forEach((key) => localStorage.removeItem(key));
  } catch (error) {
    console.warn('Falha ao limpar armazenamento local no logout', error);
  }
}
