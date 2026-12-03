// Alcance /aula/: mantiene la navegación en línea y no almacena datos de alumnos.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', evento => evento.waitUntil(self.clients.claim()));

self.addEventListener('fetch', evento => {
  const peticion = evento.request;
  const url = new URL(peticion.url);
  if (peticion.method !== 'GET' || peticion.mode !== 'navigate' ||
      url.origin !== self.location.origin || !url.pathname.startsWith('/aula/')) return;
  evento.respondWith(fetch(peticion).catch(() => new Response(
    '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sin conexión · Aula Visión Pecuaria</title><h1>El aula necesita conexión</h1><p>Cuando vuelvas a tener internet, recarga esta página para entrar.</p></html>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
  )));
});
