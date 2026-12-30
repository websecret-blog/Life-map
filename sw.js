// sw.js v5.6
const CACHE_NAME = 'space-v56';

// Список старых кэшей для очистки
const OLD_CACHES = [
  'space-v54',
  'space-v55',
  'space-v55-2',
  'space-v553',
  'space-v554',
  'space-v555'
];

// ===== УСТАНОВКА =====
self.addEventListener('install', (event) => {
  console.log('[SW v5.6] Установка');
  // Немедленно активируем новый SW, не ждём закрытия вкладок
  self.skipWaiting();
});

// ===== АКТИВАЦИЯ: удаляем ВСЕ старые кэши =====
self.addEventListener('activate', (event) => {
  console.log('[SW v5.6] Активация, очищаем старые кэши');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((name) => {
          if (name !== CACHE_NAME) {
            console.log('[SW v5.6] Удаляем кеш:', name);
            return caches.delete(name);
          }
        })
      );
    }).then(() => {
      // Захватываем все вкладки сразу
      return self.clients.claim();
    })
  );
});

// ===== FETCH: network-first для всех файлов приложения =====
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

  // 2. Статика (JS, CSS, изображения, шрифты) — network-first
  if (
    event.request.destination === 'script' ||
    event.request.destination === 'style' ||
    event.request.destination === 'image' ||
    event.request.destination === 'manifest' ||
    event.request.destination === 'font' ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.ico') ||
    url.pathname.endsWith('.json')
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

  // 3. Firebase и внешние API — только сеть (не кэшируем)
  if (
    url.hostname.includes('firebase') ||
    url.hostname.includes('googleapis.com') ||
    url.hostname.includes('yandexcloud.net') ||
    url.hostname.includes('gstatic.com')
  ) {
    event.respondWith(fetch(event.request));
    return;
  }

  // 4. Всё остальное — network-first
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

// ===== СООБЩЕНИЯ =====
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
