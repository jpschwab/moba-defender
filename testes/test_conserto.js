// Conserto de sincronia do duelo 1v1, sem servidor: duas páginas (quem criou a sala e o convidado) ligadas por este script, que faz o papel da rede.
// A partida corre com os dois campeões em modo bot; no meio, a página do convidado é adulterada de propósito (ouro, vida de torre, bicho).
// Tem que: acusar o desencontro, mandar a partida de quem criou a sala, o convidado trocar a dele no turno marcado,
// os retratos voltarem a bater, e a partida seguir igual nos dois. Também confere que uma partida recebida com defeito é recusada.
// Uso: node testes/test_conserto.js [index.html]    (tem que terminar com "conserto ok")
const path = require('path');
const { chromium } = require('playwright');
const ARQ = path.resolve(process.argv[2] || path.join(__dirname, '..', 'index.html'));
const URL0 = require('url').pathToFileURL(ARQ).href;
const LANCA = process.env.CHROME ? { executablePath: process.env.CHROME } : {};
let falhas = 0;
const check = (n, c, x = '') => { console.log((c ? 'OK      ' : 'FALHOU  ') + n, x); if (!c) falhas++; };
const espera = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const b = await chromium.launch(LANCA), erros = [], pags = [];
  for (const host of [true, false]) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }), p = await ctx.newPage();
    p.on('pageerror', e => erros.push((host ? 'host: ' : 'convidado: ') + e.message));
    await p.goto(URL0); await p.waitForTimeout(1000); pags.push(p);
  }
  const [H, C] = pags, outra = { 0: C, 1: H };
  // a "rede": cada recado de uma página chega na outra; os de turno (rápidos) às vezes se perdem, como no canal sem fila
  let perde = 0, somePedacos = 0; // somePedacos: quantos pedaços da partida mandada se perdem no caminho
  for (const [i, p] of pags.entries()) await p.exposeBinding('__rede', async (_, m, rapido) => {
    if (rapido && perde && Math.random() < perde) return;
    if (m.duel?.rsp && somePedacos > 0) { somePedacos--; return; }
    setTimeout(() => outra[i].evaluate(m => { try { duelRecv(m.duel); } catch (e) { console.error(e); } }, m).catch(() => { }), 5 + Math.random() * 25);
  });
  const go = { d: 3, a: 'kaela', b: 'kesh', s: 7 };
  for (const [i, p] of pags.entries()) await p.evaluate(([host, go]) => {
    store.set('tutDone', true); sala2.host = host; sala2.conn = { send: m => window.__rede(m, false), fast: m => window.__rede(m, true) };
    duelReset(); duel.host = host; pvp.foeP = { hero: host ? 'kesh' : 'kaela' }; duelBegin(go); overlay.hidden = true; try { tutEnd(); } catch { }
    duel.M.b.seat = duel.M.r.seat = 0; duel.M.b.bot = duel.M.r.bot = true; // os dois campeões jogam sozinhos, igual nas duas páginas
  }, [i === 0, go]);
  const estado = p => p.evaluate(() => ({ T: Math.floor(duel.tick / TPT), bad: duel.bad, rsN: duel.rsN, rsDone: duel.rsDone, hashes: Object.entries(duel.hash).slice(-6), gold: duel.M.b.gold, wave: duel.M.wave }));
  const iguais = async () => { const [a, c] = await Promise.all([estado(H), estado(C)]); const ha = Object.fromEntries(a.hashes), comuns = c.hashes.filter(([t]) => ha[t] != null && +t >= Math.max(a.rsDone, c.rsDone)); /* retratos de antes do último conserto não contam */ return { ok: comuns.length > 0 && comuns.every(([t, h]) => ha[t] === h), comuns: comuns.length, a, c }; };

  perde = 0.05; await espera(12000);
  let r = await iguais(); check('antes: a partida anda igual nas duas páginas', r.ok && !r.a.bad && !r.c.bad && r.a.T > 100, JSON.stringify({ T: r.a.T, comuns: r.comuns }));

  // 1. adultera o convidado: ouro do time azul, vida de uma torre e de um bicho
  await C.evaluate(() => { duel.M.b.gold += 777; const t = duel.M.r.gates[0]; if (t) t.hp -= 50; const m = duel.M.neutrals[0]; if (m) m.hp -= 3; });
  await espera(9000);
  const [a1, c1] = await Promise.all([estado(H), estado(C)]);
  check('o desencontro foi acusado e consertado nos dois lados', a1.rsN === 1 && c1.rsN === 1 && a1.rsDone === c1.rsDone && !a1.bad && !c1.bad, JSON.stringify({ host: a1, conv: c1 }));
  await espera(6000); r = await iguais();
  check('depois do conserto os retratos voltam a bater', r.ok, JSON.stringify({ comuns: r.comuns, a: r.a.hashes, c: r.c.hashes }));
  check('o ouro adulterado sumiu: vale o de quem criou a sala', r.a.gold === r.c.gold, `${r.a.gold} x ${r.c.gold}`);
  const tela = await C.evaluate(() => ({ g: g === duel.M.r, foe: g.foe === duel.M.b, log: [...document.querySelectorAll('#sala-log *, #salalog *')].map(e => e.textContent).join(' | ').slice(-300) }));
  check('o convidado continua jogando com o time dele, na partida nova', tela.g && tela.foe, JSON.stringify(tela));

  // 2. adultera de novo, desta vez no host: o conserto vale para qualquer lado (o certo é sempre o de quem criou a sala)
  somePedacos = 2; await H.evaluate(() => { duel.M.r.hero.hp -= 40; });
  await espera(9000); await espera(5000); r = await iguais();
  check('segundo desencontro (no host) também consertado, mesmo perdendo pedaços da partida no caminho (o convidado pede de novo)', r.a.rsN === 2 && r.c.rsN === 2 && r.ok, JSON.stringify({ a: r.a.rsN, c: r.c.rsN, ok: r.ok, ha: r.a.hashes, hc: r.c.hashes, da: r.a.rsDone, dc: r.c.rsDone }));

  // 3. partida recebida com defeito: recusada sem quebrar a página (e sem tocar em nada fora da partida)
  const def = await C.evaluate(() => {
    const ruins = ['[]', '[{"o":{"M":{"r":1},"T":{"r":2}}},{"o":{"views":{"r":3}}},{"o":{}},{"a":[]}]', '[{"o":{"__proto__":{"r":1}}},{"o":{"polui":1}}]', '[{"o":{"M":{"f":["constructor","constructor"]}}}]', 'não é json'];
    const res = ruins.map(t => { try { const M = estadoCarrega(t); return M === null ? 'recusada' : 'aceitou'; } catch { return 'recusada'; } });
    return { res, polui: ({}).polui === undefined };
  });
  check('partida com defeito é recusada e nada vaza para fora dela', def.res.every(x => x === 'recusada') && def.polui, JSON.stringify(def));
  check('sem erros nas páginas', !erros.length, erros.join(' | '));
  await b.close();
  console.log(falhas ? `conserto FALHOU (${falhas})` : 'conserto ok'); process.exit(falhas ? 1 : 0);
})();
