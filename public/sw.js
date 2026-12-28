// Minimale service worker zodat de quizmasteromgeving als webapp geïnstalleerd kan worden.
// Er wordt bewust niets gecachet: live spelgegevens moeten altijd vers zijn.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
