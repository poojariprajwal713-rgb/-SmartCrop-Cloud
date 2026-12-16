const CACHE_NAME = "smartcrop-startup-v3";

const STARTUP_FILES = [
    "/loading.html",
    "/icon-192.png"
];

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(STARTUP_FILES))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(
                keys.filter(key =>
                    key.startsWith("smartcrop-startup-") &&
                    key !== CACHE_NAME
                ).map(key => caches.delete(key))
            )
        ).then(() => self.clients.claim())
    );
});

self.addEventListener("fetch", event => {
    if (event.request.method !== "GET") return;

    const url = new URL(event.request.url);

    if (url.origin !== self.location.origin) return;

    if (url.pathname.startsWith("/api/")) return;

    if (
        event.request.mode === "navigate" &&
        url.pathname === "/" &&
        url.search === ""
    ) {
        event.respondWith(
            caches.open(CACHE_NAME).then(async cache => {
                const cached = await cache.match("/loading.html");
                return cached
                    ? Response.redirect(
                        new URL("/loading.html", self.location.origin).href,
                        302
                    )
                    : fetch(event.request);
            })
        );
        return;
    }

    if (STARTUP_FILES.includes(url.pathname)) {
        event.respondWith(
            caches.open(CACHE_NAME).then(async cache => {
                const cached = await cache.match(url.pathname);
                return cached || fetch(event.request);
            })
        );
        return;
    }

    if (event.request.mode === "navigate") {
        event.respondWith(
            fetch(event.request).catch(() =>
                new Response(
                    "Internet connection unavailable. Please reconnect and reload.",
                    {
                        status: 503,
                        headers: {
                            "Content-Type": "text/plain; charset=utf-8"
                        }
                    }
                )
            )
        );
    }
});