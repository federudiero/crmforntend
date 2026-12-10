/* public/sw.js */
/* Versión: 2026-04-30 — solo notificaciones, sin cachear index.html/assets de Vite */
const SW_VERSION = "crm-notifications-v2";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      } catch (e) {
        console.error("Error al borrar caché:", e);
      }

      await self.clients.claim();
    })()
  );
});

/** Util: abrir/focalizar la app en la conversación */
async function openConversation(conversationId, fallbackUrl) {
  const url = conversationId
    ? new URL(`/home/${encodeURIComponent(conversationId)}`, self.location.origin).href
    : fallbackUrl || new URL("/home", self.location.origin).href;

  const allClients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });

  // Intentar reusar una pestaña existente.
  for (const client of allClients) {
    const urlObj = new URL(client.url);
    if (urlObj.origin === self.location.origin) {
      try {
        await client.focus();
        if (client.url !== url) client.postMessage({ __SW_NAVIGATE__: url });
      } catch (e) {
        console.error("Error al focalizar cliente:", e);
      }
      return;
    }
  }

  // Si no hay ninguna, abrir una nueva.
  try {
    await self.clients.openWindow(url);
  } catch (e) {
    console.error("Error al abrir ventana:", e);
  }
}

/** PUSH: mostrar notificación, venga de FCM o del backend. */
self.addEventListener("push", (event) => {
  if (!event.data) return;

  let data;
  try {
    data = event.data.json();
  } catch {
    data = { notification: { title: "Nuevo mensaje", body: event.data.text() }, data: {} };
  }

  const n = data.notification || {};
  const d = data.data || data;

  const title = n.title || data.title || "Nuevo mensaje";
  const body = n.body || data.body || "Tocá para abrir la conversación";
  const icon = n.icon || data.icon || "/icons/icon-192.png";

  const conversationId = d.conversationId || d.convId || null;
  const url = d.url || null;

  const tag = conversationId ? `conv-${conversationId}` : "crm-msg";
  const badge = "/icons/badge-72.png";

  const options = {
    body,
    icon,
    badge,
    tag,
    requireInteraction: false,
    renotify: true,
    data: { conversationId, url, version: SW_VERSION },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

/** CLICK en notificación → abrir/focalizar la conversación. */
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { conversationId, url } = event.notification.data || {};
  event.waitUntil(openConversation(conversationId, url));
});

/** Mensajes desde la página para pedir navegación. */
self.addEventListener("message", (event) => {
  const msg = event.data;
  if (msg && msg.__SW_NAVIGATE__) {
    // Lo maneja la página si tiene listener activo.
  }
});
