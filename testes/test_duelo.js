// Duelo no mesmo mapa, só as regras (sem navegador): os dois times têm as mesmas armas, e a mesma lista de comandos dá a mesma partida.
// Uso: node testes/test_duelo.js index.html   (ou bastiao.html)
const fs = require('fs'), assert = require('assert');
const html = fs.readFileSync(process.argv[2], 'utf8');
const SIM = new Function('module', html.match(/<script id="sim">([\s\S]*?)<\/script>/)[1] + ';return SIM')(undefined);
const DT = 1 / 30, run = (M, s) => { for (let i = 0; i < Math.round(s / DT); i++) SIM.stepDuel(M, DT); };
const novo = (a = 'brann', b = 'varek') => SIM.newDuel(a, b);

{ // quem bate num campeão vira alvo: o Núcleo dele atira no agressor e esquenta; os soldados dele perseguem
  const M = novo('brann', 'varek'), { b, r } = M; run(M, 1.2);
  const c = b.core; Object.assign(b.hero, { x: c.x + 150, y: c.y + 40, stunT: 0, cd: 9 }); Object.assign(r.hero, { x: c.x + 150, y: c.y - 60, stunT: 0, cd: 0 });
  SIM.orderAt(r, b.hero.x, b.hero.y, b.hero.id); run(M, 1);
  assert(r.hero.agroT > M.t, 'bater no campeão marca o agressor');
  run(M, 2.5); assert(b.coreSrc && b.coreSrc.dealt > 0 && b.coreSrc.heatN >= 2, 'o Núcleo atira no agressor e esquenta a cada tiro seguido');
  const N = novo('brann', 'varek'); run(N, 9.5); const sd = N.b.allies.find(a => a.hp > 0); assert(sd, 'há soldado azul em campo');
  Object.assign(N.b.hero, { x: sd.x + 110, y: sd.y + 40, stunT: 0, cd: 9 }); Object.assign(N.r.hero, { x: sd.x + 110, y: sd.y - 50, stunT: 0, cd: 0 });
  SIM.orderAt(N.r, N.b.hero.x, N.b.hero.y, N.b.hero.id); const d0 = Math.hypot(sd.x - N.r.hero.x, sd.y - N.r.hero.y); run(N, 1.2);
  assert(sd.off && Math.hypot(sd.x - N.r.hero.x, sd.y - N.r.hero.y) < d0 - 20, 'o soldado sai da rota atrás de quem bateu no campeão dele');
}
{ // golpe com preparo: o dano não sai na hora, andar no preparo cancela, e parado o golpe sai
  const M = novo('brann', 'varek'), { b, r } = M; run(M, 1.2);
  const mx = 1100, my = 700; Object.assign(b.hero, { x: mx, y: my, cd: 0, stunT: 0 }); Object.assign(r.hero, { x: mx + 50, y: my, stunT: 0, cd: 9 });
  const hp0 = r.hero.hp; SIM.orderAt(b, r.hero.x, r.hero.y, r.hero.id); run(M, 2 / 30);
  assert(b.hero.wind && r.hero.hp === hp0, 'o golpe começa com preparo e ainda não tirou vida');
  SIM.orderAt(b, mx - 120, my); run(M, 1 / 30); assert(!b.hero.wind && r.hero.hp === hp0, 'andar no preparo cancela o golpe');
  Object.assign(b.hero, { x: mx, y: my, tx: null, ty: null }); SIM.orderAt(b, r.hero.x, r.hero.y, r.hero.id); run(M, 0.5); assert(r.hero.hp < hp0, 'parado, o golpe sai depois do preparo');
}
{ // começo igual para os dois: mesmo ouro, mesmo Núcleo, nenhuma torre pronta, campeão de verdade em cada base
  const M = novo(), { b, r } = M;
  assert(b.gold === r.gold && b.core.hp === r.core.hp && b.lives === 20 && r.lives === 20, 'mesmo ouro e mesmo Núcleo');
  assert(!b.towers.length && !r.towers.length, 'ninguém começa com torre');
  assert(b.hero.id === 'brann' && r.hero.id === 'varek' && r.hero.lvl === 1 && r.hero.items && r.hero.talents, 'os dois são campeões completos');
  run(M, 40); assert(M.wave >= 1 && b.allies.length && r.allies.length, 'os dois times ganham soldados');
  assert(!r.towers.length, 'o vermelho não constrói torre sozinho');
  const half = { b: 0, r: 0 }; for (const S of SIM.SOCKETS) { if (SIM.canBuild(b, S.id)) half.b++; if (SIM.canBuild(r, S.id)) half.r++; }
  assert(Math.abs(half.b - half.r) <= 2 && half.b + half.r === SIM.SOCKETS.length, 'plataformas divididas meio a meio: ' + JSON.stringify(half));
}
{ // torres: cada um constrói só na sua metade, e a plataforma ocupada não aceita a do outro
  const M = novo(), { b, r } = M; b.gold = r.gold = 5000;
  const minha = S => SIM.canBuild(r, S.id), Sr = SIM.SOCKETS.find(minha), Sb = SIM.SOCKETS.find(S => !minha(S));
  assert(SIM.place(r, Sr.id, 'cannon'), 'vermelho constrói na metade dele'); assert(!SIM.place(r, Sb.id, 'cannon'), 'vermelho não constrói na metade azul');
  assert(!SIM.place(b, Sr.id, 'sentinel'), 'azul não constrói em cima da torre vermelha');
  const t = r.towers[0]; assert(SIM.upgrade(r, t) && t.lvl === 1, 'vermelho melhora a torre dele');
  assert(b.etowers.includes(t), 'para o azul, é torre inimiga');
}
{ // campeão contra campeão: dano dos dois lados, morte, prêmio de quem matou e renascimento na própria base
  const M = novo(), { b, r } = M, hb = b.hero, hr = r.hero;
  hb.x = hr.x = 1100; hb.y = 700; hr.y = 760; const b0 = hb.hp, r0 = hr.hp;
  run(M, 3); assert(hr.hp < r0, 'azul acerta o vermelho'); assert(hb.hp < b0, 'vermelho acerta o azul');
  const g0 = b.gold, x0 = hb.xp, l0 = hb.lvl; hr.hp = 1; b.events.length = r.events.length = 0; run(M, 2);
  assert(hr.dead && b.gold > g0 && (hb.xp > x0 || hb.lvl > l0), 'vermelho caiu e o azul ganhou ouro e experiência');
  assert(r.events.some(e => e.k === 'herodown') && b.events.some(e => e.k === 'kill' && e.type === 'inv_varek'), 'cada um ficou sabendo');
  run(M, 11); assert(!hr.dead && Math.hypot(hr.x - r.heroHome.x, hr.y - r.heroHome.y) < 1, 'vermelho renasceu na base dele');
}
{ // habilidades do próprio campeão contra o outro campeão
  const M = novo('kaela', 'ragna'), { b, r } = M;
  r.hero.x = b.hero.x + 150; r.hero.y = b.hero.y; const hp0 = r.hero.hp;
  assert(SIM.cast(b, 'q', r.hero.x, r.hero.y), 'Q da Kaela saiu'); run(M, 0.1); assert(r.hero.hp < hp0, 'Q da Kaela feriu a Ragna');
  b.hero.x = r.hero.x - 60; b.hero.y = r.hero.y; const hp1 = b.hero.hp;
  assert(SIM.cast(r, 'q', b.hero.x, b.hero.y), 'Q da Ragna saiu'); run(M, 0.2); assert(b.hero.hp < hp1, 'Q da Ragna feriu a Kaela');
}
{ // cura na própria base: o cristal cura o azul e o portal cura o vermelho
  const M = novo(), h = M.r.hero; h.hp = 50; h.lastHit = -99; run(M, 3); assert(h.hp > 150, 'vermelho se cura na base dele: ' + Math.round(h.hp));
  const M2 = novo(), h2 = M2.b.hero; h2.x = M2.r.heroHome.x; h2.y = M2.r.heroHome.y + 200; h2.hp = 100; h2.lastHit = -99; run(M2, 1);
  assert(h2.hp < 140, 'longe da própria base o azul não ganha a cura grande: ' + Math.round(h2.hp));
}
{ // nível, loja e talento valem para o vermelho
  const M = novo(), { r } = M; r.gold = 3000;
  const it = SIM.suggest(r); assert(it && SIM.buyItem(r, it.id) && r.hero.items.length === 1, 'vermelho compra item');
  run(M, 10); const lv0 = r.hero.lvl, alvo = M.b.allies.find(a => a.hp > 0); assert(alvo, 'há soldado azul para abater');
  alvo.hp = 1; r.hero.x = alvo.x + 30; r.hero.y = alvo.y; r.hero.xp = 300; run(M, 2); assert(r.hero.lvl > lv0, 'vermelho sobe de nível abatendo');
  r.hero.lvl = 3; if (SIM.talentPending(r.hero)) { const T = SIM.TALENTS[r.hero.talents.length][0]; assert(SIM.pickTalent(r, T.id), 'vermelho escolhe talento'); }
}
{ // portões: o Núcleo fica protegido enquanto os três portões do dono estão de pé
  const M = novo(), { b, r } = M; assert(b.gates.length === 3 && r.gates.length === 3 && b.egates === r.gates, 'três portões por time');
  const h0 = r.core.hp; b.ecore && SIM.stepDuel(M, DT); b.hero.x = r.core.x + 30; b.hero.y = r.core.y + 30; b.hero.focus = r.core.id; run(M, 3);
  assert(r.core.hp === h0, 'Núcleo protegido com os portões de pé');
  const gt = r.gates[1]; b.hero.x = gt.x + 40; b.hero.y = gt.y; b.hero.focus = gt.id; gt.hp = 30; run(M, 3);
  assert(gt.hp <= 0 && b.siege[gt.route] && b.events.some(e => e.k === 'gatedown'), 'portão derrubado dá ouro e fortalece a rota');
}
{ // Núcleo: soldado que chega derruba, e a partida acaba para os dois
  const M = novo(), { b, r } = M; r.core.hp = 8; r.gates[0].hp = 0; run(M, 9);
  const s = b.allies.find(x => x.hp > 0); s.x = r.core.x + 20; s.y = r.core.y + 20; s.d = 5; s.cd = 0; s.hp = s.maxHp = 1e6; M.sq = []; r.allies = []; run(M, 3); // sem soldado vermelho na frente
  assert(M.state === 'over' && b.state === 'won' && r.state === 'lost', 'azul venceu derrubando o Núcleo vermelho');
  assert(b.events.some(e => e.k === 'won') && r.events.some(e => e.k === 'lost'), 'os dois ficaram sabendo');
}
{ // mesma lista de comandos (dos dois times), mesma partida: é disso que a sincronia entre os dois computadores depende
  const jogo = () => { const M = novo('zarin', 'torvald'), { b, r } = M; b.gold = r.gold = 2000;
    const Sb = SIM.SOCKETS.filter(S => SIM.canBuild(b, S.id)), Sr = SIM.SOCKETS.filter(S => SIM.canBuild(r, S.id));
    for (let i = 0; i < 30 * 150; i++) {
      if (i % 240 === 60) { const n = i / 240 | 0; SIM.place(b, Sb[n * 7 % Sb.length].id, SIM.ORDER[n % 5]); SIM.place(r, Sr[n * 5 % Sr.length].id, SIM.ORDER[(n + 2) % 5]); }
      if (i % 200 === 10) SIM.orderAt(b, 700 + (i % 7) * 60, 800 - (i % 5) * 40);
      if (i % 170 === 5) SIM.orderAt(r, 1500 - (i % 9) * 70, 500 + (i % 4) * 90);
      if (i % 260 === 100) SIM.cast(r, 'qwr'[(i / 260 | 0) % 3], b.hero.x, b.hero.y);
      if (i % 310 === 150) SIM.cast(b, 'q', r.hero.x, r.hero.y);
      if (i % 900 === 450) { const s = SIM.suggest(b); if (s?.ok) SIM.buyItem(b, s.id); const s2 = SIM.suggest(r); if (s2?.ok) SIM.buyItem(r, s2.id); }
      SIM.stepDuel(M, DT); b.events.length = r.events.length = 0;
    }
    return JSON.stringify([M.t, M.wave, ...[b, r].map(V => [V.gold, V.core.hp, V.hero.x, V.hero.y, V.hero.hp, V.hero.lvl, V.allies.map(a => [a.id, a.x, a.y, a.hp]), V.towers.map(t => [t.id, t.hp, t.lvl])])]); };
  const a = jogo(), b = jogo(); assert(a === b, 'duas partidas com os mesmos comandos ficaram diferentes'); assert(a.length > 400, 'partida com conteúdo');
}
{ // jogo sozinho e arena contra o bot continuam como eram
  const g = SIM.newGame('brann'); SIM.startArena(g, 'normal'); SIM.callWave(g); assert(g.arena && !g.duel, 'arena normal');
  for (let i = 0; i < 30 * 20; i++) SIM.step(g, DT); const e = g.enemies.find(e => e.type === 'inv_' + g.arena.hero); assert(e, 'campeão do bot no mapa');
  const x0 = e.x, y0 = e.y; for (let i = 0; i < 30 * 6; i++) SIM.step(g, DT); assert(Math.hypot(e.x - x0, e.y - y0) > 5, 'o bot anda sozinho');
}
{ // defesa e aceleração em pontos (formato dos MOBAs), teto suave de velocidade de ataque, e armadura dos campeões crescendo por nível
  const near = (a, b, m) => assert(Math.abs(a - b) < 0.005, `${m}: ${a.toFixed(3)} (esperado ${b.toFixed(3)})`);
  const g1 = SIM.newGame('kaela'); g1.hero.items = ['couro']; near(SIM.heroStats(g1.hero).dr, 0.08, 'uma fonte sozinha vale o mesmo que antes');
  const g2 = SIM.newGame('brann'), h2 = g2.hero; h2.items = ['titan', 'couraca']; h2.talents = ['bronze', 'estrat', 'egide']; h2.buffs = [{ T: 5, dr: 0.35 }]; // 3 de Atena: Égide + Favor de Atena
  const dr = SIM.heroStats(h2).dr; assert(dr > 0.55 && dr < 0.68, 'somar fontes rende cada vez menos em %, sem teto: ' + dr.toFixed(2));
  h2.items.push('grevas'); assert(SIM.heroStats(h2).dr > dr, 'mais defesa sempre ajuda (antes travava em 70%)');
  const g3 = SIM.newGame('kaela'), h3 = g3.hero; h3.items = ['amuleto']; h3.talents = ['furia', 'mensag', 'miseric', 'ira', 'senhor', 'asas']; // Amuleto (10%) + Asas de Hermes (35%)
  near(SIM.heroStats(h3).q.cd / SIM.HEROES.kaela.q.cd, 100 / (100 + SIM.defPts(0.1) + SIM.defPts(0.35)), 'aceleração em pontos: nada se perde num teto');
  const g4 = SIM.newGame('ragna'), h4 = g4.hero; h4.items = ['tempestade', 'arcoc', 'aladas']; h4.talents = ['ligeiro', 'carnica', 'miseric', 'ira', 'senhor', 'avatar']; h4.buffs = [{ T: 5, rateMul: 1.8 }]; h4.hp = 1;
  const base = SIM.HEROES.ragna.lv(h4.lvl).rate; assert(SIM.heroStats(h4).rate >= base / 4 - 1e-9, 'velocidade de ataque para em 4× a base');
  const M = novo('kaela', 'brann'), hr = M.r.hero, golpe = lvl => { hr.lvl = lvl; hr.hp = hr.maxHp = 1e6; run(M, 0.04); const v = hr.hp; SIM.hurt(M.b, hr, 100, 'magic', 0, null); return v - hr.hp; };
  const d1 = golpe(1), d18 = golpe(18); near(d1 / 100, SIM.defCut(11 + 53.85), 'no nível 1 o campeão apanha como antes');
  assert(d18 < d1 * 0.8, `a resistência cresce com o nível: ${d1.toFixed(1)} → ${d18.toFixed(1)} de 100`);
}
console.log('defesa em pontos ok');
{ // regras só dos modos sozinhos não valem no duelo: venda a 100% na mesma rodada e resistência a controle das ondas
  const M = novo(), { r } = M; r.gold = 5000; run(M, 9);
  const S = SIM.SOCKETS.find(S => SIM.canPlace(r, S.id, 'sentinel')), t = SIM.place(r, S.id, 'sentinel');
  assert(SIM.sellValue(t, r) === Math.floor(t.spent * 0.7), 'no duelo a venda é sempre 70%, mesmo na rodada em que a torre foi construída');
  run(M, 3); const s = M.r.allies.find(a => a.hp > 0); assert(s, 'há soldado vermelho no duelo');
  s.stunT = 0.3; s.hp = s.maxHp = 1e6; const h = M.b.hero; h.x = s.x - 120; h.y = s.y; h.qcd = 0; // Brann (azul) salta no soldado: Investida atordoa 1,2 s
  assert(SIM.cast(M.b, 'q', s.x, s.y) && s.stunT > 0.9, 'soldado do duelo já atordoado tem o atordoamento renovado (regra antiga): ' + s.stunT.toFixed(2));
}
{ // 3v3 no mapa grande: seis campeões, comandos e semente iguais dão a mesma partida, prêmio do deus para o time todo, torre só de quem construiu
  SIM.setMap('grande'); const L = SIM.HERO_IDS.slice(0, 6).map((hero, i) => ({ hero, bot: i !== 1 })), foto = M => M.views.map(V => [V.hero.x, V.hero.y, V.hero.hp, V.gold, V.hero.lvl].join()).join('|') + M.seed;
  const A = SIM.newTeam(L, 77), B = SIM.newTeam(L, 77); run(A, 150); run(B, 150); assert(foto(A) === foto(B), '3v3 igual nos dois aparelhos'); assert(A.views.filter(V => V.bot).some(V => V.hero.lvl > 2 && V.hero.items.length), 'bots sobem de nível e compram');
  const C = SIM.newTeam(L, 77); run(C, 5); assert(C.b.mates.length === 3 && C.r.foes.length === 3 && C.b.towers === C.views[1].towers && C.b.core === C.views[2].core, 'time divide torres e Núcleo');
  const me = C.views[1], amigo = C.views[0]; me.gold = 9000; const S = SIM.SOCKETS.find(S => SIM.canPlace(me, S.id, 'sentinel')), t = SIM.place(me, S.id, 'sentinel'); assert(t && amigo.towers.includes(t) && C.r.etowers.includes(t), 'torre vale para o time e é inimiga do outro'); assert(SIM.sell(amigo, t) === 0 && SIM.sell(me, t) > 0, 'só quem construiu vende');
  C.godAt = 0; run(C, 1); const D = C.neutrals.find(m => SIM.ENEMIES[m.type].god); assert(D, 'deus no covil grande'); D.hp = 3; Object.assign(me.hero, { x: D.x - 50, y: D.y, hp: 1e6 }); SIM.orderAt(me, D.x, D.y, D.id); run(C, 3);
  const P = SIM.ENEMIES[D.type].neutral.perk; assert(C.views.slice(0, 3).every(V => V.hero.perks.includes(P)) && !C.views.slice(3).some(V => V.hero.perks.includes(P)), 'prêmio do deus vai para o time inteiro, e só para ele');
  const W2 = SIM.newTeam(L, 3); W2.r.core.hp = 1; W2.r.gates[0].hp = 0; Object.assign(W2.views[1].hero, { x: W2.r.core.x - 60, y: W2.r.core.y + 60, hp: 1e6, focus: W2.r.core.id }); for (const V of W2.views.slice(3)) Object.assign(V.hero, { dead: true, respawn: 99 }); run(W2, 4); /* os vermelhos fora: o golpe tem preparo e eles matariam antes */ assert(W2.state === 'over' && W2.winner === 'b' && W2.views.slice(0, 3).every(V => V.state === 'won') && W2.views[5].state === 'lost', 'Núcleo caiu: o time inteiro vence');
  SIM.setMap('normal'); assert(SIM.W === 2240 && SIM.SOCKETS.length === 135, 'mapa normal intacto'); console.log('3v3 ok');
}
{ // matemática exata: dentro das regras só + − × ÷ e Math.sqrt (iguais em qualquer navegador); Math.hypot/sin/cos/atan2/** e sorteio ficam de fora
  const regras = html.match(/<script id="sim">([\s\S]*?)<\/script>/)[1].split('\n'), proibido = /Math\.(hypot|sin|cos|tan|asin|acos|atan2?|exp|expm1|log\w*|pow|cbrt|sinh|cosh|tanh|random)\b|\*\*|Date\b|performance\./;
  const ruins = regras.map((l, i) => [i + 1, l]).filter(([, l]) => proibido.test(l.replace(/\/\/.*$/, '')) && !/só nos modos sozinhos/.test(l)); // a marca libera contas que nunca rodam no duelo
  assert(!ruins.length, 'conta que pode variar entre navegadores dentro das regras:\n' + ruins.map(([i, l]) => `  linha ${i} do bloco de regras: ${l.trim().slice(0, 90)}`).join('\n'));
  const E = SIM.exactMath; let pior = 0;
  for (let i = 0; i < 2000; i++) { const t = (i / 2000 - 0.5) * 30, x = Math.cos(i) * 900, y = Math.sin(i * 1.7) * 900;
    pior = Math.max(pior, Math.abs(E.sin(t) - Math.sin(t)), Math.abs(E.cos(t) - Math.cos(t)), Math.abs(E.atan2(y, x) - Math.atan2(y, x)), Math.abs(E.hyp(x, y) - Math.hypot(x, y)) / 1000); }
  assert(pior < 1e-9, 'as contas exatas batem com as do navegador: diferença ' + pior);
}
console.log('matemática exata ok');
console.log('duelo ok');
