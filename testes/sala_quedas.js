// Quedas na sala 3v3: derruba conexões, congela quem criou, bloqueia servidores. Uso: node sala_quedas.js <url> [caso,caso]
const { spawn } = require('child_process'), path = require('path'), os = require('os');
const { chromeExe, chromeArgs } = require('./navegador');
const URL0 = process.argv[2], SO = process.argv[3]?.split(','), sleep = ms => new Promise(r => setTimeout(r, ms));
const ESPIA = `(() => { const W = window.WebSocket; window.__socks = []; window.__barra = null; window.WebSocket = class extends W { constructor(u, p) { if (window.__barra && window.__barra.test(u)) u = 'ws://127.0.0.1:9/'; super(u, p); window.__socks.push(this); } }; })()`;
async function browser(port) {
  const ch = spawn(chromeExe(), chromeArgs(['--headless=new', `--remote-debugging-port=${port}`, '--user-data-dir=' + path.join(os.tmpdir(), 'chrsq-' + port + '-' + Date.now()), 'about:blank']));
  let t; for (let i = 0; i < 80; i++) { try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); if (t) break; } catch { } await sleep(250); }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let id = 0; const pend = {};
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); return r.result?.exceptionDetails ? 'ERRO ' + r.result.exceptionDetails.exception?.description?.slice(0, 200) : r.result?.result?.value; };
  await send('Runtime.enable'); await send('Page.enable'); await send('Page.addScriptToEvaluateOnNewDocument', { source: ESPIA });
  const abre = async () => { await send('Page.navigate', { url: URL0 }); await sleep(800); for (let i = 0; i < 120; i++) { if (await ev(`!!document.querySelector('#o-3v3')`) === true) break; await sleep(500); }
    await ev(`store.set('tutDone', true); window.__e = elo; window.__log = []; elo = async (c, h, o) => { const t = performance.now(), r = await __e(c, h, o); __log.push((h ? 'cria' : 'entra') + c.slice(-1) + (o.via ? '/' + o.via : '') + '=' + (r.link ? 'ok:' + r.link.kind : r.erro) + ' ' + Math.round(performance.now() - t) + 'ms'); return r; }; 1`); };
  await abre(); return { ch, send, ev, abre };
}
(async () => {
  const A = await browser(9601), B = await browser(9602), C = await browser(9603);
  const nova = async () => { for (const b of [A, B, C]) await b.abre(); await A.ev(`pvp.nick = 'Joao'; t3Show(); t3New(); 1`); for (let i = 0; i < 120 && await A.ev(`!!t3.code && t3.links.length >= 5`) !== true; i++) await sleep(250); return A.ev('t3.code'); };
  const entra = async (X, code, nick) => { await X.ev(`pvp.nick = '${nick}'; heroId = SIM.HERO_IDS[${nick === 'Beto' ? 2 : 3}]; t3Join('${code}'); 1`); for (let w = 0; w < 160; w++) { if (await X.ev(`!!t3.seats || /^(Não|Essa|Sem|O c|A sala)/.test(t3.st)`) === true) break; await sleep(250); } return X.ev(`(t3.seats ? 'ENTROU' : 'FALHOU: ' + t3.st.slice(0, 60)) + '  [' + __log.join(' · ') + ']'`); };
  const derruba = X => X.ev(`__socks.filter(s => /sala/.test(s.url) || /mqtt/.test(s.url)).forEach(s => s.close()); 1`);
  const casos = {
    async normal() { const c = await nova(); return entra(B, c, 'Beto'); },
    async conexao_de_quem_criou_caiu() { const c = await nova(); await derruba(A); await sleep(8000); return entra(B, c, 'Beto'); },
    async so_a_primeira_ligacao_caiu() { const c = await nova(); await A.ev(`__socks.filter(s => /sala|mqtt/.test(s.url))[0].close(); 1`); await sleep(8000); return entra(B, c, 'Beto'); },
    async quem_criou_congelou_9s() { const c = await nova(); A.ev(`const f = performance.now() + 9000; while (performance.now() < f); 1`); await sleep(300); return entra(B, c, 'Beto'); },
    async amigo_sem_servidor_do_rafael() { const c = await nova(); await B.ev(`__barra = /workers.dev/; 1`); return entra(B, c, 'Beto'); },
    async amigo_sem_internet() { const c = await nova(); await B.ev(`__barra = /./; 1`); return entra(B, c, 'Beto'); },
    async amigo_recarrega_a_pagina() { const c = await nova(); const r1 = await entra(B, c, 'Beto'); await B.abre(); await sleep(1000); const r2 = await entra(B, c, 'Beto'); return r1.slice(0, 8) + ' -> ' + r2 + ' lugares ' + await A.ev(`t3.seats.map(o => o.nick || '-').join()`); },
    async dois_ao_mesmo_tempo() { const c = await nova(); const r = await Promise.all([entra(B, c, 'Beto'), entra(C, c, 'Caio')]); return r.join(' || '); },
    async amigo_dentro_e_conexao_caiu() { const c = await nova(); const r = await entra(B, c, 'Beto'); await sleep(4000); await derruba(A); await derruba(B); await sleep(8000); const r2 = await entra(C, c, 'Caio'); return r.slice(0, 8) + ' | Beto depois: ' + await B.ev(`t3.seats ? 'na sala' : t3.st`) + ' | Caio: ' + r2 + ' lugares ' + await A.ev(`t3.seats.map(o => o.nick || '-').join()`); },
  };
  for (const k of Object.keys(casos)) if (!SO || SO.includes(k)) { let r; try { r = await casos[k](); } catch (e) { r = 'ERRO ' + e.message; } console.log(k + ':', r); await sleep(+(process.env.PAUSA || 15000)); }
  for (const b of [A, B, C]) b.ch.kill(); process.exit(0);
})();
