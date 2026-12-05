/**
 * O logout tem de apagar do navegador o que é de um vendedor só.
 *
 * O caso que motivou o teste: `navigation-history` guarda até 20 títulos de
 * páginas visitadas — nomes de orçamentos, kits e clientes — e sobrevivia ao
 * logout, aparecendo para o próximo vendedor na mesma máquina.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SENSITIVE_LOCAL_STORAGE_KEYS,
  SENSITIVE_LOCAL_STORAGE_PREFIXES,
  clearSensitiveBrowserData,
} from '@/lib/auth/sensitive-browser-data';
import { useNavigationStore } from '@/stores/useNavigationStore';

describe('clearSensitiveBrowserData', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    useNavigationStore.setState({ history: [], direction: 'forward' });
  });

  it('apaga o histórico de navegação do armazenamento e do store', () => {
    useNavigationStore.getState().push({
      pathname: '/orcamentos/abc',
      search: '',
      title: 'Orçamento Cooperativa Sicoob Centro',
      timestamp: 1,
    });
    expect(localStorage.getItem('navigation-history')).toContain('Cooperativa Sicoob Centro');

    clearSensitiveBrowserData();

    expect(localStorage.getItem('navigation-history')).toBeNull();
    expect(useNavigationStore.getState().history).toEqual([]);
  });

  it('apaga todas as chaves por usuário e limpa a sessão', () => {
    SENSITIVE_LOCAL_STORAGE_KEYS.forEach((key) => localStorage.setItem(key, 'x'));
    localStorage.setItem('tema-preferido', 'escuro');
    sessionStorage.setItem('passo-do-tour', '3');

    clearSensitiveBrowserData();

    SENSITIVE_LOCAL_STORAGE_KEYS.forEach((key) => {
      expect(localStorage.getItem(key)).toBeNull();
    });
    expect(sessionStorage.getItem('passo-do-tour')).toBeNull();
    // Preferência que não identifica ninguém continua de pé.
    expect(localStorage.getItem('tema-preferido')).toBe('escuro');
  });

  it('não propaga erro quando o armazenamento está bloqueado', () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const original = Storage.prototype.removeItem;
    Storage.prototype.removeItem = () => {
      throw new Error('storage bloqueado');
    };

    expect(() => clearSensitiveBrowserData()).not.toThrow();
    expect(aviso).toHaveBeenCalled();

    Storage.prototype.removeItem = original;
    aviso.mockRestore();
  });

  /**
   * Chave dinâmica não cabe em lista estática: o autosave grava em
   * `autosave_quote:<escopo>:<id>`. O payload é o rascunho inteiro — cliente,
   * itens, preços — e ficava na máquina compartilhada para o vendedor seguinte.
   */
  it('apaga o rascunho de orçamento do autosave, que tem chave dinâmica', () => {
    const rascunho = JSON.stringify({
      cliente: 'Cooperativa Sicoob Centro',
      itens: [{ nome: 'Caneta', quantidade: 500, preco: 3.4 }],
    });
    localStorage.setItem('autosave_quote:coop-1:orc-abc', rascunho);
    localStorage.setItem('autosave_draft:coop-1:rascunho-xyz', rascunho);

    clearSensitiveBrowserData();

    expect(localStorage.getItem('autosave_quote:coop-1:orc-abc')).toBeNull();
    expect(localStorage.getItem('autosave_draft:coop-1:rascunho-xyz')).toBeNull();
  });

  it('apaga TODAS as chaves do prefixo, sem pular por reindexação', () => {
    // `localStorage.key(i)` reindexa a cada remoção: remover dentro do laço
    // pularia chaves. Com 6 rascunhos, o bug deixaria metade para trás.
    const chaves = Array.from({ length: 6 }, (_, i) => `autosave_quote:coop:orc-${i}`);
    chaves.forEach((k) => localStorage.setItem(k, '{}'));
    localStorage.setItem('tema-preferido', 'escuro');

    clearSensitiveBrowserData();

    chaves.forEach((k) => expect(localStorage.getItem(k)).toBeNull());
    expect(localStorage.getItem('tema-preferido')).toBe('escuro');
  });

  it('não apaga chave que só contém o prefixo no meio do nome', () => {
    localStorage.setItem('config_autosave_ativo', 'true');

    clearSensitiveBrowserData();

    expect(localStorage.getItem('config_autosave_ativo')).toBe('true');
  });

  it('o prefixo do autosave está declarado na lista de prefixos', () => {
    expect(SENSITIVE_LOCAL_STORAGE_PREFIXES).toContain('autosave_');
  });

  it('apaga o rascunho de mockup do ator anterior', () => {
    localStorage.setItem('mockup_draft_v1_uid-antigo_default', '{"clientName":"Loja X"}');

    clearSensitiveBrowserData();

    expect(localStorage.getItem('mockup_draft_v1_uid-antigo_default')).toBeNull();
  });

  it('apaga histórico de busca, sessão do simulador e ditados de voz', () => {
    localStorage.setItem('search-history:vendedor', '["Loja X"]');
    localStorage.setItem('simulator_wizard_session', '{"quantity":500}');
    localStorage.setItem('voice-command-history', '["abrir orçamento"]');
    localStorage.setItem('voice_command_history', '[]');
    localStorage.setItem('simulator_preferences', '{}');

    clearSensitiveBrowserData();

    expect(localStorage.getItem('search-history:vendedor')).toBeNull();
    expect(localStorage.getItem('simulator_wizard_session')).toBeNull();
    expect(localStorage.getItem('voice-command-history')).toBeNull();
    expect(localStorage.getItem('voice_command_history')).toBeNull();
    expect(localStorage.getItem('simulator_preferences')).toBeNull();
  });

  it('não apaga preferência de interface do navegador', () => {
    localStorage.setItem('theme', 'dark');
    localStorage.setItem('sidebar-open', '1');

    clearSensitiveBrowserData();

    expect(localStorage.getItem('theme')).toBe('dark');
    expect(localStorage.getItem('sidebar-open')).toBe('1');
  });
});
