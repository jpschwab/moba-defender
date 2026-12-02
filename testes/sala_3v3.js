const { spawn } = require('child_process'), path = require('path'), os = require('os'), fs = require('fs');
const { chromeExe, chromeArgs } = require('./navegador');
const URL0 = process.argv[2], N = +(process.argv[3] || 4), sleep = ms => new Promise(r => setTimeout(r, ms));
async function browser(port) {
  const ch = spawn(chromeExe(), chromeArgs(['--headless=new', '--disable-gpu-vsync', `--remote-debugging-port=${port}`, '--user-data-dir=' + path.join(os.tmpdir(), 'chr3v3-' + port + '-' + Date.now()), 'about:blank']));
  let t; for (let i = 0; i < 60; i++) { try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); if (t) break; } catch { } await sleep(250); }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let id = 0; const pend = {}, errs = [];
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } if (d.method === 'Runtime.exceptionThrown') errs.push(d.params.exceptionDetails.exception?.description?.slice(0, 260)); };
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) errs.push('eval ' + e.slice(0, 60) + ' ' + r.result.exceptionDetails.exception?.description?.slice(0, 200)); return r.result.result?.value; };
  await send('Runtime.enable'); await send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 700, deviceScaleFactor: 1, mobile: false });
  return { ch, send, ev, errs, shot: async f => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(f, Buffer.from(r.result.data, 'base64')); } };
}
(async () => {
  const B = []; for (let i = 0; i < N; i++) B.push(await browser(9400 + i));
  for (const b of B) { await b.send('Page.navigate', { url: URL0 }); for (let i = 0; i < 120; i++) { if (await b.ev(`!!document.querySelector('#o-3v3')`)) break; await sleep(500); } await b.ev(`store.set('tutDone', true); 1`); }
  const heroes = ['kaela', 'kesh', 'brann', 'sylra', 'ilda', 'varek'];
  await B[0].ev(`pvp.nick = 'Joao'; heroId = 'kaela'; t3Show(); t3New(); 1`); for (let i = 0; i < 120 && !(await B[0].ev(`t3.code && t3.links.length >= 5`)); i++) await sleep(500);
  const code = await B[0].ev(`t3.code`); console.log('sala', code, 'estado:', await B[0].ev('t3.st'), 'ligações abertas', await B[0].ev(`t3.links.length + ' ' + t3.links.map(l => l.kind).join()`));
  for (let i = 1; i < N; i++) { await B[i].ev(`pvp.nick = 'Amigo${i}'; heroId = '${i === 2 ? 'kaela' : heroes[i]}'; t3Join('${code}'); 1`); for (let k = 0; k < 80 && !(await B[i].ev(`!!t3.seats`)); k++) await sleep(500); console.log('amigo', i, await B[i].ev(`t3.st + ' lugar ' + t3.me + ' ' + (t3.seats ? t3.seats.map(o => o.who ? o.nick + ':' + o.hero : 'bot').join(' ') : 'SEM LISTA')`)); }
  await B[1].ev(`document.querySelector('[data-seat="0"]')?.click(); 1`); await sleep(1500); console.log('amigo 1 trocou para o lugar', await B[1].ev(`t3.me`));
  await B[0].shot(process.argv[4] + '/s_sala.png');
  await B[0].ev(`document.querySelector('#t3-go').click(); 1`); await sleep(4000);
  for (const b of B) console.log('começou', await b.ev(`JSON.stringify([duel.on, g.team, g.side, g.seat, g.hero.id, duel.tick])`));
  await B[1].ev(`SIM.orderAt(g, g.hero.x + 180, g.hero.y - 90); SIM.buyItem(g, SIM.suggest(g).id); 1`); await B[2].ev(`SIM.orderAt(g, g.hero.x - 150, g.hero.y + 60); 1`); const x1 = await B[1].ev('g.hero.x');
  await sleep(26000);
  const est = async () => { const out = []; for (const b of B) out.push(await b.ev(`JSON.stringify({ tick: duel.tick, bad: duel.bad, ping: Math.round(t3.ping || 0), dir: t3.links[0]?.direct, net: document.querySelector('#net').innerText, itens: g.hero.items.length, x: Math.round(g.hero.x) })`)); return out; };
  console.log((await est()).join('\n')); console.log('herói do amigo 1 andou de', x1);
  // o estado é igual? compara no mesmo turno
  const hs = []; for (const b of B) hs.push(await b.ev(`JSON.stringify(Object.entries(t3.hash).slice(-6))`)); console.log('retratos:', hs.join('  '));
  await B[N - 1].ev(`location.href = 'about:blank'; 1`); await sleep(9000); console.log('último saiu; no anfitrião:', await B[0].ev(`JSON.stringify(g.M.views.map(V => (V._nick || 'bot') + (V.bot ? '(bot)' : '')))`), 'tick', await B[0].ev('duel.tick'), await B[1].ev('duel.tick + " bad " + duel.bad'));
  await B[0].shot(process.argv[4] + '/s_jogo.png');
  B.forEach((b, i) => console.log('erros', i, b.errs.length ? b.errs.slice(0, 4) : 'nenhum')); for (const b of B) b.ch.kill(); process.exit(0);
})();
