import { useCallback, useRef, useState } from "react";

interface OpcoesColunas {
  maximo: number;
  recuo?: number;
  vao?: number;
}

/** Limita as colunas escolhidas ao que cabe na largura do elemento medido. */
export function useColunasPorLargura({ maximo, recuo = 0, vao = 16 }: OpcoesColunas) {
  const [largura, setLargura] = useState(0);
  const observador = useRef<ResizeObserver | null>(null);
  const medirRef = useCallback((elemento: HTMLElement | null) => {
    observador.current?.disconnect();
    observador.current = null;
    if (!elemento || typeof ResizeObserver === "undefined") return;
    setLargura(elemento.clientWidth);
    observador.current = new ResizeObserver(() => setLargura(elemento.clientWidth));
    observador.current.observe(elemento);
  }, []);
  // 6 e 8 colunas são a grade densa pedida pela pessoa: aceita cartão menor.
  const minimo = maximo === 6 || maximo === 8 ? 160 : 220;
  const colunas = largura === 0
    ? maximo
    : Math.max(2, Math.min(maximo, Math.floor((largura - recuo + vao) / (minimo + vao))));
  return { medirRef, colunas };
}
