// Pozwala używać śpiewnika bez internetu (po pierwszym otwarciu).
// Po zmianie plików zwiększ numer wersji, aby telefony pobrały nowości.
const WERSJA = 'spiewnik-v4';
const PLIKI = [
  './', 'index.html', 'css/styl.css', 'js/akordy.js', 'js/piesn.js', 'js/app.js',
  'piesni.js', 'vendor/chordsheetjs/chordsheet.min.js', 'manifest.webmanifest', 'ikona.svg',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(WERSJA).then((c) => c.addAll(PLIKI)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== WERSJA).map((x) => caches.delete(x))))
    .then(() => self.clients.claim()));
});
// Najpierw sieć (świeże pieśni), a bez internetu kopia z pamięci.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then((r) => {
      const kopia = r.clone();
      caches.open(WERSJA).then((c) => c.put(e.request, kopia));
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
