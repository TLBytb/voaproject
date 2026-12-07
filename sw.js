/* Service worker — coquille de l'application.
   Navigation : réseau d'abord (mises à jour), repli sur le cache hors connexion.
   Autres fichiers : cache d'abord, rafraîchi en arrière-plan.
   Les données de l'utilisateur vivent dans localStorage : rien à synchroniser ici. */

var VERSION = 'voa-shell-v2';

var SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css',
  './js/rotation.js',
  './js/holidays.js',
  './js/store.js',
  './js/app.js',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(VERSION)
      .then(function (c) { return c.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (k) {
          return k === VERSION ? null : caches.delete(k);
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;

  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Navigation : réseau d'abord (pour récupérer une version fraîche),
  // repli sur la coquille en cache si on est hors connexion.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(function (res) {
          var copy = res.clone();
          caches.open(VERSION).then(function (c) { c.put('./index.html', copy); });
          return res;
        })
        .catch(function () {
          return caches.match('./index.html').then(function (r) {
            return r || caches.match('./');
          });
        })
    );
    return;
  }

  // Autres fichiers : réponse immédiate depuis le cache (affichage instantané),
  // puis rafraîchissement en arrière-plan. Sans ce rafraîchissement, une
  // application déjà installée conserverait indéfiniment l'ancienne interface
  // et ne recevrait jamais les mises à jour.
  var refresh = caches.open(VERSION).then(function (cache) {
    return fetch(req).then(function (res) {
      if (res && res.status === 200 && res.type === 'basic') {
        var copy = res.clone();
        cache.put(req, copy).catch(function () { /* quota dépassé */ });
      }
      return res;
    });
  });
  e.waitUntil(refresh.catch(function () { /* hors connexion : on garde le cache */ }));

  e.respondWith(
    caches.match(req).then(function (hit) {
      return hit || refresh;
    })
  );
});
