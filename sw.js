'use strict';

/* ==========================================================================
   Service worker — guarda apenas a casca do app (html, css, js, manifest,
   ícones). Os resultados das loterias NÃO passam por aqui: eles mudam a cada
   sorteio e já ficam guardados no localStorage por concurso.
   ========================================================================== */

var CACHE = 'resultados-loterias-v3';
var CASCA = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.json',
  './icones/icone.svg',
  './icones/icone-192.png',
  './icones/icone-512.png',
  './icones/icone-maskable-512.png'
];

self.addEventListener('install', function (evento) {
  evento.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return cache.addAll(CASCA); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (evento) {
  evento.waitUntil(
    caches.keys().then(function (nomes) {
      return Promise.all(nomes.filter(function (n) { return n !== CACHE; })
        .map(function (n) { return caches.delete(n); }));
    }).then(function () { return self.clients.claim(); })
  );
});

/* Casca antiga na tela + cópia nova baixada de fundos para a próxima abertura.
   Serve do cache primeiro para o app abrir com o celular sem internet; se a
   rede responder, o cache é trocado e o app se atualiza sozinho sem depender
   de mexer no número da CACHE. */
self.addEventListener('fetch', function (evento) {
  var url = new URL(evento.request.url);
  if (evento.request.method !== 'GET' || url.origin !== self.location.origin) return;

  evento.respondWith(
    caches.match(evento.request, { ignoreSearch: true }).then(function (guardado) {
      var daRede = fetch(evento.request).then(function (resposta) {
        if (resposta.ok) {
          var copia = resposta.clone();
          caches.open(CACHE).then(function (cache) { cache.put(evento.request, copia); });
        }
        return resposta;
      }).catch(function () { return guardado; });

      return guardado || daRede;
    })
  );
});
