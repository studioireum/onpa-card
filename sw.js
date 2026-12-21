/* 명함 생성기 (onpa-card) Service Worker
 * - GET 요청 중 "동일 출처" 정적 파일만 network-first 로 처리하고 성공 응답을 캐시한다.
 * - POST 등 GET 이외의 요청과 외부 도메인 요청(예: OCR API onpa-card-ocr.whr0216.workers.dev)은
 *   가로채지도, 캐시하지도 않고 그대로 통과시킨다.
 * - 오프라인 등 네트워크 실패 시에만 캐시된 사본으로 폴백한다.
 */
const CACHE_NAME = 'onpa-card-static-v3';
const OFFLINE_FALLBACK = './index.html';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(['./', OFFLINE_FALLBACK, './manifest.webmanifest']))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;

  // 1) GET 요청만 다룬다. POST(OCR 업로드 등)는 절대 가로채지 않는다.
  if (req.method !== 'GET') return;

  // 2) 동일 출처 정적 파일만 다룬다. 외부 도메인 요청은 즉시 통과.
  let url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }
  if (url.origin !== self.location.origin) return;

  // 3) network-first: 항상 최신 파일을 먼저 받고, 성공하면 캐시를 갱신한다.
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME)
            .then((cache) => cache.put(req, copy))
            .catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(req, { ignoreSearch: true });
        if (cached) return cached;
        if (req.mode === 'navigate') {
          const fallback = await cache.match(OFFLINE_FALLBACK);
          if (fallback) return fallback;
        }
        return Response.error();
      })
  );
});
