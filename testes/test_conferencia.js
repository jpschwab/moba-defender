// Conferência entre os computadores (o "retrato" de duelHash), sem rede: duas páginas rodam a MESMA partida e comparam os retratos.
// (a) duelo: retratos iguais nas duas, uma suavizando o desenho e a outra não (e uma até com a troca do desenho esquecida no meio);
// (b) desencontro proposital numa coisa que o retrato antigo não via (vida de torre, de bicho, recarga, tiro...) tem de ser acusado e disparar duelBad;
// (c) o mesmo para o 3v3 (seis bots, a página faz o papel de quem criou a sala, sem convidados).
// Uso: node testes/test_conferencia.js [index.html]    (tem que terminar com "conferência ok")
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');
const ARQ = path.resolve(process.argv[2] || path.join(__dirname, '..', 'index.html'));
const URL0 = require('url').pathToFileURL(ARQ).href;
const LANCA = process.env.CHROME ? { executablePath: process.env.CHROME } : {};
let falhas = 0;
const check = (n, c, x = '') => { console.log((c ? 'OK      ' : 'FALHOU  ') + n, x); if (!c) falhas++; };

async function abre(b) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }), erros = [];
  p.on('pageerror', e => erros.push(e.message));
  await p.goto(URL0); await p.waitForTimeout(1000);
  return { p, erros };
}
// duelo local: os dois campeões viram bots desde o começo (igual nas duas páginas: compram, constroem, caçam, lançam habilidades), para a partida ter de tudo.
// No duelo 1v1 o comando ['bot'] vindo da rede é recusado (v82), então o teste liga os bots direto.
const duelo = p => p.evaluate(() => {
  store.set('tutDone', true); duelReset(); duel.host = true; pvp.foeP = { hero: 'kesh' }; duelBegin({ d: 2, a: 'kaela', b: 'kesh', s: 7 });
  Object.defineProperty(duel, 'got', { get: () => 1e9, set() { } }); overlay.hidden = true; try { tutEnd(); } catch { }
  duel.M.b.seat = duel.M.r.seat = 0; duel.M.b.bot = duel.M.r.bot = true; // seat: o bot foi feito para o 3v3 e usa o lugar na mesa
});
const tres = p => p.evaluate(() => {
  store.set('tutDone', true); t3.host = true; t3.links = [];
  t3Begin(['kaela', 'kesh', 'kaela', 'kesh', 'kaela', 'kesh'].map((hero, i) => ({ nick: 'b' + i, hero, bot: true })), 11, 0); try { tutEnd(); } catch { }
});
// anda a partida na mão até o turno `ate`, guardando todos os retratos; `sujo`: antes de cada passo deixa o desenho suavizado "esquecido"
// (como se um quadro tivesse parado no meio), e de vez em quando desenha de verdade, como a tela faz
const anda = (p, ate, sujo) => p.evaluate(([ate, sujo]) => {
  paused = true; const H = {}, alvo = ate * TPT;
  while (duel.tick <= alvo) {
    if (sujo) { const acc = duel.acc; duel.acc = TICK * 0.5; suaveEntra(); duel.acc = acc; if (duel.tick % 45 === 0) { suaveSai(); suaveEntra(); try { draw(); } catch { } } }
    const t0 = duel.tick; duelStep(TICK);
    if (t0 % TPT === 0 && (t0 / TPT) % 30 === 0) H[t0 / TPT] = duel.t3 ? t3.hash[t0 / TPT] : duel.hash[t0 / TPT];
    if (duel.tick === t0) break; // parou (não devia)
  }
  suaveSai(); return H;
}, [ate, sujo]);
const resumo = p => p.evaluate(() => { const M = duel.M; return { torres: M.views.reduce((s, V) => s + V.towers.length, 0), bichos: M.neutrals.length, deus: M.neutrals.some(m => SIM.ENEMIES[m.type].god), tiros: M.views.reduce((s, V) => s + V.shots.length, 0), itens: M.views.reduce((s, V) => s + V.hero.items.length, 0), soldados: M.views.reduce((s, V) => s + V.allies.length, 0), t: Math.round(M.t) }; });
const iguais = (A, B) => { const ks = Object.keys(A); return ks.length > 0 && ks.every(k => A[k] === B[k]) && Object.keys(B).length === ks.length; };

