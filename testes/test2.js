// Testa a simulação do Bastião v2 sem navegador: regras + robôs jogando as 40 rodadas.
const fs = require('fs'), assert = require('assert');
const html = fs.readFileSync(process.argv[2], 'utf8');
const code = html.match(/<script id="sim">([\s\S]*?)<\/script>/)[1];
const SIM = new Function('module', code + ';return SIM')(undefined);
const { TOWERS, SOCKETS, LANES } = SIM;

// regras básicas
{
  console.log('plataformas:', SOCKETS.length, 'especiais:', SOCKETS.filter(S => S.bonus).map(S => S.bonus[0] + '@' + S.x + ',' + S.y).join(' '), '| rotas:', LANES.map(L => Math.round(L.len)).join('/'));
  const g = SIM.newGame();
  const t = SIM.place(g, 0, 'sentinel'); assert(t && g.gold === 230);
  assert(!SIM.place(g, 0, 'sentinel'), 'plataforma ocupada');
  assert(SIM.upgrade(g, t) && t.lvl === 1 && t.hp === SIM.TOWER_HP[1]);
  const e = { type: 'siege', hp: 100, maxHp: 100, wave: 1, d: 0, x: 0, y: 0, lane: 1 };
  SIM.hurt(g, e, 10, 'phys', 0); assert.strictEqual(+e.hp.toFixed(2), 96, 'armadura 60%');
  SIM.hurt(g, e, 10, 'magic', 0); assert.strictEqual(+e.hp.toFixed(2), 86, 'mágico ignora armadura');
  assert(SIM.roundGroups(5).some(([k]) => SIM.ENEMIES[k].champ), 'campeão na rodada 5');
  for (let n = 1; n <= 40; n++) for (const [k, c, , l] of SIM.roundGroups(n)) assert(SIM.ENEMIES[k] && c > 0 && LANES[l], 'rodada ' + n);
  // campeão para e ataca torre ao alcance
  const g2 = SIM.newGame(); g2.gold = 9999; g2.state = 'play';
  const L = LANES[1], [x, y] = SIM.posAt(L, 300);
  const near = SOCKETS.map(S => [S, Math.hypot(S.x - x, S.y - y)]).sort((a, b) => a[1] - b[1])[0][0];
  const tw = SIM.place(g2, near.id, 'glacial'); g2.hero.x = g2.hero.y = -999;
  g2.enemies.push({ id: 999, type: 'vorna', lane: 1, hp: 1e6, maxHp: 1e6, d: 300, x, y, ang: 0, speed: 44, slow: 0, slowT: 0, wave: 1, hcd: 1, acd: 0 });
  for (let i = 0; i < 60 * 60; i++) SIM.step(g2, 1 / 60);
  assert(!g2.towers.includes(tw), 'campeão derruba a torre');
  // campeão derruba a Kaela e ela renasce
  const g3 = SIM.newGame(); g3.state = 'play';
  g3.enemies.push({ id: 998, type: 'drask', lane: 1, hp: 1e6, maxHp: 1e6, d: 300, x, y, ang: 0, speed: 0, slow: 0, slowT: 0, wave: 1, hcd: 1, acd: 0 });
  g3.hero.x = x + 50; g3.hero.y = y;
  let died = false; for (let i = 0; i < 60 * 40; i++) { SIM.step(g3, 1 / 60); if (g3.hero.dead) died = true; }
  assert(died, 'Kaela morre'); g3.enemies = []; for (let i = 0; i < 60 * 12; i++) SIM.step(g3, 1 / 60); assert(!g3.hero.dead, 'Kaela renasce');
}

