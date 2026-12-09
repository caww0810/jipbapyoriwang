// 서비스 워커: 인터넷이 끊겨도 앱 화면이 열리도록 파일을 기기에 보관한다.
// 새 버전을 올리면 CACHE 이름의 번호를 바꾼다 (js/version.js와 같게).
const CACHE = 'jipbapyoriwang-0.1.0-a4';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/version.js', 'js/store.js', 'js/defaults.js', 'js/ui.js', 'js/media.js', 'js/recorder.js', 'js/date.js',
  'js/i18n/index.js', 'js/i18n/ko.js',
  'js/ai/index.js', 'js/ai/gemini.js', 'js/prompts/kitchen.js', 'js/prompts/scan.js',
  'js/views/placeholder.js', 'js/views/capture.js', 'js/views/working.js', 'js/views/kitchen.js', 'js/views/fridge.js', 'js/views/inventory.js', 'js/views/settings.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// 같은 사이트의 파일: 인터넷이 되면 새로 받고(그래야 수정이 바로 보임), 안 되면 보관본을 쓴다.
// AI 서버 요청 등 다른 사이트는 건드리지 않는다.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
