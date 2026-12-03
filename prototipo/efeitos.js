// Efeitos 3D do protótipo. As regras do jogo avisam cada coisa que acontece (g.events: tiro, acerto, explosão, raio, cura, morte, habilidade…),
// os mesmos avisos que o jogo 2D usa para os efeitos dele. Aqui cada aviso vira partículas, ondas de choque, raios e projéteis em 3D.
// Tudo em grupos desenhados de uma vez (InstancedMesh): partículas que brilham, partículas sólidas (fumaça, moedas, pedaços) e raios.
import * as THREE from 'three';

export function criaEfeitos({ cena, cam, SIM, jogo, alturaDe, tipoDe, corHeroi }) {
  const rnd = Math.random, cor = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _a = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0);

  // ---------- partículas ----------
  function pool(max, geo, mat) {
    const inst = new THREE.InstancedMesh(geo, mat, max); inst.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    inst.frustumCulled = false; inst.count = 0; cena.add(inst); return { inst, lista: [], max };
  }
  const brilho = pool(2600, new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  const solido = pool(1200, new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }));
  const lotado = () => brilho.lista.length > 1800 ? .25 : brilho.lista.length > 900 ? .6 : 1; // tela cheia: menos partículas
  // o: x, y (altura), z, cor, n, vel, cima, grav, vida, tam, tam1, espalha, solida, arrasto, gira
  function emite(o) {
    const P = o.solida ? solido : brilho, n = Math.max(1, Math.round((o.n || 1) * (o.solida ? 1 : lotado())));
    for (let i = 0; i < n && P.lista.length < P.max; i++) {
      const a = rnd() * Math.PI * 2, e = rnd() * (o.espalha ?? 1), v = (o.vel || 0) * (.35 + rnd() * .65), up = (o.cima || 0) * (.5 + rnd() * .5);
      const c = Array.isArray(o.cor) ? o.cor[Math.floor(rnd() * o.cor.length)] : o.cor;
      P.lista.push({ x: o.x + Math.cos(a) * e * (o.raio || 0), y: (o.y || 0) + rnd() * (o.alto || 0), z: o.z + Math.sin(a) * e * (o.raio || 0), vx: Math.cos(a) * v + (o.vx || 0), vy: up, vz: Math.sin(a) * v + (o.vz || 0),
        g: o.grav ?? 0, vida: (o.vida || .6) * (.6 + rnd() * .4), max: 0, tam: (o.tam || 4) * (.6 + rnd() * .5), tam1: o.tam1 ?? 0, c: new THREE.Color(c), arr: o.arrasto ?? 1.5, chao: !!o.solida });
      P.lista[P.lista.length - 1].max = P.lista[P.lista.length - 1].vida;
    }
  }
  function anda(P, dt, brilhando) {
    const L = P.lista; let n = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; p.vida -= dt; if (p.vida <= 0) continue;
      const k = Math.exp(-p.arr * dt); p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.chao && p.y < 1) { p.y = 1; p.vy *= -.3; p.vx *= .6; p.vz *= .6; }
      const t = p.vida / p.max, s = p.tam1 + (p.tam - p.tam1) * (brilhando ? t : Math.min(1, t * 3));
      _m.compose(_v.set(p.x, p.y, p.z), _q.setFromAxisAngle(_y, p.x * .05), _s.setScalar(Math.max(.01, s))); P.inst.setMatrixAt(n, _m);
      P.inst.setColorAt(n, brilhando ? cor.copy(p.c).multiplyScalar(Math.min(1, t * 1.6)) : p.c); L[n++] = p;
    }
    L.length = n; P.inst.count = n; P.inst.instanceMatrix.needsUpdate = true; P.inst.instanceColor.needsUpdate = true;
  }

  // ---------- raios (cilindros finos entre dois pontos, brilhando) ----------
  const raios = pool(600, new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).translate(0, .5, 0), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  function raio(a, b, o = {}) { // a, b: [x, altura, z]; o.zigue: quantas quebras
    const pts = [a], n = o.zigue || 0; for (let i = 1; i <= n; i++) { const t = i / (n + 1), d = o.desvio ?? 16; pts.push([a[0] + (b[0] - a[0]) * t + (rnd() - .5) * d, a[1] + (b[1] - a[1]) * t + (rnd() - .5) * d * .6, a[2] + (b[2] - a[2]) * t + (rnd() - .5) * d]); }
    pts.push(b); for (let i = 0; i + 1 < pts.length && raios.lista.length < raios.max; i++) raios.lista.push({ a: pts[i], b: pts[i + 1], vida: o.vida || .25, max: o.vida || .25, larg: o.larg || 2.5, c: new THREE.Color(o.cor || '#ffffff') });
  }
  function andaRaios(dt) {
    const L = raios.lista; let n = 0;
    for (const r of L) { r.vida -= dt; if (r.vida <= 0) continue; const t = r.vida / r.max; _v.set(...r.a); _a.set(r.b[0] - r.a[0], r.b[1] - r.a[1], r.b[2] - r.a[2]); const len = _a.length() || 1;
      _q.setFromUnitVectors(_y, _a.normalize()); _m.compose(_v, _q, _s.set(r.larg * (.4 + t * .6), len, r.larg * (.4 + t * .6))); raios.inst.setMatrixAt(n, _m); raios.inst.setColorAt(n, cor.copy(r.c).multiplyScalar(t)); L[n++] = r; }
    L.length = n; raios.inst.count = n; raios.inst.instanceMatrix.needsUpdate = true; raios.inst.instanceColor.needsUpdate = true;
  }

  // ---------- ondas de choque, arcos de golpe e áreas no chão ----------
  const ondas = [], geoAnel = new THREE.RingGeometry(.82, 1, 40).rotateX(-Math.PI / 2), geoDisco = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), geoArco = new THREE.RingGeometry(.55, 1, 20, 1, -1.1, 2.2).rotateX(-Math.PI / 2);
  function onda(x, z, o = {}) { // o: r0, r1, cor, vida, y, disco, arco (ângulo), alfa
    const m = new THREE.Mesh(o.arco != null ? geoArco : o.disco ? geoDisco : geoAnel, new THREE.MeshBasicMaterial({ color: o.cor || '#ffffff', transparent: true, opacity: o.alfa ?? .9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(x, o.y ?? 2, z); if (o.arco != null) m.rotation.y = -o.arco; cena.add(m); ondas.push({ m, r0: o.r0 ?? 5, r1: o.r1 ?? 60, vida: o.vida || .5, max: o.vida || .5, alfa: o.alfa ?? .9, fica: !!o.fica, sobe: o.sobe || 0 });
  }
  function andaOndas(dt) {
    for (let i = ondas.length - 1; i >= 0; i--) { const o = ondas[i]; o.vida -= dt; if (o.vida <= 0) { cena.remove(o.m); o.m.material.dispose(); ondas.splice(i, 1); continue; }
      const t = 1 - o.vida / o.max, e = o.fica ? 1 - Math.pow(1 - Math.min(1, t * 4), 3) : 1 - Math.pow(1 - t, 2), r = o.r0 + (o.r1 - o.r0) * e; o.m.scale.set(r, 1, r); o.m.position.y += o.sobe * dt;
      o.m.material.opacity = o.alfa * (o.fica ? Math.min(1, (o.vida / o.max) * 3) : 1 - t); }
  }

  // ---------- projéteis que só existem nos avisos (tiros dos inimigos, raio do Núcleo) ----------
  const voando = [];
  function projetil(a, b, o) { voando.push({ a, b, t: 0, dur: o.dur || .3, cor: o.cor, tam: o.tam || 4, arco: o.arco || 0, fim: o.fim }); }
  function andaProjeteis(dt) {
    for (let i = voando.length - 1; i >= 0; i--) { const p = voando[i]; p.t += dt; const k = Math.min(1, p.t / p.dur), x = p.a[0] + (p.b[0] - p.a[0]) * k, y = p.a[1] + (p.b[1] - p.a[1]) * k + Math.sin(Math.PI * k) * p.arco, z = p.a[2] + (p.b[2] - p.a[2]) * k;
      emite({ x, y, z, cor: p.cor, n: 2, vel: 6, vida: .22, tam: p.tam, raio: 1 }); if (k >= 1) { p.fim?.(); voando.splice(i, 1); } }
  }

  // ---------- quem levou o golpe pisca; torres dão um tranco ao atirar; câmera treme ----------
  const pisca = new WeakMap(), tranco = new WeakMap(); let tremor = 0;
  const pertoDe = (x, y) => { const G = jogo(); let best = null, bd = 9; for (const L of [G.enemies, G.neutrals || []]) for (const u of L) { const d = Math.abs(u.x - x) + Math.abs(u.y - y); if (d < bd) { bd = d; best = u; } } return best; };
  const corpoY = u => u ? alturaDe(tipoDe(u), u) * .5 : 30;

  // ---------- cada aviso das regras vira efeito ----------
  const COR_TIRO = { sentinel: '#fff0b0', cannon: '#ffb050', glacial: '#9fe8ff', storm: '#d0a0ff', lance: '#ffb070' };
  const corHex = rgb => '#' + new THREE.Color(...String(rgb || '255,255,255').split(',').map(n => +n / 255)).getHexString();
  const explosao = (x, z, r, cores = ['#ffcf6a', '#ff8a2a', '#ff5a1a']) => {
    emite({ x, y: 12, z, cor: cores, n: 26 + r * .2, vel: r * 2.2, cima: r * 1.4, grav: 140, vida: .55, tam: 7, raio: r * .3, arrasto: 3 });
    emite({ x, y: 10, z, cor: ['#3a3430', '#4a443e', '#5a524a'], n: 8 + r * .06, vel: r * .9, cima: 60, grav: -10, vida: 1.1, tam: 9, tam1: 14, raio: r * .3, solida: true, arrasto: 2 });
    emite({ x, y: 8, z, cor: ['#6a5a48', '#4a3a2a'], n: 6, vel: r * 2, cima: 160, grav: 420, vida: 1, tam: 3, solida: true, arrasto: .4 });
    onda(x, z, { r0: 4, r1: r * 1.15, cor: cores[1], vida: .45 }); onda(x, z, { r0: 2, r1: r * .7, cor: '#fff2c0', vida: .25, disco: true, alfa: .55 });
    tremor = Math.max(tremor, Math.min(1, r / 120));
  };
  function evento(ev) {
    const G = jogo(), h = G.hero;
    switch (ev.k) {
      case 'hit': { const u = pertoDe(ev.x, ev.y); if (u) pisca.set(u, .14); emite({ x: ev.x, y: corpoY(u), z: ev.y, cor: [COR_TIRO[ev.kind] || '#ffe0a0', '#ffffff'], n: 6, vel: 90, cima: 50, grav: 200, vida: .3, tam: 2.6 }); break; }
      case 'crit': emite({ x: ev.x, y: 40, z: ev.y, cor: ['#ffe060', '#ffffff'], n: 14, vel: 150, cima: 90, grav: 160, vida: .45, tam: 3.5 }); onda(ev.x, ev.y, { r0: 6, r1: 40, cor: '#ffe060', vida: .3, y: 30 }); break;
      case 'boom': explosao(ev.x, ev.y, ev.r || 50); break;
      case 'kill': {
        const tipo = String(ev.type || ''), grande = (SIM.ENEMIES[tipo]?.r || 10) > 16, y0 = 20;
        emite({ x: ev.x, y: y0, z: ev.y, cor: ['#ff6a4a', '#ffb070', '#ffffff'], n: grande ? 34 : 12, vel: grande ? 160 : 90, cima: 120, grav: 260, vida: .5, tam: grande ? 5 : 3.2 });
        emite({ x: ev.x, y: y0, z: ev.y, cor: ['#cfe8ff', '#a8c8ff'], n: grande ? 10 : 4, vel: 10, cima: 70, grav: -30, vida: 1, tam: 4, tam1: 1, arrasto: 1 }); // a alma sobe
        if (ev.gold) emite({ x: ev.x, y: 30, z: ev.y, cor: ['#ffd040', '#f0b020'], n: Math.min(6, 1 + Math.floor(ev.gold / 8)), vel: 60, cima: 200, grav: 600, vida: .9, tam: 3.5, solida: true, arrasto: .6 });
        onda(ev.x, ev.y, { r0: 3, r1: grande ? 70 : 32, cor: '#ff8a5a', vida: .35 }); break;
      }
      case 'shot': { const t = G.towers.find(t => t.id === ev.id); if (t) { tranco.set(t, 1); emite({ x: t.x + Math.cos(t.ang || 0) * 14, y: 52 + t.lvl * 9, z: t.y + Math.sin(t.ang || 0) * 14, cor: [COR_TIRO[t.type] || '#ffffff', '#ffffff'], n: 5, vel: 50, cima: 30, vida: .18, tam: 3.4 }); } break; }
      case 'lline': raio([ev.x0, 70, ev.y0], [ev.x1, 25, ev.y1], { larg: 5, cor: '#ffb070', vida: .3 }); raio([ev.x0, 70, ev.y0], [ev.x1, 25, ev.y1], { larg: 1.8, cor: '#fff4d0', vida: .3 }); emite({ x: ev.x1, y: 25, z: ev.y1, cor: ['#ffb070', '#ffffff'], n: 16, vel: 140, cima: 60, grav: 200, vida: .35, tam: 3 }); break;
      case 'zap': { const pts = ev.pts || [], c = ev.gold ? '#ffe08a' : '#c8a0ff'; for (let i = 0; i + 1 < pts.length; i++) { const a = [pts[i][0], i ? 30 : 80, pts[i][1]], b = [pts[i + 1][0], 30, pts[i + 1][1]]; raio(a, b, { zigue: 5, desvio: 22, larg: 2.2, cor: c, vida: .22 }); raio(a, b, { zigue: 3, desvio: 10, larg: 1, cor: '#ffffff', vida: .18 }); emite({ x: b[0], y: 30, z: b[2], cor: [c, '#ffffff'], n: 8, vel: 120, cima: 40, vida: .25, tam: 2.4 }); const u = pertoDe(pts[i + 1][0], pts[i + 1][1]); if (u) pisca.set(u, .14); } break; }
      case 'frost': raio([ev.x0, 80, ev.y0], [ev.x1, 25, ev.y1], { larg: 4, cor: '#7fd8ff', vida: .3 }); onda(ev.x1, ev.y1, { r0: 4, r1: ev.r || 50, cor: '#9fe8ff', vida: .5 }); emite({ x: ev.x1, y: 20, z: ev.y1, cor: ['#cff4ff', '#7fd8ff', '#ffffff'], n: 18, vel: 120, cima: 80, grav: 220, vida: .5, tam: 3, raio: (ev.r || 50) * .3 }); break;
      case 'nova': onda(ev.x, ev.y, { r0: 10, r1: ev.r || 120, cor: '#a8e8ff', vida: .5 }); onda(ev.x, ev.y, { r0: 5, r1: (ev.r || 120) * .9, cor: '#e0f8ff', vida: .35, disco: true, alfa: .3 }); emite({ x: ev.x, y: 20, z: ev.y, cor: ['#a8e8ff', '#ffffff'], n: 24, vel: (ev.r || 120) * 1.6, cima: 30, vida: .45, tam: 3 }); break;
      case 'heal': emite({ x: ev.x, y: 5, z: ev.y, cor: ['#8aff9a', '#d0ffd8'], n: 10, vel: 10, cima: 90, grav: -20, vida: .8, tam: 3, raio: 18 }); onda(ev.x, ev.y, { r0: 8, r1: 30, cor: '#8aff9a', vida: .5 }); break;
      case 'impact': case 'pop': explosao(ev.x, ev.y, ev.r || 50, ev.hero ? [corHex(corHeroi(ev.hero)), '#ffffff', corHex(corHeroi(ev.hero))] : undefined); break;
      case 'slash': onda(ev.x, ev.y, { r0: 18, r1: 52, arco: ev.ang || 0, cor: '#fff0c8', vida: .22, y: 26, alfa: 1 }); emite({ x: ev.x, y: 30, z: ev.y, cor: ['#ffffff', '#ffe0a0'], n: 8, vel: 120, cima: 30, vida: .2, tam: 2.5 }); break;
      case 'hatk': { const alvo = [...G.enemies, ...(G.neutrals || [])].find(u => u.id === h.focus) || pertoDe(h.x + Math.cos(h.ang) * 60, h.y + Math.sin(h.ang) * 60), c = corHex(corHeroi(h.id)), longe = SIM.HEROES[h.id]?.melee !== true;
        if (alvo && longe) projetil([h.x, 60, h.y], [alvo.x, corpoY(alvo), alvo.y], { cor: [c, '#ffffff'], dur: .22, tam: 4.5, fim: () => emite({ x: alvo.x, y: corpoY(alvo), z: alvo.y, cor: [c, '#ffffff'], n: 8, vel: 90, vida: .25, tam: 3 }) });
        else onda(h.x + Math.cos(h.ang) * 30, h.y + Math.sin(h.ang) * 30, { r0: 16, r1: 46, arco: h.ang, cor: c, vida: .2, y: 30, alfa: 1 }); break; }
      case 'eshot': projetil([ev.x0, 45, ev.y0], [ev.x1, 30, ev.y1], { cor: ev.type === 'shaman' || ev.type === 'morbida' ? ['#c070ff', '#ffffff'] : ev.type === 'vorna' ? ['#ff6a4a'] : ['#ffd8a0', '#ffffff'], dur: .3, tam: 3, arco: ev.splash ? 50 : 8, fim: () => { if (ev.splash) explosao(ev.x1, ev.y1, ev.splash, ['#c070ff', '#ff70d0', '#ffffff']); else emite({ x: ev.x1, y: 30, z: ev.y1, cor: '#ffd8a0', n: 5, vel: 80, vida: .2, tam: 2.4 }); } }); break;
      case 'coreshot': raio([SIM.BASE.x, 100, SIM.BASE.y], [ev.x1, 30, ev.y1], { zigue: 4, desvio: 14, larg: 3, cor: '#8fe0ff', vida: .3 }); emite({ x: ev.x1, y: 30, z: ev.y1, cor: ['#8fe0ff', '#ffffff'], n: 12, vel: 120, vida: .3, tam: 3 }); break;
      case 'leak': onda(SIM.BASE.x, SIM.BASE.y, { r0: 20, r1: 160, cor: '#ff4a3a', vida: .6 }); emite({ x: SIM.BASE.x, y: 90, z: SIM.BASE.y, cor: ['#ff6a5a', '#ffffff'], n: 30, vel: 200, cima: 120, grav: 200, vida: .6, tam: 4 }); tremor = 1; break;
      case 'lvl': case 'herorespawn': case 'talent': for (let i = 0; i < 3; i++) onda(ev.x, ev.y, { r0: 30, r1: 34, cor: '#ffe08a', vida: .9, y: 4 + i * 26, sobe: 50 }); emite({ x: ev.x, y: 5, z: ev.y, cor: ['#ffe08a', '#ffffff'], n: 26, vel: 20, cima: 160, grav: -10, vida: 1, tam: 3, raio: 26 }); break;
      case 'build': case 'upgrade': onda(ev.x, ev.y, { r0: 20, r1: 46, cor: '#ffe0a0', vida: .5, y: 10 }); emite({ x: ev.x, y: 10, z: ev.y, cor: ['#ffe8b0', '#fff8e0'], n: 18, vel: 30, cima: 120, grav: -10, vida: .8, tam: 2.6, raio: 22 }); emite({ x: ev.x, y: 4, z: ev.y, cor: ['#8a7a60', '#6a5a48'], n: 6, vel: 70, cima: 20, vida: .6, tam: 6, tam1: 10, solida: true, raio: 20 }); break;
      case 'sell': emite({ x: ev.x, y: 40, z: ev.y, cor: ['#ffd040', '#f0b020'], n: 10, vel: 80, cima: 220, grav: 600, vida: .9, tam: 3.5, solida: true, arrasto: .6 }); break;
      case 'herodown': explosao(ev.x, ev.y, 70, ['#a8c8ff', '#5a8aff', '#ffffff']); break;
      case 'revive': for (let i = 0; i < 2; i++) onda(ev.x, ev.y, { r0: 10, r1: 70, cor: '#ffa040', vida: .7 + i * .3 }); emite({ x: ev.x, y: 5, z: ev.y, cor: ['#ffa040', '#ffe080'], n: 30, vel: 60, cima: 140, grav: 40, vida: .8, tam: 4, raio: 30 }); break;
      case 'potion': emite({ x: ev.x, y: 10, z: ev.y, cor: ['#ff6a7a', '#ffc0c8'], n: 14, vel: 10, cima: 100, grav: -20, vida: .8, tam: 3, raio: 18 }); break;
      case 'trap': onda(ev.x, ev.y, { r0: 4, r1: 34, cor: '#c8a060', vida: .4 }); break;
      case 'wave': onda(SIM.SPAWN.x, SIM.SPAWN.y, { r0: 30, r1: 200, cor: '#ff5a3a', vida: .8 }); emite({ x: SIM.SPAWN.x, y: 80, z: SIM.SPAWN.y, cor: ['#ff5a3a', '#ffb040', '#a03aff'], n: 50, vel: 220, cima: 80, grav: 60, vida: .9, tam: 5 }); break;
      case 'godpow': { const c = '#d080ff'; if (ev.x1 != null) raio([ev.x, 140, ev.y], [ev.x1, 25, ev.y1], { larg: 6, cor: c, vida: .4, zigue: 3, desvio: 20 }); else if (ev.pts) for (const [x, y] of ev.pts) raio([x + 30, 340, y], [x, 10, y], { zigue: 6, desvio: 30, larg: 3, cor: '#e0c0ff', vida: .35 }); else onda(ev.x, ev.y, { r0: 10, r1: ev.r || 120, cor: c, vida: .7 }); if (ev.hit) explosao(ev.x, ev.y, ev.r || 90, [c, '#ffffff', '#a050ff']); break; }
      case 'goddown': case 'camp': emite({ x: ev.x, y: 40, z: ev.y, cor: ['#ffd040', '#fff0a0'], n: 30, vel: 120, cima: 220, grav: 300, vida: 1, tam: 4 }); onda(ev.x, ev.y, { r0: 20, r1: 120, cor: '#ffd040', vida: .7 }); break;
      case 'towerdown': case 'gatedown': case 'etowerdown': explosao(ev.x, ev.y, 90, ['#c8b8a0', '#8a7a68', '#ffcf6a']); break;
      case 'ab': {
        const c = corHex(corHeroi(ev.hero)), r = ev.r || 90;
        if (ev.kind === 'blast' || ev.kind === 'exec') explosao(ev.x, ev.y, r, [c, '#ffffff', c]);
        else if (ev.kind === 'meteor') projetil([ev.x - 120, 520, ev.y - 60], [ev.x, 10, ev.y], { cor: ['#ffb040', '#ff6a2a', '#ffffff'], dur: .45, tam: 12, fim: () => explosao(ev.x, ev.y, r * 1.2) });
        else if (ev.kind === 'zone') onda(ev.x, ev.y, { r0: r * .3, r1: r, cor: c, vida: 2.2, fica: true, disco: true, alfa: .35 }), onda(ev.x, ev.y, { r0: r * .3, r1: r, cor: c, vida: 2.2, fica: true });
        else if (ev.kind === 'line' && ev.x1 != null) raio([ev.x, 50, ev.y], [ev.x1, 30, ev.y1], { larg: 8, cor: c, vida: .4 });
        else if (ev.kind === 'dash') { for (let i = 0; i < 4; i++) onda(h.x, h.y, { r0: 10, r1: 50, cor: c, vida: .3 + i * .1 }); emite({ x: h.x, y: 30, z: h.y, cor: [c, '#ffffff'], n: 24, vel: 80, cima: 40, vida: .5, tam: 4, raio: 30 }); }
        else if (ev.kind === 'buff' || ev.kind === 'tbuff' || ev.kind === 'core') { for (let i = 0; i < 3; i++) onda(ev.x, ev.y, { r0: 34, r1: 40, cor: c, vida: .8, y: 6 + i * 24, sobe: 40 }); emite({ x: ev.x, y: 5, z: ev.y, cor: [c, '#ffffff'], n: 24, vel: 20, cima: 140, grav: -10, vida: .9, tam: 3.5, raio: 30 }); }
        else { onda(ev.x, ev.y, { r0: 10, r1: r, cor: c, vida: .5 }); emite({ x: ev.x, y: 20, z: ev.y, cor: [c, '#ffffff'], n: 22, vel: r * 1.5, cima: 50, vida: .45, tam: 3.5 }); }
        break;
      }
    }
  }

  // rastro dos tiros que existem nas regras (as bolinhas da página)
  function rastro(o, pos) { const c = COR_TIRO[o.k] || '#ffffff'; emite({ x: pos[0], y: pos[1], z: pos[2], cor: o.k === 'cannon' ? ['#ffb050', '#ff7a2a'] : [c, '#ffffff'], n: o.k === 'cannon' ? 2 : 1, vel: 8, vida: o.k === 'cannon' ? .35 : .2, tam: o.k === 'cannon' ? 4.5 : 3, raio: 1 }); if (o.k === 'cannon' && rnd() < .3) emite({ x: pos[0], y: pos[1], z: pos[2], cor: '#4a4440', n: 1, vel: 5, cima: 10, vida: .6, tam: 3, tam1: 6, solida: true }); }

  function quadro(dt) {
    anda(brilho, dt, true); anda(solido, dt, false); andaRaios(dt); andaOndas(dt); andaProjeteis(dt);
    tremor = Math.max(0, tremor - dt * 2.5);
  }
  const tremeCamera = (aplica) => { if (!tremor) return; const k = tremor * tremor * 9; if (aplica) { tremeCamera.d = [(rnd() - .5) * k, (rnd() - .5) * k, (rnd() - .5) * k]; cam.position.x += tremeCamera.d[0]; cam.position.y += tremeCamera.d[1]; cam.position.z += tremeCamera.d[2]; } else if (tremeCamera.d) { cam.position.x -= tremeCamera.d[0]; cam.position.y -= tremeCamera.d[1]; cam.position.z -= tremeCamera.d[2]; tremeCamera.d = null; } };
  return { evento, quadro, rastro, pisca, tranco, tremeCamera, conta: () => brilho.lista.length + solido.lista.length + raios.lista.length + ondas.length };
}