// especializações, bônus de plataforma, acampamentos
{
  const g = SIM.newGame(); g.gold = 99999;
  const t = SIM.place(g, 0, 'cannon'); SIM.upgrade(g, t); SIM.upgrade(g, t);
  assert(!SIM.upgrade(g, t), 'nível 3 pede ramo'); assert(SIM.upgrade(g, t, 'b') && t.spec === 'b' && t.lvl === 3 && SIM.stats(t).burn === 18);
  assert(SIM.upgrade(g, t) && t.lvl === 4 && !SIM.upgrade(g, t), 'nível 5 é o máximo');
  const hill = SOCKETS.find(S => S.bonus === 'hill'), h = SIM.place(g, hill.id, 'sentinel'); assert(Math.abs(SIM.stats(h).range - 195) < 1e-9, 'colina +30%');
  { const alt = SOCKETS.find(S => S.bonus === 'altar'), A = SIM.place(g, alt.id, 'sentinel'), B = SIM.TOWERS.sentinel.levels[0]; if (A) assert(Math.abs(SIM.stats(A).dmg - B.dmg * 1.3) < 1e-9 && Math.abs(SIM.stats(A).rate - B.rate * 0.8) < 1e-9, 'altar +30% de dano e tiro mais rápido'); }
  assert(g.neutrals.length === SIM.SLOTS_J && new Set(g.neutrals.map(m => m.x + ',' + m.y)).size === SIM.SLOTS_J && g.neutrals.every(m => SIM.JUNGLE.includes(m.type)), 'cinco bichos sorteados, cada um num ponto');
  { const jeito = n => SIM.newGame('kaela', 'classico', n).neutrals.map(m => m.type + m.x + m.sorte).join(); assert(jeito(5) === jeito(5), 'mesma semente, mesma selva'); assert(new Set([1, 2, 3, 4, 5, 6].map(jeito)).size === 6, 'sementes diferentes, selvas diferentes'); }
  { const n = {}, so = [0, 0, 0]; for (let k = 1; k < 200; k++) for (const m of SIM.newGame('kaela', 'classico', k).neutrals) { n[m.type] = (n[m.type] || 0) + 1; so[m.sorte]++; } assert(Object.keys(n).length === 7 && so[0] > 600 && so[1] > 150 && so[2] > 40, 'todos os bichos e todas as sortes aparecem: ' + JSON.stringify([n, so])); }
  // deus do covil: nasce no centro aos 3 min e dá o prêmio da história dele
  { const gd = SIM.newGame('brann', 'classico', 9); gd.state = 'play'; gd.countdown = 1e9; gd.t = SIM.LAIRT.first - 1; for (let i = 0; i < 60; i++) SIM.step(gd, 1 / 30); const D = gd.neutrals.find(m => SIM.ENEMIES[m.type].god); assert(D && D.x === SIM.LAIR.x, 'deus no covil');
    Object.assign(gd.hero, { x: D.x - 60, y: D.y }); D.hp = 5; SIM.orderAt(gd, D.x, D.y, D.id); const o0 = gd.gold; for (let i = 0; i < 90; i++) { gd.hero.hp = 1e9; SIM.step(gd, 1 / 30); }
    assert(gd.hero.perks.includes(SIM.ENEMIES[D.type].neutral.perk) && gd.gold >= o0 + 200 && gd.godAt > gd.t + 200, 'prêmio do deus e volta marcada'); assert(gd.events.some(e => e.k === 'goddown'), 'aviso da queda'); }
  for (const k of SIM.GOD_IDS) { const E = SIM.ENEMIES[k]; assert(E.god.lore && E.god.myth && E.neutral.txt && Object.keys(E.neutral.perk).length, 'deus completo: ' + k); }
  // caça ao cervo: Bênção Rúnica
  const g2 = SIM.newGame('kaela'); g2.state = 'play'; g2.countdown = 1e9; const stag = g2.neutrals[0]; Object.assign(stag, { type: 'stag', sorte: 0, hp: SIM.ENEMIES.stag.hp, maxHp: SIM.ENEMIES.stag.hp });
  g2.hero.lvl = 10; g2.hero.hp = SIM.heroStats(g2.hero).hp; g2.hero.x = stag.x + 100; g2.hero.y = stag.y; SIM.moveHero(g2, stag.x, stag.y);
  for (let i = 0; i < 60 * 90 && g2.runeT === 0; i++) SIM.step(g2, 1 / 60);
  assert(g2.runeT > 0 && !g2.neutrals.includes(stag), 'cervo abatido dá a bênção');
  assert(g2.hero.perks.length === 1 && Math.abs(SIM.heroStats(g2.hero).q.dmg - Math.round((55 + 24 * 9) * 1.1)) <= 1, 'cervo dá +10% nas habilidades');
  // fogo da bombarda queima
  const g3 = SIM.newGame(); g3.state = 'play'; const e = { id: 77, type: 'soldier', lane: 2, hp: 500, maxHp: 500, d: 600, x: 0, y: 0, ang: 0, speed: 0, slow: 0, slowT: 0, stunT: 0, wave: 1, burn: 30, burnT: 3, burnSrc: t };
  g3.enemies.push(e); g3.countdown = 1e9; for (let i = 0; i < 60; i++) SIM.step(g3, 1 / 60); assert(Math.abs(e.hp - 470) < 1, 'queima 30/s');
}

