// Testes da tela no navegador (Playwright): teclas, câmera, controle, duelo, movimento suave, mapa de teclas,
// tutorial, som, cronômetro e níveis. Também roda as regras extras sem navegador.
// Uso: node testes/test_tela.js [index.html]    (tem que terminar com "tela ok")
// Outro navegador: CHROME=<caminho> node testes/test_tela.js
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');
const ARQ = path.resolve(process.argv[2] || path.join(__dirname, '..', 'index.html'));
const URL0 = require('url').pathToFileURL(ARQ).href;
const LANCA = process.env.CHROME ? { executablePath: process.env.CHROME } : {};

let falhas = 0, grupo = '';
const check = (n, c, x = '') => { console.log((c ? 'OK      ' : 'FALHOU  ') + `[${grupo}] ` + n, x); if (!c) falhas++; };

// página nova (contexto próprio: armazenamento limpo) já com o jogo aberto
async function abre(b, vp = { width: 1600, height: 900 }, espera = 1200, url = URL0) {
  const p = await b.newPage({ viewport: vp }), erros = [];
  p.on('pageerror', e => erros.push(e.message));
  p.on('console', m => { if (/Content Security Policy/i.test(m.text())) erros.push('CSP bloqueou: ' + m.text()); }); // a CSP do index.html não pode barrar nada do próprio jogo
  await p.goto(url); await p.waitForTimeout(espera);
  return { p, erros, ev: s => p.evaluate(s) };
}
const classico = p => p.evaluate(() => { store.set('tutDone', true); newRun('classico'); try { tutEnd(); } catch { } });
const duelo = p => p.evaluate(() => { store.set('tutDone', true); duelReset(); duel.host = true; pvp.foeP = { hero: 'kesh' }; duelBegin({ d: 2, a: 'kaela', b: 'kesh', s: 7 }); Object.defineProperty(duel, 'got', { get: () => 1e9, set() { } }); overlay.hidden = true; try { tutEnd(); } catch { } });
const semErros = erros => check('sem erros na página', !erros.length, erros.join(' | '));

