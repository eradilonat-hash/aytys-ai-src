/* AYTYS AI: желісіз жұмыс. __FILES__ пен __VERSION__ құрастыру кезінде толтырылады. */
const CACHE = 'aytys-236b8cb05d69'
const FILES = ["./icons/apple-180.png","./icons/icon-192.png","./icons/icon-512.png","./icons/maskable-512.png","./","./manifest.webmanifest"]

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: 'reload' })))))
})
// Жаңа нұсқа ескі бет жабылған соң ғана іске қосылады, сондықтан ашық бетке керек файл жоғалмайды.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('aytys-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

const page = () => caches.open(CACHE).then((cache) => cache.match('./'))
/** Бет: алдымен желі, ол жауап бермесе не кешіксе — сақталған көшірме. */
async function navigate(request) {
  const saved = await page()
  if (!saved) return fetch(request)
  const late = new Promise((resolve) => setTimeout(() => resolve(saved.clone()), 3000))
  return Promise.race([fetch(request).then((fresh) => (fresh.ok ? fresh : saved.clone())).catch(() => saved.clone()), late])
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/api/')) return
  if (request.mode === 'navigate') return event.respondWith(navigate(request))
  event.respondWith(caches.open(CACHE).then((cache) => cache.match(request, { ignoreVary: true })).then((saved) => saved ?? fetch(request)))
})
