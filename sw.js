const CACHE_NAME = 'space-v55';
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

// ===== УСТАНОВКА: кэшируем основные файлы =====
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[SW v5.5] Кэширование ресурсов');
        return cache.addAll(ASSETS_TO_CACHE);
      })
      .catch((err) => {
        console.warn('[SW v5.5] Не удалось закэшировать все ресурсы:', err);
      })
  );
  // Активируем новый SW сразу, не ждём закрытия старого
  self.skipWaiting();
});

// ===== АКТИВАЦИЯ: удаляем старые кэши =====
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => {
            console.log('[SW v5.5] Удаление старого кэша:', name);
            return caches.delete(name);
          })
      );
    }).then(() => {
      // Берём контроль над всеми страницами сразу
      return self.clients.claim();
    })
  );
});

// ===== FETCH: стратегия для разных типов запросов =====
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 1. Навигация (HTML) — network-first, fallback на кэш
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          // Клонируем и сохраняем в кэш для оффлайн
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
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

  // 2. Шрифты Google — cache-first с долгим TTL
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

  // 3. Статика (JS, CSS, изображения, manifest) — network-first с обновлением кэша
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

  // 4. Firebase и другие внешние API — только сеть (не кэшируем)
  if (
    url.hostname.includes('firebase') ||
    (url.hostname.includes('googleapis.com') && !url.hostname.includes('fonts')) ||
    url.hostname.includes('yandexcloud.net')
  ) {
    event.respondWith(fetch(event.request));
    return;
  }

  // 5. Всё остальное — network-first с fallback на кэш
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

// ===== ОБНОВЛЕНИЕ КЭША ПО ЗАПРОСУ =====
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