// o retrato de antes desta versão (só para mostrar que ele não via a mudança)
const ANTIGO = `(() => { const M = duel.M; let v = M.t * 30 + M.wave * 7 + M.seed % 997;
  for (const V of M.views) { const h = V.hero; v += V.gold * 7 + V.core.hp * 3 + V.allies.length * 29 + V.towers.length * 53 + h.x + h.y * 3 + h.hp * 5 + h.lvl * 101; for (const a of V.allies) v += a.x * 2 + a.y + a.hp; }
  return Math.round(v) % 1000003; })()`;

// mudanças que o retrato antigo não via; cada uma só numa das páginas
const MEXE = {
  'vida de uma torre': () => { const t = duel.M.views.flatMap(V => V.towers)[0]; if (!t) return false; t.hp -= 1; return true; },
  'nível de uma torre': () => { const t = duel.M.views.flatMap(V => V.towers).find(t => t.lvl < 2); if (!t) return false; t.lvl += 1; return true; },
  'vida de um bicho da mata': () => { const m = duel.M.neutrals.find(m => !SIM.ENEMIES[m.type].god); if (!m) return false; m.hp -= 1; return true; },
  'posição de um bicho': () => { const m = duel.M.neutrals[0]; if (!m) return false; m.x += 0.5; return true; },
  'vida de um portão': () => { duel.M.b.gates[1].hp -= 1; return true; },
  'recarga de habilidade': () => { duel.M.r.hero.qcd += 0.25; return true; },
  'item do campeão': () => { const h = duel.M.b.hero; if (!h.items.length) return false; h.items.push(h.items[0]); return true; },
};

// (b) completo: cada mudança numa página nova, e duelBad dispara quando o retrato chega pela "rede"
async function desencontro(b, nome, monta, ate, t3) {
  for (const [o_que, f] of Object.entries(MEXE)) {
    const A = await abre(b), B = await abre(b);
    await monta(A.p); await A.p.evaluate('paused = true'); await monta(B.p); await B.p.evaluate('paused = true'); // daqui em diante só na mão
    await anda(A.p, ate - 1, false); await anda(B.p, ate - 1, false);
    const antes = await Promise.all([A.p, B.p].map(p => p.evaluate(ANTIGO)));
    const ok = await B.p.evaluate(`(${f})()`);
    if (!ok) { check(`[${nome}] ${o_que}: há o que mexer`, false); await A.p.close(); await B.p.close(); continue; }
    const velhoB = await B.p.evaluate(ANTIGO);
    const hA = (await anda(A.p, ate, false))[ate], hB = (await anda(B.p, ate, false))[ate];
    const bad = await A.p.evaluate(([T, h, eh3]) => {
      if (eh3) { t3.foeHash = [T, h]; t3Compare(); } else duelRecv({ t: T, f: T, a: T, c: {}, h: [T, h] }); // como chega da rede
      return duel.bad;
    }, [ate, hB, t3]);
    check(`[${nome}] ${o_que}: retratos diferentes, o antigo era igual, e duelBad disparou`, hA !== hB && antes[0] === antes[1] && velhoB === antes[0] && bad, `${hA} x ${hB}; antigo ${antes[0]} -> ${velhoB}`);
    await A.p.close(); await B.p.close();
  }
}

