// sw.js v5.5.3 — принудительная очистка кэша
const CACHE_NAME = 'space-v553';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './data.js',
  './styles.css',
  './app.js',
  './manifest.json',
  './favicon.ico',
  './favicon-96x96.png',
  './apple-touch-icon.png',
  './logo.png',
  'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=Inter:wght@300;400;500;600&display=swap'
];

// ===== УСТАНОВКА: сразу активируем новый SW =====
self.addEventListener('install', (event) => {
  console.log('[SW v5.5.3] Установка');
  self.skipWaiting();
});

// ===== АКТИВАЦИЯ: удаляем ВСЕ старые кэши =====
self.addEventListener('activate', (event) => {
  console.log('[SW v5.5.3] Активация, очищаем ВСЕ старые кэши');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((name) => {
          if (name !== CACHE_NAME) {
            console.log('[SW v5.5.3] Удаляем кеш:', name);
            return caches.delete(name);
          }
        })
      );
    }).then(() => {
      return self.clients.claim();
    })
  );
});

// ===== FETCH: network-first для ВСЕХ файлов приложения =====
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 1. Навигация (HTML) — network-first
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }
          return response;
        })
        .catch(() => {
          return caches.match(event.request).then((cached) => {
            return cached || caches.match('./index.html');
          });
        })
    );
    return;
  }

  // 2. Статика (JS, CSS, изображения) — network-first
  if (
    event.request.destination === 'script' ||
    event.request.destination === 'style' ||
    event.request.destination === 'image' ||
    event.request.destination === 'manifest' ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.ico')
  ) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }
          return response;
        })
        .catch(() => {
          return caches.match(event.request);
        })
    );
    return;
  }

  // 3. Шрифты Google — cache-first
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        return cached || fetch(event.request).then((response) => {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
          return response;
        });
      })
    );
    return;
  }

  // 4. Firebase и внешние API — только сеть
  if (
    url.hostname.includes('firebase') ||
    url.hostname.includes('googleapis.com') ||
    url.hostname.includes('yandexcloud.net')
  ) {
    event.respondWith(fetch(event.request));
    return;
  }

  // 5. Всё остальное — network-first
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200) {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return response;
      })
      .catch(() => {
        return caches.match(event.request);
      })
  );
});

// ===== ОБНОВЛЕНИЕ ПО ЗАПРОСУ =====
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data === 'CLEAR_CACHE') {
    caches.keys().then((names) => {
      names.forEach((name) => caches.delete(name));
    });
  }
});
