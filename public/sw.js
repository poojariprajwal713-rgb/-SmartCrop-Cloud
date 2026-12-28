// Cache only the public startup shell, never API or authenticated data.
const CACHE_NAME = "smartcrop-startup-natural-logo-v1";
const STARTUP_FILES = ["/loading.html", "/smartcrop-natural-192.png"];

self.addEventListener("install", event => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);
        await cache.addAll(STARTUP_FILES.map(path =>
            new Request(path, { cache: "reload" })
        ));
        await self.skipWaiting();
    })());
});

self.addEventListener("activate", event => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(keys.filter(key =>
            key.startsWith("smartcrop-startup-") && key !== CACHE_NAME
        ).map(key => caches.delete(key)));
        await self.clients.claim();
    })());
});

function startupRedirect() {
    return Response.redirect(
        new URL("/loading.html", self.location.origin).href,
        302
    );
}

self.addEventListener("fetch", event => {
    if (event.request.method !== "GET") return;
    const url = new URL(event.request.url);
    if (url.origin !== self.location.origin ||
        url.pathname.startsWith("/api/")) return;

    if (event.request.mode === "navigate" &&
        url.pathname === "/" &&
        url.searchParams.get("sc_ready") !== "1") {
        event.respondWith(Promise.resolve(startupRedirect()));
        return;
    }

    if (STARTUP_FILES.includes(url.pathname)) {
        event.respondWith((async () => {
            const cache = await caches.open(CACHE_NAME);
            return await cache.match(url.pathname) || fetch(event.request);
        })());
        return;
    }

    if (event.request.mode === "navigate") {
        event.respondWith((async () => {
            try {
                const response = await fetch(event.request);
                if (url.pathname === "/" &&
                    [502, 503, 504].includes(response.status)) {
                    return startupRedirect();
                }
                return response;
            } catch (_) {
                // A ready navigation can fail if the host goes to sleep again.
                if (url.pathname === "/") return startupRedirect();
                return new Response(
                    "Internet connection unavailable. Please reconnect and reload.",
                    {
                        status: 503,
                        headers: { "Content-Type": "text/plain; charset=utf-8" }
                    }
                );
            }
        })());
    }
});
