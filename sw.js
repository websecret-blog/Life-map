// sw.js v5.2
var CACHE_NAME = 'romanistka-v12';

var ASSETS_TO_CACHE = [
  './',
  './index.html',
  './styles.css',
  './data.js',
  './app.js',
  './manifest.json',
  './logo.png',
  './favicon.ico',
  './favicon-96x96.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', function(event) {
  console.log('[SW] Installing', CACHE_NAME);
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function(cache) {
        console.log('[SW] Caching app shell');
        return cache.addAll(ASSETS_TO_CACHE);
      })
      .catch(function(err) {
        console.warn('[SW] Cache addAll failed:', err);
      })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function(event) {
  console.log('[SW] Activating', CACHE_NAME);
  event.waitUntil(
    caches.keys().then(function(cacheNames) {
      return Promise.all(
        cacheNames.filter(function(cacheName) {
          return cacheName !== CACHE_NAME;
        }).map(function(cacheName) {
          console.log('[SW] Deleting old cache:', cacheName);
          return caches.delete(cacheName);
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function(event) {
  // Для HTML-документов — network first, иначе cache first
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then(function(response) {
          // Клоним ответ и кладём в кэш для офлайна
          var responseClone = response.clone();
          caches.open(CACHE_NAME).then(function(cache) {
            cache.put(event.request, responseClone);
          });
          return response;
        })
        .catch(function() {
          return caches.match(event.request).then(function(response) {
            return response || caches.match('./index.html');
          });
        })
    );
  } else {
    event.respondWith(
      caches.match(event.request)
        .then(function(response) {
          return response || fetch(event.request);
        })
        .catch(function() {
          // Если fetch упал (офлайн) и нет в кэше — вернём index
          if (event.request.destination === 'document') {
            return caches.match('./index.html');
          }
        })
    );
  }
});
