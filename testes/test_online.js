// Duelo online de ponta a ponta, em dois navegadores: sala por código no servidor de salas, ligação direta, comandos e sincronia.
// Precisa do servidor de salas rodando no computador e do jogo servido na porta 8000:
//   cd servidor && npm install && npm run dev        (servidor de salas em http://localhost:8787)
//   python -m http.server 8000                       (na pasta do projeto, em outro terminal)
//   node testes/test_online.js                       (tem que terminar com "online ok")
// Contra o servidor publicado: SALAS=https://moba-salas.rafael-mj.workers.dev node testes/test_online.js
const { chromium } = require('playwright');
const JOGO = process.env.JOGO || 'http://localhost:8000/index.html', SALAS = process.env.SALAS || 'http://localhost:8787';
const URL_JOGO = JOGO + '?salas=' + encodeURIComponent(SALAS);
const PROXY = process.env.PROXY; // para testar o servidor publicado por trás de um proxy: PROXY=http://host:porta
const assert = (c, m) => { if (!c) { console.error('FALHOU:', m); process.exit(1); } console.log('ok -', m); };

async function jogador(browser, semDireta) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, ignoreHTTPSErrors: !!PROXY });
  const page = await ctx.newPage();
  if (semDireta) await page.addInitScript(() => { delete window.RTCPeerConnection; }); // rede que não deixa ligação direta: tudo pelo servidor
  page.on('pageerror', e => console.error('erro na página:', e.message));
  await page.goto(URL_JOGO);
  await page.locator('#o-online').click();
  return page;
}
const log = p => p.evaluate(() => sala2.log.join(' | '));

async function partida(browser, semDireta, perda = 0) {
  const A = await jogador(browser), B = await jogador(browser, semDireta);
  await A.locator('[data-sala="new"]').click();
  await A.locator('.salacode').waitFor({ timeout: 15000 });
  const code = await A.locator('.salacode').textContent();
  assert(/^[A-Z0-9]{5}$/.test(code), 'sala criada com código ' + code);
  assert((await log(A)).includes('servidor servidor conectado'), 'quem criou usou o servidor de salas próprio');
  await B.locator('#sala-code').fill(code);
  await B.locator('[data-sala="join"]').click();
  await Promise.all([A, B].map(p => p.waitForFunction(() => duel.on && duel.tick > 60, null, { timeout: 30000 })));
  assert(true, 'os dois entraram no duelo');
  const direta = await Promise.all([A, B].map(p => p.evaluate(() => sala2.direct)));
  if (semDireta) assert(!direta[0] && !direta[1], 'sem ligação direta, a partida segue pelo servidor');
  else assert(direta[0] && direta[1], 'ligação direta aberta nos dois lados');

  // mede os pacotes de turno de verdade e, se pedido, joga fora uma parte deles (Wi-Fi ruim, 4G)
  await Promise.all([A, B].map(p => p.evaluate(perda => { const f0 = sala2.conn.fast; window.__tam = [];
    sala2.conn.fast = d => { __tam.push(JSON.stringify(d).length); if (Math.random() >= perda) f0(d); }; }, perda)));
  // comandos dos dois lados: o azul anda para um ponto, o vermelho para outro
  await A.evaluate(() => SIM.orderAt(g, g.hero.x + 200, g.hero.y - 120));
  await B.evaluate(() => SIM.orderAt(g, g.hero.x - 200, g.hero.y + 120));
  await Promise.all([A, B].map(p => p.waitForFunction(() => duel.tick > 900, null, { timeout: 60000 }))); // ~30 s de partida
  const est = await Promise.all([A, B].map(p => p.evaluate(() => ({ bad: duel.bad, hash: { ...duel.hash }, foeHash: { ...duel.foeHash },
    b: [duel.M.b.hero.x, duel.M.b.hero.y].map(Math.round), r: [duel.M.r.hero.x, duel.M.r.hero.y].map(Math.round), home: [duel.M.b.heroHome, duel.M.r.heroHome] }))));
  assert(!est[0].bad && !est[1].bad, 'nenhum aviso de "fora de sincronia"');
  const comuns = Object.keys(est[0].hash).filter(T => T in est[1].hash);
  assert(comuns.length >= 3 && comuns.every(T => est[0].hash[T] === est[1].hash[T]), `os dois computadores calcularam a mesma partida (${comuns.length} conferências iguais)`);
  const andou = (h, home) => Math.hypot(h[0] - home.x, h[1] - home.y) > 100;
  assert(andou(est[0].b, est[0].home[0]) && andou(est[1].b, est[1].home[0]), 'o comando do azul valeu nos dois computadores');
  assert(andou(est[0].r, est[0].home[1]) && andou(est[1].r, est[1].home[1]), 'o comando do vermelho valeu nos dois computadores');
  const tam = (await A.evaluate(() => __tam)).sort((a, b) => a - b), med = tam[tam.length >> 1];
  assert(tam.length > 300 && med < 120, `pacotes de turno pequenos: ${tam.length} enviados, metade com até ${med} bytes, maior ${tam[tam.length - 1]}`);
  await A.context().close(); await B.context().close();
}

(async () => {
  // CHROME=<caminho> usa outro navegador; sem ela, o Chromium do Playwright (Windows, Linux ou Mac).
  const browser = await chromium.launch({ ...(PROXY ? { proxy: { server: PROXY, bypass: 'localhost,127.0.0.1' } } : {}), ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}) });
  console.log('--- com ligação direta'); await partida(browser, false);
  console.log('--- ligação direta perdendo 25% dos pacotes de turno'); await partida(browser, false, 0.25);
  console.log('--- sem ligação direta (rede restrita)'); await partida(browser, true);
  await browser.close();
  console.log('online ok');
})().catch(e => { console.error(e); process.exit(1); });