// itens com receita, sugestões e talentos
{
  const g = SIM.newGame('brann'); g.gold = 9000; const h = g.hero, hp0 = SIM.heroStats(h).hp;
  assert(SIM.ITEMS.couraca.cost === 850 && SIM.ITEMS.titan.cost === 850 + 800 + 700, 'preço total da árvore');
  assert(SIM.buyItem(g, 'couro') && SIM.buyItem(g, 'gema') && h.items.length === 2);
  const gold = g.gold; assert(SIM.buyPlan(g, 'couraca').cost === 250, 'com as peças, paga só a receita');
  assert(SIM.buyItem(g, 'couraca') && g.gold === gold - 250 && h.items.join() === 'couraca', 'peças viram o item');
  assert(SIM.heroStats(h).hp === hp0 + 250 && Math.abs(SIM.heroStats(h).dr - (1 - SIM.defCut(SIM.defPts(0.35) + SIM.defPts(0.12)))) < 1e-9, 'couraça: vida e defesa (pontos: 35% + 12% viram 40%)');
  assert(SIM.buyPlan(g, 'titan').cost === 800 + 700, 'lendário: falta o coração e a receita');
  assert(SIM.buyItem(g, 'titan') && h.items.join() === 'titan' && SIM.heroStats(h).hp === hp0 + 600, 'titã');
  for (let i = 0; i < 5; i++) SIM.buyItem(g, 'espada'); assert(h.items.length === 6 && !SIM.buyItem(g, 'gema'), '6 espaços');
  assert(SIM.buyItem(g, 'machado') === false || h.items.length <= 6);
  assert(SIM.buyItem(g, 'eclipse') && h.items.length === 5 && h.items.filter(x => x === 'espada').length === 3, 'eclipse usa 2 espadas do inventário e libera espaço');
  const v = g.gold; assert(SIM.sellItem(g, 1) === 180 && g.gold === v + 180, 'vende por 60%');
  h.hp = 10; assert(SIM.buyItem(g, 'pocao') && h.hp > 300 && h.items.length === 4, 'poção cura sem ocupar espaço');
  // item inicial sai sozinho quando falta espaço
  const g2 = SIM.newGame('kaela'); g2.gold = 9999; SIM.buyItem(g2, 'tomo'); for (let i = 0; i < 5; i++) SIM.buyItem(g2, 'varinha');
  assert(g2.hero.items.length === 6 && SIM.buyItem(g2, 'amuleto') && !g2.hero.items.includes('tomo'), 'inicial vendido para abrir espaço');
  // sugestões: cada função tem caminho; a sugestão sempre é comprável assim que houver ouro
  for (const id of SIM.HERO_IDS) {
    const gs = SIM.newGame(id); gs.gold = 300; let n = 0;
    for (let k = 0; k < 40; k++) { const sg = SIM.suggest(gs); if (!sg) break; gs.gold += sg.cost; assert(SIM.buyItem(gs, sg.id), id + ' compra a sugestão ' + sg.id); n++; gs.wave = 6; }
    assert(n >= 12 && gs.hero.items.filter(x => SIM.ITEMS[x].tier === 3).length >= 3, id + ' monta lendários: ' + gs.hero.items.join());
  }
  // crítico, faísca, corte em arco e fênix
  const gc = SIM.newGame('sylra'); gc.state = 'play'; gc.gold = 99999; SIM.buyItem(gc, 'gume'); SIM.buyItem(gc, 'tempestade');
  assert(SIM.heroStats(gc.hero).crit === 0.25 && SIM.heroStats(gc.hero).onhit === 20, 'crítico e faísca');
  const gr = SIM.newGame('ragna'); gr.state = 'play'; gr.gold = 99999; assert(SIM.buyItem(gr, 'fenix')); gr.hero.x = 1100; gr.hero.y = 700; // longe do cristal, que cura e atira
  gr.enemies.push({ id: 5, type: 'drask', lane: 1, hp: 1e6, maxHp: 1e6, d: 300, x: gr.hero.x + 60, y: gr.hero.y, ang: 0, speed: 0, slow: 0, slowT: 0, stunT: 0, wave: 120, hcd: 1, acd: 0 });
  let rev = 0; for (let i = 0; i < 60 * 300 && !gr.hero.dead; i++) { SIM.step(gr, 1 / 60); if (gr.events.some(e => e.k === 'revive')) rev++; gr.events.length = 0; }
  assert(rev === 1 && gr.hero.dead, 'fênix: renasce uma vez e depois cai');
  { const gt = SIM.newGame('brann'), h = gt.hero;
  assert(!SIM.talentPending(h)); h.lvl = 6; assert(SIM.talentPending(h) && SIM.TALENTS[0].length === 3);
  assert(!SIM.pickTalent(gt, 'estrat'), 'talento de outra faixa'); assert(SIM.pickTalent(gt, 'bronze') && SIM.pickTalent(gt, 'estrat') && !SIM.talentPending(h));
  assert(Math.abs(SIM.heroStats(h).q.cd - 10 * 0.9) < 1e-9, 'estrategista reduz recarga');
  h.hp = 1e9; const dr0 = SIM.heroStats(h).dr; h.lvl = 15; SIM.pickTalent(gt, 'egide'); h.hp = 1e9; /* vida cheia: sem a passiva do Brann */
  const def0 = SIM.defPts(SIM.HEROES.brann.dr); assert(SIM.godCount(h)[1] === 3 && Math.abs(SIM.heroStats(h).dr - (1 - SIM.defCut(def0 + SIM.defPts(0.15) + SIM.defPts(0.1)))) < 1e-9 && SIM.heroStats(h).dr > dr0, 'Égide + Favor de Atena (3 talentos do mesmo deus), somados em pontos de defesa');
  SIM.pickTalent(gt, 'ira'); const lives = gt.maxLives; SIM.pickTalent(gt, 'baluarte'); assert(gt.maxLives === lives + 3, 'baluarte'); }
// efeitos novos: fúria no mesmo alvo, execução, abate que acelera e recarrega, lendário repetido
{ const ga = SIM.newGame('torvald'), h = ga.hero; ga.state = 'play'; h.lvl = 3; SIM.pickTalent(ga, 'furia');
  const alvo = () => ({ id: 77, type: 'soldier', lane: 1, hp: 1e6, maxHp: 1e6, d: 300, x: h.x + 40, y: h.y, ang: 0, speed: 0, slow: 0, slowT: 0, stunT: 0, wave: 1 });
  const e = alvo(); ga.enemies.push(e); const golpe = () => { const a = e.hp; SIM.heroHit(ga, h, e, 100); return a - e.hp; };
  const d1 = golpe(); for (let i = 0; i < 6; i++) golpe(); assert(Math.abs(golpe() / d1 - 1.25) < 1e-6, 'Sangue Quente: +5% por ataque seguido, até 5');
  ga.gold = 99999; assert(SIM.buyItem(ga, 'harpe') && !SIM.buyPlan(ga, 'harpe').ok && SIM.buyPlan(ga, 'harpe').dup, 'um lendário de cada');
  SIM.step(ga, 1 / 60); const e2 = alvo(); e2.id = 78; e2.hp = 2e5; ga.enemies.push(e2); const a = e2.hp; SIM.heroHit(ga, h, e2, 100); assert((a - e2.hp) / d1 > 1.35, 'Foice de Perseu: +40% em quem está abaixo de 30%');
  assert(SIM.buyItem(ga, 'talares')); h.qcd = 5; SIM.step(ga, 1 / 60); const e3 = alvo(); e3.id = 79; e3.hp = 1; ga.enemies.push(e3); SIM.heroHit(ga, h, e3, 100);
  assert(h.buffs.some(b => b.src === 'haste'), 'Talares: abate acelera'); }
}