const TESTES = {
  async teclas(b) {
    const { p, erros, ev } = await abre(b); await classico(p);
    await p.waitForTimeout(500); await p.mouse.move(800, 450);
    await p.keyboard.down('f'); for (let i = 0; i < 5; i++) await p.keyboard.down('f'); await p.keyboard.up('f');
    check('F segurado muda a velocidade uma vez só', await ev('speed') === 2);
    await p.keyboard.down('p'); for (let i = 0; i < 5; i++) await p.keyboard.down('p'); await p.keyboard.up('p');
    check('P segurado pausa uma vez só', await ev('paused') === true); await p.keyboard.press('p');
    check('P de novo despausa', await ev('paused') === false);
    await p.keyboard.press('Control+f'); check('Ctrl+F não mexe na velocidade', await ev('speed') === 2);
    await p.keyboard.press('Shift+Digit1'); const bt = await ev('buildType'), o0 = await ev('SIM.ORDER[0]');
    check('Shift+1 escolhe a torre 1', bt === o0, `buildType=${bt} ORDER[0]=${o0}`);
    await p.keyboard.press('Escape');
    await ev(() => { g.gold = 1e5; const s = SIM.SOCKETS.find(o => SIM.canPlace(g, o.id, SIM.ORDER[0])); SIM.place(g, s.id, SIM.ORDER[0]); const t = SIM.towerAt(g, s.id); SIM.upgrade(g, t); SIM.upgrade(g, t); selected = t; });
    const n0 = await ev("fx.filter(f => f.k === 'banner').length"); await p.keyboard.press('d');
    check('D (melhorar) no nível da especialização avisa e não sobe', await ev('selected.lvl') === 2 && await ev("fx.filter(f => f.k === 'banner').length") > n0);
    await ev(() => { selected.lvl = 0; }); await p.keyboard.press('d'); check('D (melhorar) normal ainda melhora', await ev('selected.lvl') === 1);
    await ev(() => { KEYS.pause = 'p'; keysShow(); }); check('dica de Pausar acompanha a tecla', await ev("$('#b-pause').title") === 'Pausar (P)');
    semErros(erros); await p.close();
  },

  async camera(b) {
    const { p, erros, ev } = await abre(b); await classico(p); await p.waitForTimeout(500);
    const z = await ev('({ zMin, zMax, z: cam.z })'); check('zoom tem alcance (zMax > 2 nesta tela)', z.zMax > 2 && z.zMax > z.zMin * 1.5, JSON.stringify(z));
    await p.mouse.move(800, 450); const z0 = await ev('cam.z');
    await p.mouse.wheel(0, -300); await p.waitForTimeout(40); const zMeio = await ev('cam.z'); await p.waitForTimeout(600); const zFim = await ev('cam.z');
    check('zoom desliza (no meio do caminho e depois chega)', zMeio > z0 && zFim > zMeio && await ev('zoomGoal') === null, `${z0.toFixed(2)} → ${zMeio.toFixed(2)} → ${zFim.toFixed(2)}`);
    for (let i = 0; i < 20; i++) await p.mouse.wheel(0, -500); await p.waitForTimeout(800); check('zoom para no máximo', Math.abs(await ev('cam.z') - await ev('zMax')) < 1e-6);
    for (let i = 0; i < 30; i++) await p.mouse.wheel(0, 500); await p.waitForTimeout(800); check('zoom para no mínimo', Math.abs(await ev('cam.z') - await ev('zMin')) < 1e-6);
    // câmera que segue na 3×
    const lag = async spd => { await ev(`speed = ${spd}; setFollow(true, true); g.hero.x = 400; g.hero.y = 1100; centerOn(400, 1100); SIM.moveHero(g, 1900, 300)`); await p.waitForTimeout(1200);
      return ev(() => { const o = projO(cv.width / 2, cv.height * .55); return Math.round(Math.hypot(cam.x + o.ox / cam.z - g.hero.x, cam.y + o.oy / cam.z - g.hero.y)); }); };
    const l1 = await lag(1), l3 = await lag(3); check('na 3× a câmera não fica muito mais para trás que na 1×', l3 < l1 * 1.6 + 20, `atraso 1×=${l1}px 3×=${l3}px`);
    await ev('setFollow(false, true); speed = 1');
    // rolagem pela borda
    await p.mouse.move(800, 450); await ev('centerOn(1100, 700)');
    const top = await ev(() => { const r = document.querySelector('.hud').getBoundingClientRect(); return { x: r.left + r.width / 2, y: 3, over: document.elementFromPoint(r.left + r.width / 2, 3)?.closest('.hud') != null }; });
    const c0 = await ev('cam.y'); await p.mouse.move(top.x, top.y); await p.waitForTimeout(500); const c1 = await ev('cam.y');
    check('mouse em cima do painel do topo não rola o mapa', !top.over || c1 === c0, `painel no topo: ${top.over}, y ${c0.toFixed(0)} → ${c1.toFixed(0)}`);
    const free = await ev(() => { for (let x = 300; x < innerWidth - 300; x += 20) if (document.elementFromPoint(innerWidth - 2, x) === cv) return x; return null; });
    if (free != null) { await p.mouse.move(800, free); const a = await ev('cam.x'); await p.mouse.move(1598, free); await p.waitForTimeout(500); check('mouse na borda livre do mapa rola', await ev('cam.x') > a); }
    else console.log('        (sem borda livre na direita para testar a rolagem)');
    semErros(erros); await p.close();
  },

  async controle(b) {
    const { p, erros, ev } = await abre(b); await classico(p); await ev('centerOn(g.hero.x, g.hero.y)'); await p.waitForTimeout(400);
    const tela = (wx, wy) => ev(`(() => { const r = cv.getBoundingClientRect(); for (let sy = 0; sy < cv.height; sy += 4) for (let sx = 0; sx < cv.width; sx += 4) { const o = projO(sx, sy), x = o.ox / cam.z + cam.x, y = o.oy / cam.z + cam.y; if (Math.hypot(x - ${wx}, y - ${wy}) < 6) return [r.left + sx * r.width / cv.width, r.top + sy * r.height / cv.height]; } return null; })()`);
    // segurar o botão direito
    const h0 = await ev('[g.hero.x, g.hero.y]'); const A = await tela(h0[0] + 150, h0[1] - 60), B = await tela(h0[0] + 260, h0[1] + 40);
    await p.mouse.move(A[0], A[1]); await p.mouse.down({ button: 'right' }); await p.waitForTimeout(250);
    const alvo1 = await ev('[g.hero.tx, g.hero.ty]'); await p.mouse.move(B[0], B[1], { steps: 5 }); await p.waitForTimeout(300); const alvo2 = await ev('[g.hero.tx, g.hero.ty]');
    await p.mouse.up({ button: 'right' });
    check('segurando o direito, o destino acompanha o mouse', alvo1[0] != null && alvo2[0] != null && Math.hypot(alvo2[0] - alvo1[0], alvo2[1] - alvo1[1]) > 50, JSON.stringify([alvo1.map(Math.round), alvo2.map(Math.round)]));
    await p.waitForTimeout(300); const tx = await ev('g.hero.tx'); await p.mouse.move(A[0], A[1]); await p.waitForTimeout(300);
    const tx2 = await ev('g.hero.tx'); check('soltou, o mouse não manda mais', tx2 === tx || tx2 === null);
    // parar
    await ev('SIM.moveHero(g, g.hero.x + 400, g.hero.y)'); await p.waitForTimeout(150); await p.keyboard.press('s'); await p.waitForTimeout(50);
    const x1 = await ev('g.hero.x'); await p.waitForTimeout(300); check('S para o campeão na hora', await ev('g.hero.tx') === null && Math.abs(await ev('g.hero.x') - x1) < 1);
    await p.keyboard.press('a'); check('A liga o atacar andando', await ev('amode') === true); await p.keyboard.press('Escape');
    // Shift+clique
    await ev('g.gold = 5000'); await p.keyboard.press('1');
    const livres = await ev('SIM.SOCKETS.filter(o => SIM.canPlace(g, o.id, buildType)).slice(0, 40).map(o => [o.id, o.x, o.y])');
    let feitos = 0; for (const [id, x, y] of livres) { if (feitos >= 2) break; const s = await tela(x, y); if (!s) continue; await p.keyboard.down('Shift'); await p.mouse.click(s[0], s[1]); await p.keyboard.up('Shift'); if (await ev(`!!SIM.towerAt(g, ${id})`)) feitos++; }
    const bt = await ev('buildType'); check('Shift+clique constrói e continua com a mesma torre', feitos === 2 && bt !== null, `torres ${feitos}, ainda construindo: ${bt}`);
    // 1/2 na especialização
    const r = await ev(() => { buildType = null; const t = g.towers[0]; g.gold = 1e5; SIM.upgrade(g, t); SIM.upgrade(g, t); selected = t; refresh(true); return [t.lvl, !!document.querySelector('[data-spec="b"] kbd')]; });
    await p.keyboard.press('2'); const ls = await ev('[selected.lvl, selected.spec]');
    check('com a torre esperando o ramo, 2 escolhe o segundo', ls[0] === 3 && ls[1] === 'b', JSON.stringify([r, ls]));
    check('botões do ramo mostram a tecla', r[1]);
    semErros(erros); await p.close();
  },

  async 'parar no duelo'(b) {
    const { p, erros, ev } = await abre(b, undefined); await duelo(p); await p.waitForTimeout(500);
    await ev(() => SIM.orderAt(g, g.hero.x + 800, g.hero.y - 300)); await p.waitForTimeout(700);
    const andando = await ev(() => g.hero.tx != null);
    await p.keyboard.press('s'); await p.waitForTimeout(700);
    const r = await ev(() => ({ tx: g.hero.tx, cmds: Object.values(duel.mine).flat().map(c => c[0]) }));
    check('parar funciona no duelo (vai como comando)', andando && r.tx === null && r.cmds.includes('stop'), JSON.stringify(r));
    semErros(erros); await p.close();
  },

  async 'movimento suave'(b) {
    const { p, erros } = await abre(b, undefined); await duelo(p);
    await p.waitForFunction(() => duel.tick > 300 && g.allies.some(a => a.hp > 0 && !a.fighting), null, { timeout: 60000 });
    const r = await p.evaluate(() => {
      paused = true; // para o laço; daqui em diante o teste anda a partida na mão
      suaveAntes(); SIM.stepDuel(duel.M, TICK);
      const a = g.allies.find(a => a.hp > 0 && !a.fighting), P = suave.prev.get(a), cur = [a.x, a.y], h = g.hero, hc = [h.x, h.y];
      const em = f => { duel.acc = f * TICK; suaveEntra(); const v = [a.x, a.y]; suaveSai(); return v; };
      const v0 = em(0), v5 = em(0.5), v9 = em(0.999);
      return { P, cur, v0, v5, v9, volta: a.x === cur[0] && a.y === cur[1] && h.x === hc[0] && h.y === hc[1], semT: !('t' in a) && !('t' in h), salvo: suave.salvo.length };
    });
    const perto = (u, v) => Math.abs(u[0] - v[0]) < 1e-9 && Math.abs(u[1] - v[1]) < 1e-9;
    check('o soldado andou neste passo', !perto(r.P, r.cur), JSON.stringify([r.P, r.cur]));
    check('no começo do passo aparece onde estava', perto(r.v0, r.P));
    check('na metade aparece no meio do caminho', perto(r.v5, [(r.P[0] + r.cur[0]) / 2, (r.P[1] + r.cur[1]) / 2]), JSON.stringify(r.v5));
    check('no fim aparece quase onde está', Math.hypot(r.v9[0] - r.cur[0], r.v9[1] - r.cur[1]) < 0.01);
    check('depois do desenho os números exatos voltam', r.volta && r.salvo === 0);
    check('nenhum campo novo nas unidades', r.semT);
    semErros(erros); await p.close();
  },

  async 'mapa de teclas'(b) {
    const { p, erros, ev } = await abre(b); await classico(p); await p.waitForTimeout(400); await p.mouse.move(900, 400);
    check('padrão é Q W E, Espaço acompanha, P pausa, D melhora, X vende, S para', await ev("KEYS.q === 'q' && KEYS.w === 'w' && KEYS.r === 'e' && KEYS.center === ' ' && KEYS.pause === 'p' && KEYS.upgrade === 'd' && KEYS.sell === 'x' && KEYS.stop === 's' && presetAtivo() === 'padrao'"));
    await ev("$('#b-cfg').click()"); await p.click('[data-preset="antigo"]');
    check('conjunto Antigo (Q W R) aplicado e marcado', await ev("KEYS.r === 'r' && KEYS.pause === ' ' && KEYS.center === 'c' && KEYS.upgrade === 'u' && KEYS.sell === 's' && KEYS.stop === 'h' && presetAtivo() === 'antigo' && $('[data-preset=\"antigo\"]').classList.contains('primary')"));
    await p.click('[data-preset="padrao"]');
    check('Padrão de volta, aplicado e marcado', await ev("KEYS.r === 'e' && KEYS.pause === 'p' && KEYS.center === ' ' && KEYS.upgrade === 'd' && KEYS.sell === 'x' && presetAtivo() === 'padrao' && $('[data-preset=\"padrao\"]').classList.contains('primary')"));
    check('sem tecla repetida no Padrão', await ev('new Set(Object.values(KEYS)).size === Object.keys(KEYS).length'));
    await ev("$('#d-cfg').close()");
    // E e R chamam a habilidade R (de mira; com a Kaela no nível 1 não é de mira, e aí o item "E e R no nível 6" cobre)
    const aim = await ev('SIM.AIMED(SIM.heroStats(g.hero).r)');
    await p.keyboard.press('e'); const viaE = await ev('aiming'); await p.keyboard.press('Escape');
    await p.keyboard.press('r'); const viaR = await ev('aiming'); await p.keyboard.press('Escape');
    check('E e R chamam a habilidade R', aim ? viaE === 'r' && viaR === 'r' : true, `${viaE} ${viaR} (mira: ${aim})`);
    // Espaço segurado prende a câmera no campeão, P pausa
    await ev('centerOn(1800, 300)'); const c0 = await ev('[cam.x, cam.y]');
    await p.keyboard.down(' '); await p.waitForTimeout(700); const c1 = await ev('[cam.x, cam.y]'); const presa = await ev('centerHeld'); await p.keyboard.up(' ');
    check('Espaço segurado leva a câmera ao campeão', presa && Math.hypot(c1[0] - c0[0], c1[1] - c0[1]) > 200 && await ev('paused') === false);
    check('soltou, a câmera fica solta', await ev('centerHeld') === false);
    await p.keyboard.press('p'); check('P pausa', await ev('paused') === true); await p.keyboard.press('p');
    // vender pede duas vezes
    await ev(() => { g.gold = 1e4; const s = SIM.SOCKETS.find(o => SIM.canPlace(g, o.id, SIM.ORDER[0])); SIM.place(g, s.id, SIM.ORDER[0]); selected = SIM.towerAt(g, s.id); });
    await p.keyboard.press('x'); const n1 = await ev('g.towers.length'); await p.keyboard.press('x'); const n2 = await ev('g.towers.length');
    check('X uma vez avisa, duas vezes vende', n1 === 1 && n2 === 0, `${n1} → ${n2}`);
    // lançar ao soltar
    await p.mouse.move(900, 420); await p.mouse.move(905, 425); await ev('release = true; g.hero.qcd = 0'); const qAim = await ev('SIM.AIMED(SIM.heroStats(g.hero).q)');
    await p.keyboard.down('q'); const mirando = await ev('aiming'); await p.keyboard.up('q'); await p.waitForTimeout(100);
    const depois = await ev('aiming'), qcd = await ev('g.hero.qcd');
    check('lançar ao soltar: mira enquanto aperta e lança ao soltar', !qAim || (mirando === 'q' && depois === false && qcd > 0), `mirando=${mirando} recarga=${qcd.toFixed(1)}`);
    // Canhoto e volta ao padrão
    await ev("keysPreset('canhoto')"); check('Canhoto sem tecla repetida', await ev("new Set(Object.values(KEYS)).size === Object.keys(KEYS).length && KEYS.q === 'p' && KEYS.t1 === '0'"));
    await ev("$('#cfg-reset').click()"); check('Voltar ao padrão desfaz tudo', await ev("presetAtivo() === 'padrao' && release === false"));
    semErros(erros); await p.close();
  },

  async 'E e R no nível 6'(b) {
    const { p, erros, ev } = await abre(b); await classico(p);
    await ev(() => { keysPreset('padrao'); g.hero.lvl = 6; g.hero.rcd = 0; });
    await p.mouse.move(900, 420); await p.keyboard.press('e'); const e = await ev(() => [g.hero.rcd, aiming]);
    await ev(() => { g.hero.rcd = 0; aiming = false; }); await p.keyboard.press('r'); const r = await ev(() => [g.hero.rcd, aiming]);
    check('no padrão, E e R lançam (ou miram) a habilidade R', (e[0] > 0 || e[1] === 'r') && (r[0] > 0 || r[1] === 'r'), `E: recarga ${e[0].toFixed(1)} mira ${e[1]} | R: recarga ${r[0].toFixed(1)} mira ${r[1]}`);
    semErros(erros); await p.close();
  },

  async tutorial(b) {
    const { p, erros, ev } = await abre(b); await ev(() => { store.set('tutDone', false); newRun('classico'); }); await p.waitForTimeout(500);
    const st = () => ev("({ i: tut.i, shown: tut.shown, pausa: tutPause, txt: $('#tut-txt').textContent.slice(0, 60), vis: !$('#tut').hidden, btn: $('#tut-ok').textContent, n: $('#tut-n').textContent })");
    let s = await st(); check('dica 1 aparece e pausa', s.i === 0 && s.vis && s.pausa, JSON.stringify(s));
    check('dica 1 mostra a tecla configurada', s.txt.length > 0 && (await ev("$('#tut-txt').textContent")).includes('aperte 1'));
    await p.click('#tut-ok'); s = await st(); check('dica de ação: Continuar tira a pausa e a dica fica (precisa ser feita)', s.i === 0 && s.vis && !s.pausa, JSON.stringify(s));
    await ev(() => { g.gold = 5000; const o = SIM.SOCKETS.find(o => SIM.canPlace(g, o.id, SIM.ORDER[0])); SIM.place(g, o.id, SIM.ORDER[0]); }); await p.waitForTimeout(300);
    s = await st(); check('fez a ação: passa para a dica 2', s.i === 1 && s.pausa, JSON.stringify(s));
    check('dica 2 deixa claro quem ataca', (await ev("$('#tut-txt').textContent")).includes('o seu campeão ataca sozinho'));
    await p.click('#tut-ok'); await ev('tut.moved = true'); await p.waitForTimeout(300);
    // dica 3 (só leitura) aparece quando sai a primeira rodada
    await ev('SIM.callWave(g)'); await p.waitForTimeout(400); s = await st(); check('dica 3 (só leitura) aparece pausando', s.i === 2 && s.pausa, JSON.stringify(s));
    await p.click('#tut-ok'); await p.waitForTimeout(200); s = await st();
    // a caixa some até a próxima dica ter vez (o texto antigo fica guardado nela, escondido) ou já mostra outra dica
    check('dica de leitura: Continuar já passa para a próxima (não repete)', s.i >= 3 && (!s.vis || !s.txt.includes('Os inimigos saem')), JSON.stringify(s));
    // dica do intervalo: aparece uma vez com pausa; se voltar, não pausa de novo
    const k = await ev(() => { const k = TUT.findIndex(T => T.txt.toString().includes('intervalo curto')); tut.i = k; tut.shown = -1; g.brk = true; return k; }); await p.waitForTimeout(200);
    s = await st(); check('dica do intervalo aparece pausando', s.i === k && s.pausa, JSON.stringify(s));
    await ev(() => { g.brk = false; }); await p.waitForTimeout(200); await ev(() => { tutPause = false; g.brk = true; }); await p.waitForTimeout(200);
    s = await st(); check('a mesma dica voltando no próximo intervalo não pausa de novo', s.i === k && !s.pausa, JSON.stringify(s));
    // fim
    await ev(() => { tut.i = TUT.length - 1; tut.shown = -1; g.wave = Math.max(g.wave, 3); }); await p.waitForTimeout(200); await p.click('#tut-ok'); await p.waitForTimeout(300);
    const fim = await ev("({ done: store.get('tutDone', false), banner: fx.some(f => f.k === 'banner' && /concluiu o tutorial/.test(f.txt)), vis: !$('#tut').hidden })");
    check('fim: mensagem de parabéns e tutorial encerrado', fim.done && fim.banner && !fim.vis, JSON.stringify(fim));
    semErros(erros); await p.close();
  },

  async som() {
    // navegador próprio: o som só liga sem clique de verdade com esta opção
    const b = await chromium.launch({ ...LANCA, args: ['--autoplay-policy=no-user-gesture-required'] });
    try {
      const { p, erros, ev } = await abre(b); await classico(p);
      await p.click('#opts > summary'); await p.waitForTimeout(200);
      check('controles de volume aparecem no menu Opções', await p.isVisible('#vol-mus') && await p.isVisible('#vol-sfx'));
      await p.click('#b-sound'); await p.waitForTimeout(200);
      const r1 = await ev("({ on: sound.on, music: sound.music, vol: music.vol(), label: $('#b-sound').textContent })");
      check('efeitos desligados e música continua tocando', r1.on === false && r1.music === true && r1.vol > 0, JSON.stringify(r1));
      await p.$eval('#vol-mus', el => { el.value = 40; el.dispatchEvent(new Event('input')); });
      const r2 = await ev("({ vm: sound.volMus, vol: music.vol(), salvo: store.get('volMus') })");
      check('volume da música: 40% vale e fica guardado', Math.abs(r2.vm - 0.4) < 1e-9 && Math.abs(r2.vol - 0.18) < 1e-9 && r2.salvo === 0.4, JSON.stringify(r2));
      await p.click('#b-sound');
      await p.$eval('#vol-sfx', el => { el.value = 25; el.dispatchEvent(new Event('input')); el.dispatchEvent(new Event('change')); });
      const r3 = await ev("({ vs: sound.volSfx, g: sound.master && sound.master.gain.value, salvo: store.get('volSfx') })");
      check('volume dos efeitos: 25% vai para o som e fica guardado', Math.abs(r3.vs - 0.25) < 1e-9 && Math.abs(r3.g - 0.25) < 1e-6 && r3.salvo === 0.25, JSON.stringify(r3));
      await p.reload(); await p.waitForTimeout(1000);
      check('depois de recarregar, os volumes voltam', await ev("$('#vol-mus').value === '40' && $('#vol-sfx').value === '25'"));
      semErros(erros);
    } finally { await b.close(); }
  },

  async cronometro(b) {
    for (const vp of [{ width: 1600, height: 900 }, { width: 1280, height: 720 }]) {
      const { p, erros, ev } = await abre(b, vp); await classico(p);
      await p.waitForTimeout(2200); const t1 = await ev("$('#s-time').textContent");
      check(`${vp.width}px: cronômetro anda`, /^0:0[1-3]$/.test(t1), t1);
      await ev("$('#b-pause').click()"); const a = await ev("$('#s-time').textContent"); await p.waitForTimeout(1500); const bb = await ev("$('#s-time').textContent");
      check(`${vp.width}px: para na pausa`, a === bb, `${a} → ${bb}`); await ev("$('#b-pause').click()");
      await ev('g.t = 3725'); await p.waitForTimeout(100); check(`${vp.width}px: passa de uma hora`, await ev("$('#s-time').textContent") === '1:02:05');
      const box = await ev("(() => { const r = $('#s-time').getBoundingClientRect(), c = document.querySelector('.controls').getBoundingClientRect(); return { r: r.right, c: c.left, vis: r.width > 0 }; })()");
      check(`${vp.width}px: cabe na barra sem encostar nos botões`, box.vis && box.r < box.c, JSON.stringify(box));
      semErros(erros); await p.close();
    }
  },

  async 'cronômetro no duelo'(b) {
    const { p, erros, ev } = await abre(b, undefined); await duelo(p); await p.waitForTimeout(2500);
    const r = await ev(() => ({ txt: $('#s-time').textContent, t: duel.M.t }));
    check('cronômetro anda no duelo', /^0:0[1-3]$/.test(r.txt), JSON.stringify(r));
    semErros(erros); await p.close();
  },

  async 'níveis'(b) {
    const { p, erros, ev } = await abre(b, undefined, 1500);
    check('tela inicial mostra os níveis, Normal marcado', await ev("[...document.querySelectorAll('[data-nivel]')].map(b => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')).join(',')") === 'Fácil,Normal*,Difícil,Lendário');
    await p.click('[data-nivel="dificil"]'); await ev("store.set('tutDone', true)"); await p.click('#o-start'); await p.waitForTimeout(500);
    const r = await ev("({ nivel: g.nivel, lives: g.lives, max: g.maxLives, lbl: $('#s-wave').previousElementSibling.textContent })");
    check('Difícil: 15 vidas e nome na barra', r.nivel === 'dificil' && r.lives === 15 && r.max === 15 && r.lbl === 'Rodada · Difícil', JSON.stringify(r));
    const hp = await ev("(() => { const e1 = SIM.newGame('kaela', 'classico', 1, 'normal'), e2 = SIM.newGame('kaela', 'classico', 1, 'dificil'); e1.state = e2.state = 'play'; e1.countdown = e2.countdown = 0; for (let i = 0; i < 91; i++) { SIM.step(e1, 1/30); SIM.step(e2, 1/30); } return [e1.enemies[0]?.maxHp, e2.enemies[0]?.maxHp]; })()");
    check('inimigo do Difícil tem 15% mais vida', hp[0] && Math.abs(hp[1] / hp[0] - 1.15) < 1e-9, JSON.stringify(hp));
    check('Survival ignora o nível', await ev("SIM.newGame('kaela', 'survival', 1, 'lendario').nivel === 'normal' && SIM.newGame('kaela', 'survival', 1, 'lendario').lives === 20"));
    await p.reload(); await p.waitForTimeout(1500);
    check('o nível escolhido fica guardado', await ev("document.querySelector('[data-nivel=\"dificil\"]').getAttribute('aria-pressed')") === 'true');
    semErros(erros); await p.close();
  },

  // regras sem navegador (salto na borda, empurrão, lentidão dos bichos)
  async 'chão guardado'(b) { // com a câmera parada o chão vem de uma cópia; ela tem que ser igual ao chão desenhado na hora e se refazer ao mexer a câmera
    // pelo http: aberto como arquivo, o navegador não deixa ler os pixels do chão
    const DIR = path.dirname(ARQ), srv = require('http').createServer((q, r) => { const f = path.join(DIR, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { html: 'text/html', js: 'text/javascript', webp: 'image/webp', png: 'image/png', woff2: 'font/woff2' }[f.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
    await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
    const { p, erros, ev } = await abre(b, undefined, 2500, `http://127.0.0.1:${srv.address().port}/${path.basename(ARQ)}`); await classico(p); await ev('paused = true; centerOn(1100, 700)'); await p.waitForTimeout(400);
    const igual = () => ev(() => { const t = document.createElement('canvas'); t.width = wcv.width; t.height = wcv.height; const c = t.getContext('2d', { alpha: false });
      c.fillStyle = '#071018'; c.fillRect(0, 0, t.width, t.height); c.drawImage(bg, cam.x * BG_S, cam.y * BG_S, t.width / cam.z * BG_S, t.height / cam.z * BG_S, 0, 0, t.width, t.height);
      const a = c.getImageData(0, 0, t.width, t.height).data, o = chao.cv.getContext('2d').getImageData(0, 0, t.width, t.height).data; let dif = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - o[i]) + Math.abs(a[i + 1] - o[i + 1]) + Math.abs(a[i + 2] - o[i + 2]) > 6) dif++;
      return { dif, k: chao.k === `${cam.x},${cam.y},${cam.z},${wcv.width},${wcv.height}` && chao.bg === bg }; });
    let r = await igual(); check('câmera parada: o chão guardado é igual ao desenhado na hora', r.k && r.dif === 0, JSON.stringify(r));
    await ev('cam.x += 137; cam.y += 61; clampCam()'); await p.waitForTimeout(400); r = await igual(); check('mexeu a câmera: o chão guardado se refaz', r.k && r.dif === 0, JSON.stringify(r));
    await ev('zoomAt(800, 450, cam.z * 1.3)'); await p.waitForTimeout(400); r = await igual(); check('zoom: o chão guardado se refaz', r.k && r.dif === 0, JSON.stringify(r));
    semErros(erros); await p.close(); srv.close();
  },
  async 'regras extras'() {
    const src = fs.readFileSync(ARQ, 'utf8'), js = src.split('<script id="sim">')[1].split('</script>')[0], m = { exports: {} };
    new Function('module', js)(m); const S = m.exports;
    let g = S.newGame('kesh', 'classico', 1); g.state = 'play'; const h = g.hero; h.x = 30; h.y = 30; h.qcd = 0;
    S.cast(g, 'q', -500, -500); check('salto para fora fica dentro do mapa', h.x >= 20 && h.y >= 20 && h.x <= S.W - 20, `${h.x.toFixed(0)},${h.y.toFixed(0)}`);
    g = S.newGame('torvald', 'classico', 1); g.state = 'play'; const H = g.hero;
    const inv = Object.keys(S.ENEMIES).find(k => k.startsWith('inv_')); g.enemies.push({ id: 999, type: inv, lane: 0, d: 400, x: 1000, y: 800, hp: 500, maxHp: 500, slow: 0, slowT: 0, stunT: 0, off: true, wave: 1, ang: 0 });
    const e = g.enemies[0], [lx, ly] = S.posAt(S.LANES[0], 400); H.x = e.x - 100; H.y = e.y; H.qcd = 0;
    S.cast(g, 'q', e.x, e.y); const dRota = Math.hypot(e.x - lx, e.y - ly);
    check('empurrão não joga o campeão adversário de volta para a estrada', dRota > 300, `ficou a ${dRota.toFixed(0)} px da rota, está em ${e.x.toFixed(0)},${e.y.toFixed(0)}`);
    check('e o empurra para longe de quem bateu', Math.hypot(e.x - H.x, e.y - H.y) > 0 && e.x > H.x);
    g = S.newGame('kaela', 'classico', 1); g.state = 'play'; g.wave = 1;
    for (let i = 0; i < 60 * 3 && !g.neutrals.length; i++) S.step(g, 1 / 60);
    const n = g.neutrals[0]; check('há bicho na mata para testar', !!n);
    if (n) {
      const c0 = { x: n.x, y: n.y }; n.aggro = true; g.hero.x = n.x + 250; g.hero.y = n.y; g.hero.tx = null;
      const anda = slow => { n.x = c0.x; n.y = c0.y; n.slow = slow; n.slowT = slow ? 5 : 0; n.stunT = 0; S.step(g, 0.5); return Math.hypot(n.x - c0.x, n.y - c0.y); };
      const livre = anda(0), lento = anda(0.5); check('bicho lento anda menos', lento < livre * 0.6, `livre ${livre.toFixed(1)} px, lento ${lento.toFixed(1)} px em 0,5 s`);
      n.slow = 0.5; n.slowT = 0.3; for (let i = 0; i < 30; i++) S.step(g, 1 / 60); check('a lentidão do bicho passa com o tempo', n.slow === 0 && n.slowT <= 0);
    }
  },
};

(async () => {
  if (!fs.existsSync(ARQ)) { console.error('não achei', ARQ); process.exit(1); }
  console.log('jogo:', URL0);
  const b = await chromium.launch(LANCA);
  for (const [nome, f] of Object.entries(TESTES)) {
    grupo = nome; const antes = falhas;
    try { await f(b); } catch (e) { check('rodou até o fim', false, String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); }
    if (falhas > antes) console.log(`        -> ${nome}: ${falhas - antes} falha(s)`);
  }
  await b.close();
  if (falhas) { console.log(`tela FALHOU (${falhas})`); process.exit(1); }
  console.log('tela ok');
})();
