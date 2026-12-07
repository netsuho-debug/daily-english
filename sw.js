// 오프라인 지원: 앱 파일을 기기에 저장해 두고, 인터넷이 없어도 열리게 합니다.
// 인터넷이 되면 항상 최신 파일을 먼저 받으므로, 앱을 고치면 다음 실행 때 자동 반영됩니다.
// 저장된 파일 목록(FILES)을 바꿨을 때만 VERSION을 올리세요.
const VERSION = "v3";
const CACHE = "daily-english-" + VERSION;
const FILES = [
  "./", "./index.html", "./passages.js", "./glossary.js", "./ai-passages.js", "./manifest.webmanifest",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/maskable-512.png", "./icons/apple-touch-icon.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// 같은 사이트의 파일만: 인터넷이 되면 최신 파일을 받아 저장, 안 되면 저장된 파일 사용.
// Claude API 요청 등 다른 사이트 요청은 건드리지 않음.
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(
    // cache: "no-cache" → 브라우저 HTTP 캐시에 남은 옛 파일 대신 항상 서버에 새 버전인지 확인
    fetch(e.request, { cache: "no-cache" })
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("./index.html")))
  );
});
