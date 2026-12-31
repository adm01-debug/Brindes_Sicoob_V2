import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'path';
import { componentTagger } from "lovable-tagger";
import { visualizer } from "rollup-plugin-visualizer";
import { resolveBuildVersion } from "./scripts/release/build-version.mjs";
/**
 * PLA-T039: grava no artefato servido de qual commit ele saiu.
 *
 * Sem isto, nada em `dist/` identifica o build: não dá para afirmar qual versão
 * do portal o cliente está usando, nem contra qual SHA uma evidência de deploy
 * foi colhida — banco novo com tela antiga passa sem ser detectado.
 *
 * Expõe dois caminhos de verificação, ambos checáveis de fora com um GET:
 *   - `/version.json`, para script e CI;
 *   - `<meta name="build-sha">` no HTML, para quem está com a página aberta.
 *
 * SHA de commit em repositório público não é segredo.
 */
function identidadeDoBuild() {
    const versao = resolveBuildVersion();
    return {
        name: "sicoob-identidade-do-build",
        transformIndexHtml() {
            return [
                { tag: "meta", attrs: { name: "build-sha", content: versao.sha }, injectTo: "head" },
                { tag: "meta", attrs: { name: "build-ref", content: versao.ref }, injectTo: "head" },
                { tag: "meta", attrs: { name: "build-time", content: versao.construidoEm }, injectTo: "head" },
            ];
        },
        generateBundle() {
            this.emitFile({
                type: "asset",
                fileName: "version.json",
                source: `${JSON.stringify(versao, null, 2)}\n`,
            });
        },
    };
}
/**
 * Vite Configuration - Production Ready
 *
 * @see https://vitejs.dev/config/
 */
export default defineConfig(({ mode }) => ({
    plugins: [
        react(),
        identidadeDoBuild(),
        mode === 'development' && componentTagger(),
        mode === 'production' && visualizer({
            filename: 'dist/stats.html',
            gzipSize: true,
            brotliSize: true,
            template: 'treemap',
        }),
    ].filter(Boolean),
    // A constante literal permite ao Rollup remover por completo as rotas e os
    // ativos demonstrativos do bundle normal. O workflow visual opt-in define
    // VITE_ENABLE_DEMO_PAGES=true e mantém as páginas disponíveis para QA.
    define: {
        __ENABLE_DEMO_PAGES__: JSON.stringify(mode === 'development' || process.env.VITE_ENABLE_DEMO_PAGES === 'true'),
    },
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src'),
            // trim-canvas@0.1.2 nao declara `module`/`exports`: o Vite resolvia o
            // build UMD e o interop de import default devolvia `undefined`, entao
            // `getTrimmedCanvas()` do react-signature-canvas estourava
            // "(0, import_trim_canvas.default) is not a function" e NENHUMA
            // aprovacao/recusa de orcamento era registrada. O arquivo `index.es6`
            // e do proprio pacote e tem `export default` real.
            'trim-canvas': path.resolve(__dirname, './src/lib/vendor/trim-canvas.ts'),
        },
        // O layout híbrido npm/Deno cria links físicos distintos para os peers de
        // algumas dependências. Sem deduplicação, o bundle de produção pode conter
        // duas instâncias do React e quebrar hooks ao carregar o aplicativo interno.
        dedupe: ['react', 'react-dom'],
    },
    esbuild: {
        // Keep console.warn/error for diagnostics in production
        pure: mode === 'production' ? ['console.log', 'console.debug', 'console.info'] : [],
        drop: mode === 'production' ? ['debugger'] : [],
    },
    build: {
        outDir: 'dist',
        sourcemap: mode === 'production' ? false : true,
        minify: 'esbuild',
        target: 'esnext',
        chunkSizeWarningLimit: 600,
        reportCompressedSize: true,
        rollupOptions: {
            output: {
                manualChunks(id) {
                    // As páginas já usam imports dinâmicos. Forçar diretórios inteiros em
                    // chunks únicos reunia toda a administração em 1,5 MB e criava ciclos.
                    // O Rollup preserva agora os limites naturais de cada rota.
                    // Core React & Router (Shared vendor)
                    if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/') || id.includes('node_modules/scheduler/')) {
                        return 'core-vendor';
                    }
                    // O login precisa do cliente Supabase, mas não do TanStack Query usado
                    // no aplicativo interno. Mantê-los no mesmo chunk fazia a entrada
                    // pública baixar dezenas de KiB de código sem uso antes do LCP.
                    if (id.includes('node_modules/@supabase/') || id.includes('node_modules/supabase')) {
                        return 'supabase-vendor';
                    }
                    if (id.includes('node_modules/@tanstack/')) {
                        return 'query-vendor';
                    }
                    // Bibliotecas utilizadas apenas em rotas (PDF, gráficos, ícones,
                    // Radix, datas e animações) permanecem no particionamento natural
                    // do Rollup. Agrupá-las aqui promovia dependências privadas para a
                    // entrada pública e fazia o login baixar módulos que não utiliza.
                },
            },
        },
    },
    server: {
        port: 8080,
        host: "::",
        watch: {
            // Evidências geradas pelo Playwright não são código-fonte. Observá-las
            // causava recargas da página durante o próprio smoke.
            ignored: [
                '**/e2e-artifacts/**',
                '**/playwright-report/**',
                '**/test-results/**',
                '**/.lighthouseci/**',
                '**/bundle-stats/**',
            ],
        },
        headers: {
            'Cache-Control': 'no-store',
        },
    },
    preview: {
        port: 4173,
        host: true,
        headers: {
            'Cache-Control': 'no-store',
        },
    },
    optimizeDeps: {
        include: ['react', 'react-dom', 'react-router-dom'],
    },
}));