// 10 campeões, 2 de cada função, 3 habilidades cada; toda habilidade funciona
{
  assert(SIM.HERO_IDS.length === 10);
  const roles = {}; for (const id of SIM.HERO_IDS) { const r = SIM.HEROES[id].role.replace(/[ao]$/, ''); roles[r] = (roles[r] || 0) + 1; }
  assert(Object.values(roles).every(n => n >= 2), JSON.stringify(roles));
  const [lx, ly] = SIM.posAt(LANES[1], 900);
  for (const id of SIM.HERO_IDS) {
    const g = SIM.newGame(id); g.state = 'play'; g.countdown = 1e9; g.gold = 9999; const h = g.hero; h.lvl = 8; h.hp = SIM.heroStats(h).hp; h.x = lx; h.y = ly + 60;
    const tw = SIM.place(g, SOCKETS.map(S => [S, Math.hypot(S.x - lx, S.y - ly)]).sort((a, b) => a[1] - b[1])[0][0].id, 'sentinel'); tw.hp = 100;
    for (let i = 0; i < 8; i++) g.enemies.push({ id: 500 + i, type: i ? 'soldier' : 'vorna', lane: 2, hp: 3000, maxHp: 3000, d: 900 + i * 6, x: lx + i * 4, y: ly, ang: 0, speed: 0, slow: 0, slowT: 0, stunT: 0, wave: 5, hcd: 1, acd: 9 });
    const hp0 = g.enemies.reduce((a, e) => a + e.hp, 0), lives = g.lives = 10;
    for (const k of SIM.SLOTS) { const A = SIM.heroStats(h)[k]; assert(SIM.cast(g, k, lx, ly), `${id} ${k} lança`); assert(!SIM.cast(g, k, lx, ly), `${id} ${k} recarrega`); assert(A.cd > 0 && typeof SIM.HEROES[id][k].desc(A) === 'string'); }
    for (let i = 0; i < 60 * 3; i++) SIM.step(g, 1 / 60);
    const hp1 = g.enemies.reduce((a, e) => a + e.hp, 0) + g.enemies.length * 0;
    const helped = g.lives > lives || tw.hp > 100 || g.tbuffs.length || h.buffs.length;
    assert(hp1 < hp0 || helped, id + ' faz alguma coisa');
  }
  // Égide reforça torres perto da Ilda; armadilha prende; meteoro cai depois de 1s
  const g = SIM.newGame('varek'); g.state = 'play'; g.countdown = 1e9; g.hero.x = lx; g.hero.y = ly + 80;
  g.enemies.push({ id: 900, type: 'soldier', lane: 1, hp: 5000, maxHp: 5000, d: 0, x: 0, y: 0, ang: 0, speed: 0, slow: 0, slowT: 0, stunT: 0, wave: 1, hcd: 1, acd: 9 });
  const [ex, ey] = SIM.posAt(LANES[1], 0); g.enemies[0].x = ex; g.enemies[0].y = ey; g.hero.x = ex + 100; g.hero.y = ey;
  SIM.cast(g, 'w', ex, ey); SIM.step(g, 1 / 60); assert(g.enemies[0].stunT > 1.5, 'armadilha prende');
  const gz = SIM.newGame('zarin'); gz.state = 'play'; gz.countdown = 1e9; gz.hero.x = ex + 400; gz.hero.y = ey; gz.enemies.push({ ...g.enemies[0], id: 901, stunT: 0, hp: 5000 });
  SIM.cast(gz, 'r', ex, ey); SIM.step(gz, 0.5); assert(gz.enemies[0].hp === 5000, 'meteoro ainda no ar'); for (let i = 0; i < 40; i++) SIM.step(gz, 1 / 60); assert(gz.enemies[0].hp < 5000, 'meteoro cai');
  const gi = SIM.newGame('ilda'); gi.state = 'play'; gi.gold = 999; const t1 = SIM.place(gi, 0, 'sentinel'); gi.hero.x = t1.x; gi.hero.y = t1.y + 50; SIM.cast(gi, 'w');
  assert(SIM.towerBuff(gi, t1, 'rate') > 0.3 && SIM.towerBuff(gi, { x: -999, y: -999 }, 'rate') === 0, 'Égide só perto');
}
// PvP: quem envia paga e ganha renda; quem recebe ganha tropas no portal
{
  const a = SIM.newGame('kaela'), b = SIM.newGame('brann'); a.state = b.state = 'play'; a.gold = 500;
  const u = SIM.sendPack(a, 'pelotao'); assert(u && a.gold === 440 && a.sendIncome === 5, 'envio pago');
  assert(!SIM.sendPack(a, 'campeao'), 'sem ouro não envia');
  assert(SIM.receiveUnits(b, u) === 6 && b.queue.length === 6, 'tropas chegam');
  assert(SIM.receiveUnits(b, [['colossus', 3], ['boar', 2], ['__proto__', 1], 'x', ['soldier', 999]]) === 20, 'chefe e neutro não se mandam; limite por envio');
  a.gold = 9999; const c = SIM.sendPack(a, 'campeao'); assert(SIM.ENEMIES[c[0][0]].champ, 'campeão enviado');
  const gold = a.gold; a.wave = 1; a.countdown = 0; SIM.callWave(a); assert(a.gold >= gold + a.sendIncome, 'renda na rodada');
}
// campeão adversário invade: anda, luta e solta habilidade; derrotá-lo dá ouro
{
  for (const id of SIM.HERO_IDS) assert(SIM.ENEMIES['inv_' + id]?.invader === id, 'invasor de ' + id);
  const g = SIM.newGame('kaela'); g.state = 'play'; g.countdown = 1e9; g.gold = 999;
  const a = SIM.newGame('kesh'); a.state = 'play'; a.gold = 999; const u = SIM.sendPack(a, 'invasao'); assert(u && u[0][0] === 'inv_kesh' && !SIM.sendPack(a, 'invasao'), 'invadir: 1 vez por minuto');
  assert(SIM.receiveUnits(g, u) === 1 && g.events.some(e => e.k === 'incoming' && e.inv === 'kesh'), 'invasor entra');
  const [x, y] = SIM.posAt(SIM.LANES[g.queue[0].lane], 500), S = SOCKETS.map(S => [S, Math.hypot(S.x - x, S.y - y)]).sort((p, q) => p[1] - q[1])[0][0]; const t = SIM.place(g, S.id, 'cannon');
  let ab = 0; for (let i = 0; i < 60 * 120 && g.enemies.length + g.queue.length; i++) { SIM.step(g, 1 / 60); ab += g.events.filter(e => e.k === 'ab' && e.foe).length; g.events.length = 0; }
  assert(ab > 0, 'invasor usa habilidade');
  // duelo: o invasor caça o campeão, atordoa, e foge quando está quase morto
  const d = SIM.newGame('brann'); d.state = 'play'; d.countdown = 1e9; SIM.receiveUnits(d, [['inv_ragna', 1, 9]]); d.t = 1; SIM.step(d, 1 / 60);
  const inv = d.enemies[0]; assert(inv && inv.lvl === 9 && Math.round(inv.maxHp) === Math.round(SIM.HEROES.ragna.lv(9).hp * 1.25), 'invasor no nível de quem mandou');
  d.hero.x = inv.x + 300; d.hero.y = inv.y; d.hero.lvl = 12; d.hero.hp = SIM.heroStats(d.hero).hp; const hp0 = d.hero.hp;
  let stun = false, flee = false; for (let i = 0; i < 60 * 60 && d.enemies.length; i++) { SIM.step(d, 1 / 60); if (d.hero.stunT > 0) stun = true; if (d.events.some(e => e.k === 'flee')) flee = true; d.events.length = 0; }
  assert(stun && d.hero.hp < hp0 || d.hero.dead, 'invasor luta com o campeão e atordoa'); assert(flee || !d.enemies.length, 'foge ou cai');
}
// modos: Clássico termina na rodada 40, Survival não tem fim e tem progressões a mais
{
  assert(SIM.newGame('kaela').maxWave === 40 && SIM.newGame('kaela', 'survival').maxWave === Infinity, 'Clássico tem 40 rodadas, Survival é infinito');
  const ar = SIM.newGame('kaela', 'arena'); SIM.startArena(ar, 'normal'); assert(ar.maxWave === Infinity, 'arena não tem limite de rodadas');
  const c = SIM.newGame('kaela'); c.wave = 40; c.queue = []; c.enemies = []; c.countdown = 99; SIM.step(c, 1 / 30); assert(c.state === 'won', 'Clássico: depois da rodada 40, campo limpo é vitória');
}
// ondas sem serrote: a vida da horda (sem campeões e chefes) muda no máximo 25% de uma rodada para a outra
{
  const E = SIM.ENEMIES, vida = G => G.filter(([t]) => !E[t].boss && !E[t].champ).reduce((a, [t, c]) => a + c * (E[t].hp + (E[t].split ? E[t].split.n * E[E[t].split.type].hp : 0)), 0);
  let prev = vida(SIM.roundGroups(4)), pior = 1;
  for (let n = 5; n <= 80; n++) { const v = vida(SIM.roundGroups(n)), r = v / prev; if (Math.abs(r - 1) > Math.abs(pior - 1)) pior = r; prev = v; }
  assert(pior > 0.75 && pior < 1.25, 'pior salto entre rodadas: ' + Math.round(pior * 100 - 100) + '%');
}
// ouro de fim de rodada (uma vez só) e venda a 100% na mesma rodada
{
  const g = SIM.newGame('kaela'); SIM.callWave(g); g.queue = []; g.enemies = []; const o = g.gold;
  SIM.step(g, 1 / 30); assert(g.gold === o + SIM.ROUND_GOLD(1), 'fim da rodada 1 dá 25 + 3×1 de ouro');
  SIM.step(g, 1 / 30); assert(g.gold === o + SIM.ROUND_GOLD(1), 'não paga duas vezes');
  const o2 = g.gold, eb = SIM.earlyBonus(g); SIM.callWave(g); assert(g.gold === o2 + eb && g.paidWave === 1, 'chamar a próxima rodada não paga a anterior de novo');
  const h = SIM.newGame('kaela'); h.gold = 999; const S = SIM.SOCKETS.find(S => SIM.canPlace(h, S.id, 'sentinel')), t = SIM.place(h, S.id, 'sentinel'); SIM.upgrade(h, t);
  assert(SIM.sellValue(t, h) === t.spent, 'construída nesta rodada: devolve tudo'); SIM.callWave(h); assert(SIM.sellValue(t, h) === Math.floor(t.spent * 0.7), 'na rodada seguinte: 70%');
}
// Survival: nível depois do 18, ouro acompanhando a dificuldade, juros, chefe fortalece o Núcleo, torre nível 6
{
  const s = SIM.newGame('kaela', 'survival'), c = SIM.newGame('kaela');
  s.hero.lvl = 18; const d18 = SIM.heroStats(s.hero).dmg, h18 = SIM.heroStats(s.hero).hp; s.hero.lvl = 23;
  assert(Math.abs(SIM.heroStats(s.hero).dmg / d18 - 1.1) < 0.02 && Math.abs(SIM.heroStats(s.hero).hp / h18 - 1.1) < 0.01, 'cada nível acima do 18 dá +2% de dano e de vida');
  const ouro = g => { g.wave = 40; const e = { id: 1, type: 'soldier', hp: 1, maxHp: 1, wave: 40, x: 0, y: 0, lane: 0, d: 0 }; g.enemies = [e]; const o = g.gold; SIM.hurt(g, e, 10, 'phys'); return g.gold - o; };
  const gs = ouro(s), gc = ouro(c), k = SIM.hpScale(40) ** SIM.SURV.gold; assert(gs > gc && Math.abs(gs / gc - k) < 0.25, `ouro por abate na rodada 40: Survival ${gs}, Clássico ${gc} (×${k.toFixed(2)})`);
  assert(SIM.lateHp(s, SIM.SURV.lateFrom) === 1 && Math.abs(SIM.lateHp(s, SIM.SURV.lateFrom + 40) - (1 + 40 * SIM.SURV.late)) < 1e-9 && SIM.SURV.late > 0 && SIM.lateHp(c, 200) === 1, 'Survival: depois da rodada 60 a vida das ondas acelera; no Clássico, não');
  const j = SIM.newGame('kaela', 'survival'); j.wave = 10; j.gold = 1000; SIM.callWave(j); assert(j.gold >= 1000 + SIM.ROUND_GOLD(10) + 50, 'juros: 5% do ouro guardado');
  const b = SIM.newGame('kaela', 'survival'), boss = { id: 2, type: 'colossus', hp: 1, maxHp: 1, wave: 10, x: 0, y: 0, lane: 0, d: 0 }; b.enemies = [boss]; SIM.hurt(b, boss, 10, 'phys');
  assert(b.maxLives === 21 && b.lives === 21, 'chefe derrubado: +1 de vida máxima no Núcleo');
  for (const [g, max] of [[SIM.newGame('kaela', 'survival'), 5], [SIM.newGame('kaela'), 4]]) {
    g.gold = 1e5; const S = SIM.SOCKETS.find(S => SIM.canPlace(g, S.id, 'cannon')), t = SIM.place(g, S.id, 'cannon');
    SIM.upgrade(g, t); SIM.upgrade(g, t); SIM.upgrade(g, t, 'a'); SIM.upgrade(g, t); const up = SIM.upgrade(g, t);
    assert(t.lvl === max && up === (max === 5), max === 5 ? 'Survival: torre chega ao nível 6' : 'Clássico: torre para no nível 5');
    if (max === 5) assert(SIM.stats(t).dmg > SIM.TOWERS.cannon.specs.a.levels[1].dmg * 1.5, 'nível 6 bate mais forte');
  }
}

