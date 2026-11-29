// public/sw.js
// Service Worker para Portal Sicoob PWA
// Versão: 2.0.1 — cache-safe para evitar bundles obsoletos em produção

const CACHE_NAME = 'portal-sicoob-static-v3';
const RUNTIME_CACHE = 'portal-sicoob-runtime-v3';
const IMAGE_CACHE = 'portal-sicoob-images-v3';
const ALLOWED_CACHES = new Set([CACHE_NAME, RUNTIME_CACHE, IMAGE_CACHE]);

// Arquivos essenciais para cache
const STATIC_ASSETS = [
  '/manifest.json',
  '/offline.html'
];

// Install: cachear assets estáticos
self.addEventListener('install', (event) => {
  console.log('[SW] Installing...');
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[SW] Caching static assets');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => self.skipWaiting())
  );
});

// Activate: limpar caches antigos
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating...');
  
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => !ALLOWED_CACHES.has(name))
          .map((name) => {
            console.log('[SW] Deleting old cache:', name);
            return caches.delete(name);
          })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.origin !== self.location.origin) return;

  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  if (event.data?.type === 'CLEAR_OLD_CACHES') {
    event.waitUntil(
      caches.keys().then((cacheNames) =>
        Promise.all(cacheNames.filter((name) => !ALLOWED_CACHES.has(name)).map((name) => caches.delete(name)))
      )
    );
  }
});

// Fetch: estratégia Network First com cache fallback
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Só cachear requisições GET do mesmo origin
  if (request.method !== 'GET' || url.origin !== location.origin) {
    return;
  }

  const isHtmlNavigation = request.mode === 'navigate' || request.destination === 'document';
  const isBuildAsset = /\.(?:js|css|map)$/i.test(url.pathname) || url.pathname.startsWith('/assets/');
  const isImage = request.destination === 'image' || /\.(jpg|jpeg|png|gif|webp|svg|ico)$/i.test(url.pathname);

  // Nunca servir HTML/JS/CSS obsoletos do cache. Isso evita erros como
  // `ReferenceError: SUPABASE_URL is not defined` vindos de bundles antigos.
  if (isHtmlNavigation || isBuildAsset) {
    event.respondWith(
      fetch(request, { cache: 'no-store' }).catch((error) => {
        if (isHtmlNavigation) {
          return caches.match('/offline.html').then((offline) => offline || Response.error());
        }
        throw error;
      })
    );
    return;
  }

  if (isImage) {
    event.respondWith(
      caches.open(IMAGE_CACHE).then((cache) =>
        cache.match(request).then((cachedResponse) => {
          const refresh = fetch(request).then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              cache.put(request, networkResponse.clone());
            }
            return networkResponse;
          });

          return cachedResponse || refresh.catch(() => cache.match('/placeholder.svg') || new Response('Offline', { status: 503 }));
        })
      )
    );
    return;
  }

  // Estratégia: Network First, Cache Fallback
  event.respondWith(
    fetch(request)
      .then((response) => {
        // Só cachear respostas bem-sucedidas
        if (!response || response.status !== 200 || response.type === 'opaque') {
          return response;
        }

        // Clonar resposta para cache
        const responseToCache = response.clone();

        caches.open(RUNTIME_CACHE).then((cache) => {
          cache.put(request, responseToCache);
        });

        return response;
      })
      .catch(() => {
        // Fallback para cache se network falhar
        return caches.match(request).then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse;
          }

          // Se não houver cache, retornar página offline (se disponível)
          if (request.destination === 'document') {
            return caches.match('/offline.html');
          }

          return new Response('Offline', {
            status: 503,
            statusText: 'Service Unavailable'
          });
        });
      })
  );
});

// Push notifications — payload enviado por supabase/functions/send-notification
// ({ title, body, url, tag }). Antes o handler exibia event.data.text() cru e
// apontava para ícones (/icon-192x192.png, /icon-72x72.png, /icon-96x96.png)
// que nunca existiram em public/: a notificação chegava sem ícone.
function lerPayloadPush(event) {
  if (!event.data) return {};
  try {
    return event.data.json() || {};
  } catch {
    return { body: event.data.text() };
  }
}

self.addEventListener('push', (event) => {
  const payload = lerPayloadPush(event);
  const url = typeof payload.url === 'string' && payload.url ? payload.url : '/';

  const options = {
    body: payload.body || payload.message || 'Você tem uma nova notificação.',
    icon: '/favicon.svg',
    badge: '/favicon.svg',
    vibrate: [200, 100, 200],
    tag: payload.tag || undefined,
    data: { url },
    actions: [{ action: 'open', title: 'Abrir' }],
  };

  event.waitUntil(
    self.registration.showNotification(payload.title || 'Brindes Sicoob', options)
  );
});

// Notification click — abre (ou foca) a URL da notificação.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const destino = event.notification.data?.url || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((janelas) => {
      const existente = janelas.find((j) => new URL(j.url).origin === self.location.origin);
      if (existente) {
        return existente.focus().then(() => (existente.navigate ? existente.navigate(destino) : null));
      }
      return clients.openWindow(destino);
    })
  );
});

// Fila offline de orçamentos nao e suportada: o app grava direto no Supabase e
// mostra erro com retry na propria tela. Handler `sync` removido para nao fingir
// uma sincronizacao que nunca acontecia.

console.log('[SW] Service Worker loaded');
