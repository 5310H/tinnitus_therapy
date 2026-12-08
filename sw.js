const CACHE_NAME = 'trahreg-tinnitus-suite-v2026.12.08.4';
const ASSETS = [
    './',
    './index.html',
    './style.css',
    './maintenance.html',
    './maintenance.json',
    './storage.js',
    './lang.js',
    './nav.js',
    './pwa-bootstrap.js',
    './manifest.json',
    './icon-192.png',
    './icon.svg',
    './icon-512.png',
    './about.html',
    './whats_new.json',
    './decorrelated.html',
    './feedback.html',
    './cr.html',
    './binaural.html',
    './cbt.html',
    './generator.html',
    './hearingtest.html',
    './lenire.html',
    './license.html',
    './meter.html',
    './notch.html',
    './noise-generator.wasm',
    './noise-processor.js',
    './notchfinder.html',
    './pitch-stability.html',
    './pitch-stability.js',
    './therapy-plan.html',
    './therapy-plan.js',
    './recommended.html',
    './research.html',
    './soundtherapy.html',
    './spectrogram.html',
    './stats.html',
    './sweep.html',
    './twotone.html',
    './lg.html',
    './tmc.html',
    './ri.html',
    './validation.html',
    './disclaimer.html',
    './presentation.html',
    './handout.html',
    './user_manual.html',
    './docs/index.html',
    './audio/rain.mp3',
    './audio/ocean.mp3',
    './audio/stream.mp3',
    './audio/wind.mp3',
    './audio/loud_stream.mp3',
    './audio/ocean_coast.mp3',
    './audiogram.html',
    './calc_wizard.html',
    './clinical_summary.html',
    './comparsion_checklist.html',
    './features.html',
    './user_manual_inprovements.html',
];

self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);
        // Large ambient MP3s are cached on first use, not during PWA installation.
        const coreAssets = ASSETS.filter(asset =>
            !asset.startsWith('https://') && !asset.endsWith('.mp3'));
        await cache.addAll(coreAssets);
        await self.skipWaiting();
    })());
});

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames
            .filter(name => name.startsWith('trahreg-tinnitus-suite-v') && name !== CACHE_NAME)
            .map(name => caches.delete(name)));
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', event => {
    const request = event.request;
    const url = new URL(request.url);
    if (request.method !== 'GET' || url.origin !== self.location.origin) return;

    const networkTask = (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cachedResponse = await cache.match(request, { ignoreSearch: false });
        if (cachedResponse) return { response: cachedResponse, cacheTask: Promise.resolve() };

        try {
            const isAppAsset = ASSETS.some(asset => new URL(asset, self.location.href).href === url.href);
            const isAudioAsset = isAppAsset && url.pathname.endsWith('.mp3');
            let networkRequest = request;
            // Cache whole recordings for later offline playback; partial 206 responses cannot be cached.
            if (isAudioAsset && request.headers.has('range')) {
                const headers = new Headers(request.headers);
                headers.delete('range');
                networkRequest = new Request(request, { headers, cache: 'no-store' });
            }

            const networkResponse = await fetch(networkRequest);
            let cacheTask = Promise.resolve();
            if (isAppAsset && networkResponse.status === 200 && networkResponse.type === 'basic') {
                // Store in the background so a first audio play is not held until the MP3 finishes caching.
                cacheTask = cache.put(new Request(url.href), networkResponse.clone()).catch(error => {
                    console.warn('PWA: Could not cache app asset', url.pathname, error);
                });
            }
            return { response: networkResponse, cacheTask };
        } catch (error) {
            if (request.mode === 'navigate') {
                const offlinePage = await cache.match('./index.html');
                if (offlinePage) return { response: offlinePage, cacheTask: Promise.resolve() };
            }
            throw error;
        }
    })();
    event.respondWith(networkTask.then(result => result.response));
    event.waitUntil(networkTask.then(result => result.cacheTask));
});

self.addEventListener('notificationclick', event => {
    event.notification.close();
    const target = event.notification.data && event.notification.data.url;
    if (!target) return;
    event.waitUntil((async () => {
        const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        for (const client of windows) {
            if (client.url === target && 'focus' in client) return client.focus();
        }
        return self.clients.openWindow(target);
    })());
});