// resistência a controle nas ondas: atordoado não renova e, quando acaba, fica imune por um instante (sem prender a horda para sempre)
{
  const g = SIM.newGame('kaela'); g.gold = 1e5; SIM.callWave(g); g.queue = [];
  const S = SIM.SOCKETS.find(S => SIM.canPlace(g, S.id, 'storm')); const t = SIM.place(g, S.id, 'storm'); SIM.upgrade(g, t); SIM.upgrade(g, t); SIM.upgrade(g, t, 'b'); SIM.upgrade(g, t);
  for (let i = 0; i < 4; i++) { const S2 = SIM.SOCKETS.find(S => SIM.canPlace(g, S.id, 'glacial')); const t2 = SIM.place(g, S2.id, 'glacial'); SIM.upgrade(g, t2); SIM.upgrade(g, t2); SIM.upgrade(g, t2, 'a'); SIM.upgrade(g, t2); }
  g.queue.push(...Array.from({ length: 30 }, (_, i) => ({ at: g.t + i * 0.3, type: 'siege', wave: 30, lane: i % 6 })));
  let preso = 0, vivo = 0; for (let k = 0; k < 30 * 40; k++) { SIM.step(g, 1 / 30); for (const x of g.enemies) if (x.hp > 0) { vivo++; if (x.stunT > 0) preso++; } }
  assert(vivo > 0 && preso / vivo < 0.6, 'com várias torres de controle, a horda fica presa menos de 60% do tempo: ' + Math.round(preso / vivo * 100) + '%');
}

