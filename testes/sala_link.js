// O caminho de verdade: um cria a sala clicando, o amigo abre o link ?sala3=CODIGO. Uso: node sala_link.js <url> <foto.png>
const { spawn } = require('child_process'), path = require('path'), os = require('os'), fs = require('fs'), sleep = ms => new Promise(r => setTimeout(r, ms));
const { chromeExe, chromeArgs } = require('./navegador');
const abre = async (port, url) => { const ch = spawn(chromeExe(), chromeArgs(['--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=' + path.join(os.tmpdir(), 'chrsl-' + port + '-' + Date.now()), 'about:blank']));
  let t; for (let i = 0; i < 80 && !t; i++) { try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch { } await sleep(250); }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let id = 0; const p = {}; ws.onmessage = m => { const d = JSON.parse(m.data); p[d.id]?.(d); };
  const send = (method, params = {}) => new Promise(r => { p[++id] = r; ws.send(JSON.stringify({ id, method, params })); }), ev = async e => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result?.result?.value;
  await send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 760, deviceScaleFactor: 1, mobile: false }); await send('Page.navigate', { url }); return { ch, send, ev }; };
(async () => { const url = process.argv[2], A = await abre(9711, url); for (let i = 0; i < 120 && !(await A.ev(`!!document.querySelector('#o-3v3')`)); i++) await sleep(500);
  await A.ev(`document.querySelector('#o-3v3').click(); 1`); await sleep(400); await A.ev(`(i => { i.value = 'João'; i.oninput(); })(document.querySelector('#t3-nick')); document.querySelector('#t3-new').click(); 1`);
  for (let i = 0; i < 80 && !(await A.ev(`!!t3.code`)); i++) await sleep(250); const code = await A.ev('t3.code'), link = await A.ev(`location.origin + location.pathname + '?sala3=' + t3.code`);
  const B = await abre(9712, link); for (let i = 0; i < 160 && !(await B.ev(`typeof t3 !== 'undefined' && !!t3.seats`)); i++) await sleep(250);
  console.log('link', link, '| amigo na sala:', await B.ev('!!t3.seats'), '| lista:', await A.ev(`t3.seats.map(o => o.nick || 'bot').join()`)); await sleep(500);
  fs.writeFileSync(process.argv[3], Buffer.from((await A.send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
  await A.ev(`document.querySelector('#t3-go').click(); 1`); await sleep(4000); console.log('começou:', await A.ev('duel.on'), await B.ev('duel.on')); A.ch.kill(); B.ch.kill(); process.exit(0); })();
