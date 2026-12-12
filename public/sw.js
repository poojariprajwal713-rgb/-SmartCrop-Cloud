self.addEventListener("install", event => {
    event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", event => {
    event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", event => {
    if (event.request.method !== "GET") return;

    const url = new URL(event.request.url);

    if (url.origin !== self.location.origin) return;
    if (url.pathname.startsWith("/api/")) return;

    if (event.request.mode === "navigate") {
        event.respondWith(
            fetch(event.request).catch(() => {
                return new Response(
                    `<!DOCTYPE html>
                    <html>
                    <head>
                    <meta name="viewport" content="width=device-width, initial-scale=1">
                    <title>SmartCrop Offline</title>
                    </head>
                    <body style="background:#f0fdf4;color:#166534;font-family:Arial;text-align:center;padding:40px">
                    <h1>SmartCrop</h1>
                    <h2>No Internet Connection</h2>
                    <p>Please connect to the internet to continue farming services.</p>
                    <button onclick="location.reload()" style="background:#166534;color:white;padding:15px 30px;border:0;border-radius:12px">Try Again</button>
                    </body>
                    </html>`,
                    {
                        status: 503,
                        headers: {
                            "Content-Type": "text/html; charset=utf-8"
                        }
                    }
                );
            })
        );
    }
});