// ordem de ataque: clique num inimigo faz o campeão ir até ele e atacar esse alvo, mesmo com outro mais perto
{
  const g = SIM.newGame('sylra'); g.state = 'play'; g.countdown = 1e9; const h = g.hero; h.x = 1000; h.y = 700;
  const mk = (id, x, y) => ({ id, type: 'soldier', lane: 1, hp: 500, maxHp: 500, d: 0, x, y, ang: 0, speed: 0, slow: 0, slowT: 0, stunT: 0, wave: 1, hcd: 1, acd: 9 });
  const perto = mk(701, 1060, 700), longe = mk(702, 1500, 700); g.enemies.push(perto, longe);
  assert(SIM.orderAt(g, 1500, 680) === longe && h.focus === 702, 'clique no corpo pega o inimigo');
  for (let i = 0; i < 60 * 6; i++) SIM.step(g, 1 / 60);
  assert(longe.hp < 500 && perto.hp === 500, 'ataca o alvo indicado, não o mais perto'); assert(Math.hypot(h.x - longe.x, h.y - longe.y) <= SIM.heroStats(h).range + 1, 'chega ao alcance e para');
  assert(SIM.orderAt(g, 300, 300) === null && h.focus === null && h.tx === 300, 'clique no chão anda e solta o alvo');
}
// regeneração baixa; cura grande junto do cristal; os cristais atacam
{
  const g = SIM.newGame('brann'); g.state = 'play'; g.countdown = 1e9; const h = g.hero, mx = SIM.heroStats(h).hp;
  h.x = 1100; h.y = 700; h.hp = 100; for (let i = 0; i < 60 * 10; i++) SIM.step(g, 1 / 60);
  assert(h.hp > 100 && h.hp < 100 + 10 * SIM.CORE.regen + 1, 'longe do cristal regenera pouco: ' + h.hp.toFixed(0));
  h.x = SIM.BASE.x + 100; h.y = SIM.BASE.y - 60; h.hp = 100; for (let i = 0; i < 60 * 4; i++) SIM.step(g, 1 / 60);
  assert(h.hp > 100 + mx * 0.5, 'junto do cristal cura rápido: ' + h.hp.toFixed(0));
  const e = { id: 801, type: 'soldier', lane: 1, hp: 5000, maxHp: 5000, d: 0, x: SIM.BASE.x + 150, y: SIM.BASE.y - 50, ang: 0, speed: 0, slow: 0, slowT: 0, stunT: 9, wave: 1, hcd: 1, acd: 9 };
  h.x = 1100; h.y = 700; g.enemies.push(e); let shots = 0; for (let i = 0; i < 60 * 5; i++) { SIM.step(g, 1 / 60); shots += g.events.filter(v => v.k === 'coreshot').length; g.events.length = 0; }
  assert(shots >= 3 && e.hp < 5000, 'o cristal atira em quem chega perto');
  const a = SIM.newGame('kaela'); SIM.startArena(a, 'normal'); SIM.callWave(a); a.queue.length = 0; a.arena.aq.length = 0; a.arena.respawnAt = 1e9; a.hero.x = SIM.SPAWN.x - 150; a.hero.y = SIM.SPAWN.y + 100; const hp0 = a.hero.hp;
  let foe = 0; for (let i = 0; i < 60 * 3; i++) { SIM.step(a, 1 / 60); foe += a.events.filter(v => v.k === 'coreshot' && v.foe).length; a.events.length = 0; }
  assert(foe >= 2 && a.hero.hp < hp0, 'o cristal do bot atira no campeão');
}
const tweak = process.argv[3]; if (tweak) eval(tweak); // ajuste de calibragem pela linha de comando

