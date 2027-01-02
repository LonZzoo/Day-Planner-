// Shows the planner's notifications, and opens the planner when one is tapped.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let n = {};
  try { n = e.data.json(); } catch { /* keep the defaults */ }
  e.waitUntil(self.registration.showNotification(n.title || "My Day Planner", { body: n.body || "", icon: "/icon-192.png", tag: "planner", renotify: true }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((all) => (all[0] ? all[0].focus() : self.clients.openWindow("/"))));
});
