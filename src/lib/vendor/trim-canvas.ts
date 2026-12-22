/**
 * Reimplementacao do `trim-canvas@0.1.2` (dependencia do
 * `react-signature-canvas`).
 *
 * O pacote publicado nao declara `module`/`exports` e o unico artefato ESM
 * (`index.es6`) tem extensao que o esbuild nao carrega. Com o build UMD, o
 * import default do Vite cai em `undefined` e `getTrimmedCanvas()` estourava
 * "(0, import_trim_canvas.default) is not a function" — nenhuma aprovacao ou
 * recusa de orcamento era registrada (QuoteSignaturePad.tsx:55).
 *
 * Algoritmo reproduzido de trim-canvas/index.es6 (MIT), mesmas funcoes:
 * recorta a area nao transparente do canvas e devolve o proprio canvas.
 */

type Pixels = Uint8ClampedArray;

function getAlpha(x: number, y: number, imgWidth: number, imgData: Pixels): number {
  return imgData[(imgWidth * y + x) * 4 + 3] ?? 0;
}

function scanY(fromTop: boolean, imgWidth: number, imgHeight: number, imgData: Pixels): number | null {
  const offset = fromTop ? 1 : -1;
  const firstCol = fromTop ? 0 : imgHeight - 1;
  for (let y = firstCol; fromTop ? y < imgHeight : y > -1; y += offset) {
    for (let x = 0; x < imgWidth; x++) {
      if (getAlpha(x, y, imgWidth, imgData)) return y;
    }
  }
  return null;
}

function scanX(fromLeft: boolean, imgWidth: number, imgHeight: number, imgData: Pixels): number | null {
  const offset = fromLeft ? 1 : -1;
  const firstRow = fromLeft ? 0 : imgWidth - 1;
  for (let x = firstRow; fromLeft ? x < imgWidth : x > -1; x += offset) {
    for (let y = 0; y < imgHeight; y++) {
      if (getAlpha(x, y, imgWidth, imgData)) return x;
    }
  }
  return null;
}

export default function trimCanvas(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const context = canvas.getContext('2d');
  if (!context) return canvas;

  const imgWidth = canvas.width;
  const imgHeight = canvas.height;
  const imgData = context.getImageData(0, 0, imgWidth, imgHeight).data;

  const cropTop = scanY(true, imgWidth, imgHeight, imgData);
  const cropBottom = scanY(false, imgWidth, imgHeight, imgData);
  const cropLeft = scanX(true, imgWidth, imgHeight, imgData);
  const cropRight = scanX(false, imgWidth, imgHeight, imgData);

  // Quadro em branco: nada a recortar (o original devolveria width NaN).
  if (cropTop === null || cropBottom === null || cropLeft === null || cropRight === null) {
    return canvas;
  }

  const cropXDiff = cropRight - cropLeft + 1;
  const cropYDiff = cropBottom - cropTop + 1;

  const trimmedData = context.getImageData(cropLeft, cropTop, cropXDiff, cropYDiff);

  canvas.width = cropXDiff;
  canvas.height = cropYDiff;
  context.clearRect(0, 0, cropXDiff, cropYDiff);
  context.putImageData(trimmedData, 0, 0);
  return canvas;
}