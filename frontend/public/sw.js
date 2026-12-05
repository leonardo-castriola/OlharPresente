// Service Worker minimalista do OlharPresente (PWA instalável para tablets/totem).
// Política de segurança estrita:
// - NUNCA intercepta nem armazena em cache /api/, /hubs/, requisições autenticadas,
//   dados biométricos, listas de presença ou requisições não-GET.
// - O reconhecimento facial permanece estritamente dependente de rede/API online.

const STATIC_CACHE = 'olhar-presente-static-v1';
const STATIC_ASSETS = [
  '/manifest.webmanifest',
  '/favicon.ico',
  '/icons/icon-192.png',
  '/icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== STATIC_CACHE)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Ignora métodos de escrita, requisições com credenciais explícitas ou outras origens
  if (request.method !== 'GET') return;
  if (request.headers.has('Authorization')) return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Nunca intercepta API REST nem Hub SignalR
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/hubs/')) {
    return;
  }

  // Apenas assets estáticos públicos listados usam cache-first; navegações sempre vão à rede
  if (STATIC_ASSETS.includes(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request))
    );
  }
});
