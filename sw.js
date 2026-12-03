// Service worker do MOBA Defender: deixa instalar o jogo e jogar sozinho sem internet.
// O index.html registra este arquivo como "sw.js?v=<VERSAO>": cada versão nova do jogo ganha um cache novo e o velho é apagado,
// para ninguém ficar preso numa versão antiga (quem tem versão diferente não entra na mesma sala online).
const VERSAO = new URL(self.location).searchParams.get('v') || 'sem-versao';
const CACHE = 'moba-' + VERSAO;
const FONTES = ['cinzel', 'rajdhani-500', 'rajdhani-600', 'rajdhani-700', 'rubik'].map(f => `arte/fontes/${f}.woff2`); // as fontes moram no próprio jogo
const BASE = ['./', 'index.html', 'manifest.webmanifest', 'som/sons.js', 'arte/emblema.webp', 'arte/icone-192.png', 'arte/icone-512.png', ...FONTES];

self.addEventListener('install', ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', ev => { // apaga os caches das versões anteriores
  ev.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('moba-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

async function guarda(req, res) {
  if (res && (res.ok || res.type === 'opaque')) { const c = await caches.open(CACHE); await c.put(req, res.clone()); }
  return res;
}

self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url), local = u.origin === self.location.origin;
  if (!local) return; // outros sites (sala online, servidor de salas): direto pela rede, sem cache
  if (local && (req.mode === 'navigate' || u.pathname.endsWith('/') || u.pathname.endsWith('index.html'))) {
    // a página do jogo: rede primeiro (quem está online pega sempre a versão nova); sem internet, a guardada
    ev.respondWith(fetch(req).then(r => guarda(req, r)).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
    return;
  }
  // arte, som e fontes: do cache primeiro (não mudam dentro de uma versão); o que vier da rede fica guardado
  ev.respondWith(caches.match(req).then(r => r || fetch(req).then(res => guarda(req, res))));
});
