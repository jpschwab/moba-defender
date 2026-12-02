// PWA: manifesto, service worker, jogar sozinho sem internet, guardar tudo e troca de versão.
// Com o jogo servido na porta 8000 (python -m http.server 8000):  node testes/test_pwa.js [http://127.0.0.1:8000/index.html]
// Tem que terminar com "pwa ok". No localhost o service worker só liga com ?pwa=1; o teste acrescenta sozinho.
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://127.0.0.1:8000/index.html', URL0 = BASE + (BASE.includes('?') ? '&' : '?') + 'pwa=1';

(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); const ctx = await b.newContext({ viewport: { width: 1600, height: 900 } }); const p = await ctx.newPage(); const erros = [];
  p.on('pageerror', e => erros.push(e.message));
  let ok = true; const check = (n, c, x = '') => { console.log((c ? 'OK  ' : 'FALHOU ') + n, x); ok &&= c; };
  await p.goto(URL0); await p.waitForFunction(() => document.querySelector('.picks'), null, { timeout: 60000 });
  const man = await p.evaluate(async () => { const l = document.querySelector('link[rel=manifest]'); const m = await (await fetch(l.href)).json(); return { m, icons: await Promise.all(m.icons.map(async i => (await fetch(i.src)).ok)) }; });
  check('manifesto: nome, tela cheia, ícones 192 e 512 (e maskable) que existem', man.m.name === 'MOBA Defender' && man.m.display === 'fullscreen' && man.m.icons.some(i => i.sizes === '512x512' && i.purpose === 'maskable') && man.icons.every(Boolean), JSON.stringify(man.icons));
  const sw = await p.evaluate(async () => { const r = await navigator.serviceWorker.ready; return { url: r.active.scriptURL, versao: VERSAO }; });
  check('service worker ativo com o VERSAO no endereço', sw.url.includes('sw.js?v=' + sw.versao), sw.url);
  await p.reload(); await p.waitForFunction(() => document.querySelector('.picks'));
  check('depois de recarregar, a página é controlada pelo service worker', await p.evaluate(() => !!navigator.serviceWorker.controller));
  check('botão "Guardar para jogar sem internet" aparece', await p.evaluate(() => !$('#b-offline').hidden));
  // joga um pouco online para guardar o que a partida usa
  await p.evaluate(() => { store.set('tutDone', true); heroId = 'kaela'; newRun('classico'); }); await p.waitForTimeout(4000);
  const guardados = await p.evaluate(async () => (await (await caches.open('moba-' + VERSAO)).keys()).length);
  check('cache guardou a página e a arte usada', guardados > 50, guardados + ' arquivos');
  // sem internet
  await ctx.setOffline(true);
  await p.reload(); await p.waitForFunction(() => document.querySelector('.picks'), null, { timeout: 30000 }).catch(() => {});
  check('sem internet: o menu abre', await p.evaluate(() => !!document.querySelector('.picks')).catch(() => false));
  await p.evaluate(() => { store.set('tutDone', true); heroId = 'kaela'; newRun('classico'); SIM.callWave(g); }).catch(e => erros.push(String(e)));
  await p.waitForTimeout(3000);
  const jogo = await p.evaluate(() => ({ t: g.t, inimigos: g.enemies.length, mapa: !!document.querySelector('canvas') })).catch(() => null);
  check('sem internet: a partida sozinho anda', jogo && jogo.t > 2 && jogo.inimigos > 0, JSON.stringify(jogo));
  await ctx.setOffline(false);
  // troca de versão: um service worker com outro VERSAO apaga o cache antigo
  const troca = await p.evaluate(async () => { const v0 = 'moba-' + VERSAO; const reg = await navigator.serviceWorker.register('sw.js?v=teste-nova'); await new Promise(r => { const w = reg.installing || reg.waiting; if (!w) return r(); w.addEventListener('statechange', () => w.state === 'activated' && r()); }); await new Promise(r => setTimeout(r, 500)); const ks = await caches.keys(); return { antigo: ks.includes(v0), novo: ks.includes('moba-teste-nova') }; });
  check('versão nova: cache novo criado e o antigo apagado', troca.novo && !troca.antigo, JSON.stringify(troca));

  // no localhost sem ?pwa=1, nada é registrado
  const p0 = await b.newPage(); await p0.goto(BASE); await p0.waitForTimeout(2500);
  check('no localhost sem ?pwa=1 o service worker fica desligado', await p0.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length) === 0); await p0.close();
  // botão "Guardar para jogar sem internet": guarda tudo, inclusive o que nunca apareceu
  const c2 = await b.newContext({ viewport: { width: 1600, height: 900 } }), q = await c2.newPage(); q.on('pageerror', e => erros.push(e.message));
  await q.goto(URL0); await q.waitForFunction(() => document.querySelector('.picks')); await q.evaluate(() => navigator.serviceWorker.ready); await q.reload(); await q.waitForFunction(() => document.querySelector('.picks') && !$('#b-offline').hidden);
  await q.evaluate(() => { overlay.hidden = true; $('#b-offline').click(); });
  await q.waitForFunction(() => /✓/.test($('#b-offline').textContent), null, { timeout: 180000 });
  const n2 = await q.evaluate(async () => (await (await caches.open('moba-' + VERSAO)).keys()).length);
  check('botão "Guardar para jogar sem internet" guarda tudo', n2 > 450, n2 + ' arquivos');
  await c2.setOffline(true);
  const r2 = await q.evaluate(async () => Promise.all(['arte/vfx/meteoro_0', 'arte/anim/kesh_3', 'arte/itens/espada'].map(async k => { const im = new Image(); const src = [...document.querySelectorAll('img')].map(i => i.src).find(s => s.includes(k)) || (k + '.webp'); return fetch(src).then(x => x.status).catch(() => 0); })));
  check('sem internet, efeitos, poses e itens que nunca apareceram vêm do cache', r2.every(s => s === 200), r2.join(','));
  check('sem erros na página', !erros.length, erros.join(' | '));
  console.log(ok ? 'pwa ok' : 'pwa FALHOU'); await b.close(); process.exit(ok ? 0 : 1);
})();
