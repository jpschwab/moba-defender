// Duelo 1v1 sem servidor: duas páginas (quem criou a sala e o convidado) ligadas por este script, que faz o papel da rede.
// (a) versão: com a mesma versão a partida começa; com versão diferente (ou antiga, sem número) ela não começa e os dois veem o aviso para recarregar;
// (b) desencontro proposital: o aviso e o registro dizem QUAL parte da partida ficou diferente (ouro, torres, bichos...).
// Uso: node testes/test_sincronia.js [index.html]    (tem que terminar com "sincronia ok")
const path = require('path');
const { chromium } = require('playwright');
const ARQ = path.resolve(process.argv[2] || path.join(__dirname, '..', 'index.html'));
const URL0 = require('url').pathToFileURL(ARQ).href;
const LANCA = process.env.CHROME ? { executablePath: process.env.CHROME } : {};
let falhas = 0;
const check = (n, c, x = '') => { console.log((c ? 'OK      ' : 'FALHOU  ') + n, x); if (!c) falhas++; };
const espera = ms => new Promise(r => setTimeout(r, ms));

async function par(b, mexe) { // mexe(m): muda o recado do convidado no caminho (para fingir outra versão)
  const erros = [], pags = [];
  for (const host of [true, false]) {
    const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
    p.on('pageerror', e => erros.push((host ? 'host: ' : 'convidado: ') + e.message));
    await p.goto(URL0); await p.waitForTimeout(1000); pags.push(p);
  }
  const [H, C] = pags, outra = { 0: C, 1: H };
  for (const [i, p] of pags.entries()) await p.exposeBinding('__rede', async (_, m) => {
    if (i === 1 && mexe) m = mexe(JSON.parse(JSON.stringify(m)));
    setTimeout(() => outra[i].evaluate(m => { try { duelRecv(m.duel); } catch (e) { console.error(e); } }, m).catch(() => { }), 5 + Math.random() * 20);
  });
  for (const [i, p] of pags.entries()) await p.evaluate(host => {
    store.set('tutDone', true); sala2.host = host; sala2.conn = { send: m => window.__rede(m), fast: m => window.__rede(m) };
    duelReset(); duel.host = host; pvp.foeP = { hero: host ? 'kesh' : 'kaela' }; pvp.ended = false; heroId = host ? 'kaela' : 'kesh'; duelStart();
  }, i === 0);
  return { H, C, erros, fecha: () => Promise.all(pags.map(p => p.context().close())) };
}
const como = p => p.evaluate(() => ({ on: duel.on, ruim: !!duel.versaoRuim, aviso: document.querySelector('#overlay:not([hidden]) p, .overlay:not([hidden]) p')?.textContent || overlay.textContent.slice(0, 300) }));

(async () => {
  const b = await chromium.launch(LANCA);
  // (a) versões
  let P = await par(b); await espera(5000); let [h, c] = await Promise.all([como(P.H), como(P.C)]);
  check('mesma versão: a partida começa nos dois', h.on && c.on && !h.ruim && !c.ruim, JSON.stringify({ h: h.on, c: c.on }));
  check('sem erros nas páginas', !P.erros.length, P.erros.join(' | ')); await P.fecha();

  P = await par(b, m => { if (m.duel?.hi) m.duel.v = 'v999'; return m; }); await espera(5000); [h, c] = await Promise.all([como(P.H), como(P.C)]);
  check('versão diferente: a partida não começa', !h.on && !c.on && h.ruim, JSON.stringify({ h, c }));
  check('quem está na versão menor é avisado para recarregar', /versões diferentes/.test(h.aviso) && /v999/.test(h.aviso) && /Recarregue a página/.test(h.aviso), h.aviso);
  check('sem erros nas páginas', !P.erros.length, P.erros.join(' | ')); await P.fecha();

  P = await par(b, m => { if (m.duel?.hi) delete m.duel.v; return m; }); await espera(5000); [h, c] = await Promise.all([como(P.H), como(P.C)]);
  check('versão antiga (sem número): a partida não começa e pede para o outro recarregar', !h.on && h.ruim && /versão antiga/.test(h.aviso) && /Peça para o outro jogador recarregar/.test(h.aviso), h.aviso);
  await P.fecha();

  // (b) anotação do desencontro
  P = await par(b); await espera(4000);
  for (const p of [P.H, P.C]) await p.evaluate(() => { overlay.hidden = true; try { tutEnd(); } catch { } duel.M.b.seat = duel.M.r.seat = 0; duel.M.b.bot = duel.M.r.bot = true; });
  await espera(3000);
  await P.C.evaluate(() => { duel.M.b.gold += 333; });
  await espera(4000);
  const r = await Promise.all([P.H, P.C].map(p => p.evaluate(() => ({ bad: duel.bad, log: sala2.log.join(' | '), reg: store.get('desencontro'), banner: fx.filter(f => f.k === 'banner').map(f => f.sub).join(' | '), ouroAzul: duel.M.b.gold }))));
  const ouro = x => /diferente em: ouro e campeão de [^|;]*\(azul\)/.test(x.log) && !/torres|bichos|soldados/.test(x.log.split('diferente em:')[1] || '');
  // com o conserto (1v1), quem vê a diferença acusa e anota onde; quem criou a sala manda a partida certa e os dois voltam a ser iguais
  check('ouro adulterado: quem viu acusa e diz que a diferença é no ouro do azul (e só ali)', r.some(ouro), JSON.stringify(r.map(x => x.log.slice(-160))));
  check('a partida se conserta sozinha e o aviso na tela diz que voltou a ser a mesma', r.some(x => /partida consertada/.test(x.log)) && r.some(x => /voltaram a ver a mesma partida/.test(x.banner)), r.map(x => x.banner).join(' || '));
  check('depois do conserto o ouro do azul é igual nos dois lados', r[0].ouroAzul === r[1].ouroAzul, JSON.stringify(r.map(x => x.ouroAzul)));
  check('o último desencontro fica guardado (versão, quando, onde) para quem for relatar', r.some(x => x.reg?.versao && x.reg?.quando && /ouro/.test(x.reg?.onde) && x.reg?.modo === '1v1'), JSON.stringify(r.map(x => x.reg)));
  check('sem erros nas páginas', !P.erros.length, P.erros.join(' | ')); await P.fecha();
  await b.close();
  console.log(falhas ? `sincronia FALHOU (${falhas})` : 'sincronia ok'); process.exit(falhas ? 1 : 0);
})();
