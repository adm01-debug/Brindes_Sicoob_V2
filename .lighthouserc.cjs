module.exports = {
  ci: {
    collect: {
      startServerCommand: 'npm run preview',
      startServerReadyPattern: 'Local',
      url: [
        'http://localhost:4173/login',
        'http://localhost:4173/sicoob/pedidos',
        'http://localhost:4173/loja-demo',
      ],
      numberOfRuns: 3,
      // As jornadas autenticadas nao tem sessao no CI: o que se mede ali e a tela
      // de entrada. O teto de performance fica em /login; as demais rotas entram
      // como alerta, sem derrubar a build por dado que nao carrega.
      assertMatrix: [
        {
          matchingUrlPattern: '.*',
          assertions: {
            'categories:performance': ['warn', { minScore: 0.7 }],
            'largest-contentful-paint': ['warn', { maxNumericValue: 6000 }],
            'categories:accessibility': ['error', { minScore: 0.9 }],
            'categories:best-practices': ['error', { minScore: 0.9 }],
            'categories:seo': ['error', { minScore: 0.9 }],
            'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],
            'total-blocking-time': ['error', { maxNumericValue: 300 }],
            'unused-javascript': 'off',
            'uses-rel-preconnect': 'off',
            'render-blocking-resources': 'warn',
          },
        },
        {
          matchingUrlPattern: '.*/login$',
          assertions: {
            'categories:performance': ['error', { minScore: 0.9 }],
            'largest-contentful-paint': ['error', { maxNumericValue: 2600 }],
          },
        },
      ],
      settings: {
        chromeFlags: '--no-sandbox --disable-dev-shm-usage',
      },
    },
    upload: {
      target: 'filesystem',
      outputDir: '.lighthouseci',
    },
  },
};
