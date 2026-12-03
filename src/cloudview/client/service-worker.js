const OFFLINE_PAGE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5, user-scalable=yes, viewport-fit=cover">
    <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&amp;family=Share+Tech+Mono&amp;display=swap" rel="stylesheet">
    <title>Disconnected</title>
    <style>
      html, body { min-height: 100%; margin: 0; }
      body { display: flex; background: #121212; min-height: 100vh; align-items: center; justify-content: center; color: rgb(255 255 255 / 40%); font: 24px 'JetBrains Mono', BlinkMacSystemFont, "Segoe UI", sans-serif; font-weight: 1000}
    </style>
  </head>
  <body>DISCONNECTED</body>
</html>`;

self.addEventListener("install", event => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", event => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", event => {
  if (event.request.mode !== "navigate") return;

  event.respondWith((async () => {
    try {
      const response = await fetch(event.request);
      if (response.ok || response.type === "opaqueredirect") return response;
    } catch (_) {
      // Serve the built-in page when the backend cannot be reached.
    }
    return new Response(OFFLINE_PAGE, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  })());
});
