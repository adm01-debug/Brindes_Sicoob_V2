import '@testing-library/jest-dom';
import { expect, afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import { toHaveNoViolations } from 'jest-axe';

expect.extend(toHaveNoViolations);

// Define globally needed variables for backend client tests.
type TestRuntimeGlobal = typeof globalThis & {
  __PORTAL_SICOOB_RUNTIME_CONFIG__?: {
    url: string;
    publishableKey: string;
  };
};

(globalThis as TestRuntimeGlobal).__PORTAL_SICOOB_RUNTIME_CONFIG__ = {
  url: 'https://mock.supabase.co',
  publishableKey: 'mock-key',
};

// jsdom does not implement ResizeObserver, which cmdk/Radix components rely on.
if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class TestResizeObserver implements ResizeObserver {
    observe(_target: Element, _options?: ResizeObserverOptions): void {}
    unobserve(_target: Element): void {}
    disconnect() {}
  };
}

// jsdom does not implement IntersectionObserver, which ProductSectionNav (and any
// scroll-spy navigation) relies on. Sem este stub, montar a página do produto num
// teste jsdom estoura `ReferenceError: IntersectionObserver is not defined`.
if (typeof globalThis.IntersectionObserver === 'undefined') {
  globalThis.IntersectionObserver = class TestIntersectionObserver implements IntersectionObserver {
    readonly root: Element | Document | null = null;
    readonly rootMargin: string = '';
    readonly thresholds: ReadonlyArray<number> = [];
    observe(_target: Element): void {}
    unobserve(_target: Element): void {}
    disconnect(): void {}
    takeRecords(): IntersectionObserverEntry[] {
      return [];
    }
  };
}

// jsdom does not implement Element.prototype.scrollIntoView; a navegação por seções
// chama-o ao mudar a aba ativa e o teste estourava `scrollIntoView is not a function`.
if (typeof Element !== 'undefined' && typeof Element.prototype.scrollIntoView !== 'function') {
  Element.prototype.scrollIntoView = function scrollIntoViewStub(): void {};
}

afterEach(() => {
  cleanup();
});