// robô: plataforma livre que mais cobre as rotas
const samples = []; for (const L of LANES) for (let d = 0; d <= L.len; d += 10) samples.push(SIM.posAt(L, d));
if (process.env.RAPIDO) { console.log('regras ok (sem os robôs)'); process.exit(0); } // RAPIDO=1: só as regras, sem as partidas dos robôs (é o que roda no GitHub a cada PR)
function bestSock(g, range) {
  let best = null, bv = -1;
  for (const S of SOCKETS) {
    if (SIM.towerAt(g, S.id)) continue;
    let v = 0; for (const [px, py] of samples) if (Math.hypot(px - S.x, py - S.y) <= range) v++;
    if (v > bv) { bv = v; best = S; }
  }
  return best;
}
function play(plan, opts = {}) {
  const g = SIM.newGame(opts.hero || 'kaela', opts.mode || 'survival'); let i = 0, next = 0;
  { const [hx, hy] = SIM.posAt(LANES[2], LANES[2].len * 0.62); SIM.moveHero(g, hx + 30, hy - 60); } // campeão no meio do mapa
  const act = () => {
    for (;;) {
      const p = i < plan.length ? plan[i] : opts.tail ? opts.tail[(i - plan.length) % opts.tail.length] : undefined;
      if (p === 'U') {
        // conserta/melhora primeiro a torre mais danificada, senão a mais barata
        const sp = t => t.spec || (t.id % 2 ? 'a' : 'b'), cost = t => SIM.upgradeCost(t, sp(t));
        const t = g.towers.filter(t => cost(t) != null).sort((a, b) => (a.hp / a.maxHp - b.hp / b.maxHp) || cost(a) - cost(b))[0];
        if (!t) { i++; if (i > plan.length + 60) return; continue; }
        if (!SIM.upgrade(g, t, sp(t))) return; i++;
      } else if (p) {
        if (g.gold < TOWERS[p].levels[0].cost) return;
        const S = bestSock(g, TOWERS[p].levels[0].range); if (!S) { i++; continue; }
        SIM.place(g, S.id, p); i++;
      } else return;
    }
  };
  const hero = () => { while (SIM.talentPending(g.hero)) SIM.pickTalent(g, SIM.TALENTS[g.hero.talents.length][0].id); // robô pega o 1º talento
    // usa Q no grupo mais denso ao alcance e R quando vale a pena
    if (!opts.abilities) return;
    const h = g.hero; if (h.dead) return;
    const S = SIM.heroStats(h);
    for (const k of SIM.SLOTS) {
      const A = S[k]; if (h[k + 'cd'] > 0) continue;
      const near = r => g.enemies.filter(e => Math.hypot(e.x - h.x, e.y - h.y) < r).length;
      if (A.kind === 'core') { if (g.lives <= g.maxLives - 3) SIM.cast(g, k); continue; }
      if (A.kind === 'tbuff') { if (near(350) >= 4) SIM.cast(g, k); continue; }
      if (A.kind === 'buff' || A.kind === 'nova' || A.self) { if (near(Math.max(A.r || 0, 220)) >= (k === 'r' ? 6 : 3)) SIM.cast(g, k); continue; }
      if (A.kind === 'exec') { if (g.enemies.some(e => (SIM.ENEMIES[e.type].champ || SIM.ENEMIES[e.type].boss) && Math.hypot(e.x - h.x, e.y - h.y) < A.range)) SIM.cast(g, k); continue; }
      const reach = (A.range || A.len) + 40; let best = null, bc = 0;
      for (const e of g.enemies) { const c = g.enemies.filter(o => Math.hypot(o.x - e.x, o.y - e.y) < 85).length; if (Math.hypot(e.x - h.x, e.y - h.y) < reach && c > bc) { bc = c; best = e; } }
      if (A.repair) { const hurtT = g.towers.find(t => t.hp < t.maxHp * 0.6 && Math.hypot(t.x - h.x, t.y - h.y) < reach); if (hurtT) best = hurtT; }
      if (best && (bc >= (k === 'r' ? 3 : 1) || A.repair)) { const ok = SIM.cast(g, k, best.x, best.y); if (opts.dbg) (g.dbgc ||= {})[k + ok] = ((g.dbgc || {})[k + ok] || 0) + 1; }
    }
    if (h.tx == null && !h.dead && Math.hypot(h.x - hx0, h.y - hy0) > 40) SIM.moveHero(g, hx0, hy0); // volta para o posto depois de renascer ou saltar
  };
  const [hx0, hy0] = (() => { const [x, y] = SIM.posAt(LANES[2], LANES[2].len * 0.62); return [x + 30, y - 60]; })();
  act(); SIM.callWave(g);
  const trail = {};
  while (g.state === 'play' && g.t < 40000 && g.wave <= (opts.ate || 80)) { // Survival: para na rodada 80 para o teste não demorar (o fim de verdade passa da 140)
    SIM.step(g, 1 / 30); g.events.length = 0; trail[g.wave] = g.lives;
    if (g.t >= next) { next += 0.5; act(); hero(); if (opts.dbg && Math.round(g.t) % 60 === 0 && g.t % 1 < .5) console.log('t', Math.round(g.t), 'r', g.wave, 'ouro', g.gold, 'torres', g.towers.length, 'i', i, 'heroi', Math.round(g.hero.x), Math.round(g.hero.y), g.hero.dead, 'cd', g.hero.qcd.toFixed(1), g.hero.wcd.toFixed(1), g.hero.rcd.toFixed(1)); }
  }
  if (opts.dbg) console.log(JSON.stringify(g.dbgc));
  return `${g.state.padEnd(4)} r${String(g.wave).padStart(2)} vidas ${String(g.lives).padStart(2)} torres ${g.towers.length} perdidas ${g.towersLost} campeão nv${g.hero.lvl} | ${[10, 20, 30, 40, 45, 50, 55, 60].map(w => w + ':' + (trail[w] ?? '-')).join(' ')}`;
}
const mix = ['sentinel', 'sentinel', 'glacial', 'cannon', 'U', 'U', 'storm', 'U', 'lance', 'U', 'U', 'cannon', 'storm', 'U', 'U', 'U', 'glacial', 'lance'];
const tail = ['U', 'U', 'storm', 'U', 'lance', 'cannon', 'glacial', 'U', 'sentinel'];
console.log('parado          ', play([]));
console.log('só sentinela    ', play(['sentinel'], { tail: ['sentinel', 'U', 'U'] }));
console.log('misto sem skill ', play(mix, { tail }));
if (process.env.SO) { console.log(play(mix, { tail, abilities: true, hero: process.env.SO, dbg: true })); process.exit(0); }
for (const hero of SIM.HERO_IDS) console.log(('survival ' + hero).padEnd(17), play(mix, { tail, abilities: true, hero }));
for (const hero of SIM.HERO_IDS) console.log(('clássico ' + hero).padEnd(17), play(mix, { tail, abilities: true, hero, mode: 'classico' }));
console.log('regras ok');