(async () => {
  if (!fs.existsSync(ARQ)) { console.error('não achei', ARQ); process.exit(1); }
  console.log('jogo:', URL0);
  const b = await chromium.launch(LANCA);
  const tempo = Number(process.env.TURNOS) || 3000; // 3000 turnos = 200 s de partida: torres, rodadas, bichos e o deus do covil
  try {
    for (const [nome, monta, t3] of [['duelo', duelo, false], ['3v3', tres, true]]) {
      const A = await abre(b), B = await abre(b), erros = [A.erros, B.erros];
      await monta(A.p); await monta(B.p);
      await B.p.evaluate(() => { suaveEntra = () => { }; }); // B nunca suaviza o desenho
      await Promise.all([A.p, B.p].map(p => p.waitForFunction(() => duel.tick > 620, null, { timeout: 120000 })));
      const r0 = await Promise.all([A.p, B.p].map(p => p.evaluate(() => { paused = true; const H = {}; for (let T = 0; T <= 300; T += 30) H[T] = duel.t3 ? t3.hash[T] : duel.hash[T]; return H; })));
      check(`[${nome}] turnos 0 a 300 com o laço de verdade (quadros e desenho): retratos iguais, uma suaviza e a outra não`, iguais(r0[0], r0[1]) && Object.keys(r0[0]).length === 11 && Object.values(r0[0]).every(Number.isInteger), JSON.stringify(r0[0]).slice(0, 100));
      const hA = await anda(A.p, tempo, true), hB = await anda(B.p, tempo, false), comuns = Object.keys(hA).filter(k => k in hB), dif = comuns.filter(k => hA[k] !== hB[k]); // cada página parou o laço num turno diferente
      check(`[${nome}] até o turno ${tempo}, andando na mão, com a troca do desenho esquecida em A: ${comuns.length} retratos iguais`, comuns.length >= tempo / 30 - 15 && !dif.length, dif.slice(0, 5).join(','));
      const ra = await resumo(A.p), rb = await resumo(B.p);
      check(`[${nome}] a partida tem de tudo (torres, bichos, itens)`, ra.torres > 0 && ra.bichos > 0 && ra.itens > 0 && JSON.stringify(ra) === JSON.stringify(rb), JSON.stringify(ra));
      check(`[${nome}] ninguém acusou desencontro`, !(await A.p.evaluate('duel.bad')) && !(await B.p.evaluate('duel.bad')));
      check(`[${nome}] a troca do desenho foi devolvida nos números exatos`, await A.p.evaluate(() => suave.salvo.length === 0));
      check(`[${nome}] sem erros nas páginas`, !erros.flat().length, erros.flat().join(' | '));
      await A.p.close(); await B.p.close();
      await desencontro(b, nome, monta, Math.ceil((Number(process.env.DESENCONTRO) || 1800) / 30) * 30, t3); // num turno de conferência (múltiplo de 30), com torres já construídas
    }
    { // duelo 1v1: o comando ['bot'] vindo do outro computador é recusado (antes virava bot e a partida travava com erro a cada passo)
      const D = await abre(b); await D.p.evaluate(() => { store.set('tutDone', true); duelReset(); duel.host = true; pvp.foeP = { hero: 'kesh' }; duelBegin({ d: 2, a: 'kaela', b: 'kesh', s: 7 }); Object.defineProperty(duel, 'got', { get: () => 1e9, set() { } }); overlay.hidden = true; });
      const r = await D.p.evaluate(() => { paused = true; const V = duel.M.r; duelExec(['bot'], V); let err = null; try { for (let i = 0; i < 120; i++) SIM.stepDuel(duel.M, TICK); } catch (e) { err = String(e); } return { bot: !!V.bot, err }; });
      check('[duelo] comando "bot" vindo da rede é recusado e a partida segue', !r.bot && !r.err, JSON.stringify(r)); await D.p.close();
    }
  } catch (e) { check('rodou até o fim', false, String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); }
  await b.close();
  if (falhas) { console.log(`conferência FALHOU (${falhas})`); process.exit(1); }
  console.log('conferência ok');
})();
