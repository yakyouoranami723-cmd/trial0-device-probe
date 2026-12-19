'use strict';
const CACHE_NAME = 'trial0-phase0-shell-v17';
const LIB_CACHE_NAME = 'trial0-runtime-jsdelivr-v01';
const ZEROCHI_ASSET_CACHE = 'trial0-zerochi-assets-v01';
const SHELL_FILES = ['./', './index.html', './model-test.html', './model-test.js', './cache-inspector.js', './manifest.webmanifest', './icon.svg', './trial0-zerochi-core-v091.html', './trial0-zerochi-core-v092-ja-test.html', './trial0-zerochi-core-v093-repeat-test.html', './trial0-zerochi-core-v094-stability-probe.html', './trial0-zerochi-core-v095-plain-wasm-runtime.html', './trial0-zerochi-core-v096-plain-wasm-16tokens.html', './trial0-pwa-model-install-v083.html', './trial0-zerochi-thinking-prototype-v097.html', './trial0-zerochi-thinking-prototype-v097.js', './trial0-zerochi-thinking-prototype-v097-fix1.js', './trial0-zerochi-memory-reader-v097.js', './trial0-zerochi-model-adapter-v097.js', './trial0-zerochi-thinking-engine-v097.js', './trial0-zerochi-apple-shortcuts-probe.html', './zerochi-webgpu-probe-v01.html', './trial0-browser-capability-probe-v03.html'];
const TRANSFORMERS_CDN_PREFIX = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(SHELL_FILES);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Keep prior shell caches as rollback copies. This update must not delete
    // existing PWA shell data, Transformers.js model caches, or runtime caches.
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  // Cache only the explicitly pinned Transformers.js package; model files are
  // cached separately by Transformers.js under its own Cache Storage key.
  if (request.url.startsWith(TRANSFORMERS_CDN_PREFIX)) {
    event.respondWith((async () => {
      const cache = await caches.open(LIB_CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok && response.type !== 'opaque') {
        cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    })());
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Cache the approved Zerochi GLB separately after its first successful
  // same-origin fetch. It is intentionally not precached during SW install.
  if (url.pathname.endsWith('/Zerochi.glb')) {
    event.respondWith((async () => {
      const cache = await caches.open(ZEROCHI_ASSET_CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok && response.type !== 'opaque') {
        cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    })());
    return;
  }

  event.respondWith((async () => {
    const currentCache = await caches.open(CACHE_NAME);
    const cached = await currentCache.match(request) || await caches.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (request.destination === 'script' || request.destination === 'document') {
        currentCache.put(request, response.clone()).catch(() => {});
      }
      return response;
    } catch (error) {
      if (request.mode === 'navigate') {
        const fallback = await currentCache.match('./index.html') || await caches.match('./index.html');
        if (fallback) return fallback;
      }
      throw error;
    }
  })());
});
