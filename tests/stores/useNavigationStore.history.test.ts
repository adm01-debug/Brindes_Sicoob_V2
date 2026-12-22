import { beforeEach, describe, expect, it } from 'vitest';
import { useNavigationStore } from '@/stores/useNavigationStore';

type NavigationItem = ReturnType<typeof useNavigationStore.getState>['history'][number];

const item = (pathname: string, search = ''): NavigationItem => ({
  pathname,
  search,
  title: pathname,
  timestamp: 1_700_000_000_000,
});

describe('histórico de navegação', () => {
  beforeEach(() => {
    localStorage.clear();
    useNavigationStore.setState({ history: [], direction: 'forward' });
  });

  it('empilha a rota nova no topo e ignora duplicata consecutiva', () => {
    const { push } = useNavigationStore.getState();
    push(item('/pedidos'));
    push(item('/pedidos'));
    push(item('/pedidos', '?q=1'));
    push(item('/clientes'));

    const { history } = useNavigationStore.getState();
    expect(history.map(({ pathname, search }) => `${pathname}${search}`)).toEqual([
      '/clientes',
      '/pedidos?q=1',
      '/pedidos',
    ]);
  });

  it('limita o histórico a 20 entradas descartando as mais antigas', () => {
    const { push } = useNavigationStore.getState();
    for (let index = 0; index < 25; index += 1) push(item(`/rota-${index}`));

    const { history } = useNavigationStore.getState();
    expect(history).toHaveLength(20);
    expect(history[0]?.pathname).toBe('/rota-24');
    expect(history[19]?.pathname).toBe('/rota-5');
  });

  it('pop devolve o topo, remove a entrada e marca a direção para trás', () => {
    const { push, pop } = useNavigationStore.getState();
    push(item('/a'));
    push(item('/b'));

    expect(pop()).toMatchObject({ pathname: '/b' });
    expect(useNavigationStore.getState().history.map(({ pathname }) => pathname)).toEqual(['/a']);
    expect(useNavigationStore.getState().direction).toBe('backward');
    expect(pop()).toMatchObject({ pathname: '/a' });
    expect(pop()).toBeUndefined();
  });

  it('getPrevious aponta para a rota anterior ao topo', () => {
    const { push } = useNavigationStore.getState();
    push(item('/a'));
    expect(useNavigationStore.getState().getPrevious()).toBeUndefined();
    push(item('/b'));
    expect(useNavigationStore.getState().getPrevious()).toMatchObject({ pathname: '/a' });
  });

  it('clear zera o histórico e volta a direção para frente', () => {
    const { push, pop } = useNavigationStore.getState();
    push(item('/a'));
    push(item('/b'));
    pop();
    useNavigationStore.getState().clear();

    expect(useNavigationStore.getState().history).toEqual([]);
    expect(useNavigationStore.getState().direction).toBe('forward');
  });
});
