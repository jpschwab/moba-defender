// Modelos 3D low-poly do protótipo: peças simples com cor por vértice, juntadas por "canal" (o que se mexe junto).
// Cada modelo olha para +X, com os pés em y = 0 e altura perto de 1 (a página escala pelo tamanho do personagem no jogo).
// Canais: body (corpo, cabeça, capa), legL/legR (pernas, giram no quadril), armL/armR (braços, giram no ombro; a arma vai no armR),
// wingL/wingR (asas), seg0…seg5 (partes da serpente), wheel (rodas). Cada canal tem peças sólidas e peças que brilham.
import * as THREE from 'three';

export const Gc = (rt, rb, h, n = 8) => new THREE.CylinderGeometry(rt, rb, h, n), Gi = r => new THREE.IcosahedronGeometry(r, 0), Gd = r => new THREE.DodecahedronGeometry(r, 0), Go = r => new THREE.OctahedronGeometry(r, 0);
export const Gk = (r, h, n = 7) => new THREE.ConeGeometry(r, h, n), Gb = (x, y, z) => new THREE.BoxGeometry(x, y, z), Gs = (r, n = 7) => new THREE.SphereGeometry(r, n, Math.max(4, n - 2)), Gt = (r, t, arco = Math.PI * 2) => new THREE.TorusGeometry(r, t, 6, 14, arco);
export function P(geo, cor, [x, y, z] = [0, 0, 0], [sx, sy, sz] = [1, 1, 1], [rx, ry, rz] = [0, 0, 0]) { // uma peça: forma, cor, posição, escala e giro
  const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.scale(sx, sy, sz); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z);
  const c = new THREE.Color(cor), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
}

function novo(tipo) { const canais = {}; return { tipo, canais, c(nome, piv = [0, 0, 0]) { return canais[nome] ||= { sol: [], bri: [], piv }; } }; }
const escurece = (c, k = .65) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();

// ---------- bípede (gente, deuses, monstros em pé) ----------
// o: skin, cloth [claro, escuro], leg, boot, robe, head (helmet, greathelm, hood, hair, mask, horns, bald, jackal, lion, bull, hat, stone),
//    helm, plume, hair, hairBack, hood, beard, cape, pauldron, halo, belt, trim, sleeve, glove, eye, weapon, top, staffCol, shield, glow
export function bipede(o) {
  const M = novo('bipede'), corpo = M.c('body'), pE = M.c('legL', [0, .38, -.07]), pD = M.c('legR', [0, .38, .07]), bE = M.c('armL', [0, .66, -.17]), bD = M.c('armR', [0, .66, .17]);
  const [c1, c2] = o.cloth || ['#888', '#444'], perna = (o.leg || [c2])[0], bota = o.boot || '#2a1c16', pele = o.skin || '#e2b48e', manga = o.sleeve || c1, mao = o.glove || pele;
  for (const [L, z] of [[pE, -.07], [pD, .07]]) { L.sol.push(P(Gb(.1, .34, .1), perna, [0, .21, z]), P(Gb(.13, .08, .11), bota, [.02, .04, z])); }
  corpo.sol.push(P(Gb(.22, .28, .27), c1, [0, .54, 0]), P(Gc(.15, .18, .13, 8), c2, [0, .41, 0]));
  if (o.robe) corpo.sol.push(P(Gc(.13, .21, .4, 9), c1, [0, .22, 0]), P(Gc(.205, .215, .03, 9), o.trim || c2, [0, .03, 0]));
  if (o.robe && o.trim) corpo.sol.push(P(Gb(.012, .5, .03), o.trim, [.115, .38, 0]));
  if (o.belt) corpo.sol.push(P(Gb(.235, .04, .28), o.belt, [0, .44, 0]));
  if (o.trim && !o.robe) corpo.sol.push(P(Gb(.225, .03, .275), o.trim, [0, .67, 0]));
  if (o.cape) corpo.sol.push(P(Gb(.03, .52, .3), o.cape, [-.135, .44, 0], [1, 1, 1], [0, 0, -.08]));
  if (o.pauldron) for (const z of [-.15, .15]) corpo.sol.push(P(Gs(.075, 6), (o.helm || [c1])[0], [0, .67, z], [1, .7, 1]));
  // cabeça
  const cab = [0, .84, 0]; corpo.sol.push(P(Gs(.15, 9), pele, cab));
  for (const z of [-.05, .05]) corpo.sol.push(P(Gs(.022, 5), o.eye || '#1a120e', [.138, .85, z]));
  const H = o.head, helm = o.helm || ['#c8d0d6', '#4e565c'];
  if (H === 'helmet') { corpo.sol.push(P(Gs(.165, 9), helm[0], [-.005, .87, 0], [1, .8, 1]), P(Gb(.03, .04, .3), helm[1], [.1, .8, 0])); if (o.plume) corpo.sol.push(P(Gb(.18, .07, .04), o.plume, [-.04, 1.02, 0], [1, 1, 1], [0, 0, .3])); }
  if (H === 'greathelm') { corpo.sol.push(P(Gc(.16, .165, .26, 10), helm[0], [0, .85, 0]), P(Gb(.02, .025, .2), helm[1], [.16, .88, 0]), P(Gs(.16, 9), helm[0], [0, .97, 0], [1, .45, 1])); if (o.plume) corpo.sol.push(P(Gb(.2, .07, .04), o.plume, [-.05, 1.06, 0], [1, 1, 1], [0, 0, .3])); }
  if (H === 'hood' || H === 'mask') { corpo.sol.push(P(Gs(.175, 9), o.hood || '#444', [-.03, .87, 0]), P(Gk(.1, .16, 6), o.hood || '#444', [-.13, .98, 0], [1, 1, 1], [0, 0, .9])); if (H === 'mask') corpo.sol.push(P(Gb(.04, .13, .15), '#ece2c8', [.14, .84, 0])); }
  if (H === 'hair' || H === 'horns') { corpo.sol.push(P(Gs(.165, 9), o.hair || '#5a3a20', [-.03, .88, 0]), P(Gb(.06, .3, .26), o.hairBack || o.hair || '#5a3a20', [-.1, .73, 0])); }
  if (H === 'horns') for (const z of [-.09, .09]) corpo.sol.push(P(Gk(.035, .2, 5), '#3a2a3a', [-.02, 1.02, z], [1, 1, 1], [z > 0 ? .5 : -.5, 0, .2]));
  if (H === 'hat') corpo.sol.push(P(Gc(.27, .27, .02, 12), o.hood || '#4a4a52', [0, .95, 0]), P(Gk(.13, .32, 9), o.hood || '#4a4a52', [-.03, 1.12, 0], [1, 1, 1], [0, 0, .15]));
  if (H === 'jackal') corpo.sol.push(P(Gs(.155, 8), pele, [0, .86, 0]), P(Gb(.18, .07, .08), pele, [.18, .82, 0]), ...[-.05, .05].map(z => P(Gk(.04, .2, 4), pele, [-.02, 1.05, z])), P(Gb(.02, .02, .14), '#e8c040', [.17, .88, 0]));
  if (H === 'lion') corpo.sol.push(P(Gi(.21), o.hair || '#c86a20', [-.04, .85, 0], [1, 1.1, 1.1]), P(Gs(.14, 8), pele, [.04, .84, 0]), P(Gb(.08, .06, .08), pele, [.17, .81, 0]));
  if (H === 'bull') corpo.sol.push(P(Gb(.14, .1, .14), escurece(pele, .9), [.16, .8, 0]), ...[-1, 1].map(s => P(Gk(.04, .26, 5), '#e8dcc0', [0, .99, .17 * s], [1, 1, 1], [s * 1.1, 0, .2])));
  if (H === 'stone') corpo.sol.push(P(Gb(.2, .16, .2), pele, [0, .84, 0]));
  if (o.beard) corpo.sol.push(P(Gk(.11, .24, 6), o.beard, [.1, .7, 0], [1, 1, 1], [0, 0, Math.PI]));
  if (o.halo) corpo.bri.push(P(Gt(.12, .014), '#ffe08a', [-.02, 1.07, 0], [1, 1, 1], [Math.PI / 2, 0, 0]));
  if (o.crown) corpo.sol.push(P(Gc(.11, .1, .07, 8), '#e8c040', [-.01, 1.0, 0]));
  if (o.glow) corpo.bri.push(...o.glow.map(([y, z]) => P(Gb(.23, .012, .012), o.glowCol || '#ff8a3a', [0, y, z])));
  // braços
  for (const [B, z] of [[bE, -.17], [bD, .17]]) B.sol.push(P(Gb(.075, .27, .075), manga, [0, .52, z]), P(Gs(.045, 6), mao, [.01, .37, z]));
  arma(o, bE, bD);
  return M;
}
function arma(o, bE, bD) {
  const w = o.weapon, haste = o.staffCol || '#6a4424', z = .2, metal = '#c8d0d6';
  if (w === 'spear') bD.sol.push(P(Gc(.012, .012, .95, 5), haste, [.22, .37, z], [1, 1, 1], [0, 0, Math.PI / 2 - .25]), P(Gk(.03, .1, 5), metal, [.67, .5, z], [1, 1, 1], [0, 0, -Math.PI / 2 - .25]));
  if (w === 'staff') { bD.sol.push(P(Gc(.016, .016, .85, 5), haste, [.05, .52, z])); const topo = { crystal: [Go(.06), '#8fe2ff', [1, 1.8, 1]], flame: [Gk(.055, .14, 6), '#ff9a30', [1, 1, 1]], orb: [Gs(.055, 7), '#c070ff', [1, 1, 1]], sun: [Gi(.06), '#ffe060', [1, 1, 1]], flower: [Gi(.065), '#f2a2d8', [1, .7, 1]], leaf: [Go(.05), '#8af070', [1, 1.6, 1]] }[o.top || 'crystal']; bD.bri.push(P(topo[0], topo[1], [.05, .99, z], topo[2])); }
  if (w === 'blade' || w === 'sword') bD.sol.push(P(Gb(.035, .55, .05), metal, [.16, .43, z], [1, 1, 1], [0, 0, -1.2]), P(Gb(.05, .03, .14), '#c8a45a', [.05, .38, z]));
  if (w === 'hammer' || w === 'mace') bD.sol.push(P(Gc(.014, .014, .45, 5), haste, [.12, .4, z], [1, 1, 1], [0, 0, -1.1]), w === 'hammer' ? P(Gb(.1, .09, .14), '#9aa2aa', [.31, .48, z]) : P(Gi(.07), '#6a6e74', [.31, .48, z]));
  if (w === 'thorhammer') { bD.sol.push(P(Gc(.016, .016, .32, 5), '#6a4424', [.1, .4, z], [1, 1, 1], [0, 0, -1.1]), P(Gb(.12, .1, .17), '#8a929a', [.24, .46, z])); bD.bri.push(P(Go(.05), '#9ad8ff', [.3, .56, z], [1, 2, 1])); }
  if (w === 'axe') bD.sol.push(P(Gc(.014, .014, .5, 5), haste, [.13, .42, z], [1, 1, 1], [0, 0, -1.1]), P(Gb(.04, .13, .12), metal, [.34, .52, z + .02]));
  if (w === 'scythe') bD.sol.push(P(Gc(.014, .014, 1, 5), haste, [.05, .55, z]), P(Gt(.18, .018, Math.PI * .7), metal, [.13, 1.02, z], [1, 1, 1], [0, 0, .3]));
  if (w === 'daggers') for (const [B, zz] of [[bD, z], [bE, -z]]) B.sol.push(P(Gb(.025, .18, .04), metal, [.08, .36, zz], [1, 1, 1], [0, 0, -1.3]));
  if (w === 'bow') bE.sol.push(P(Gt(.24, .012, Math.PI * .9), '#7a5230', [.12, .5, -.22], [1, 1, 1], [0, 0, -Math.PI * .45]), P(Gc(.003, .003, .46, 3), '#e8e0d0', [.08, .5, -.22]));
  if (w === 'crossbow') bD.sol.push(P(Gb(.34, .04, .05), '#5a3e26', [.2, .42, z]), P(Gt(.13, .01, Math.PI), '#3a3a40', [.33, .42, z], [1, 1, 1], [Math.PI / 2, 0, Math.PI / 2]));
  if (w === 'globe') bD.bri.push(P(Gs(.17, 9), '#4a8aff', [.05, 1.0, z - .1]));
  if (o.shield) bE.sol.push(P(Gc(o.shield === 'grande' ? .2 : .14, o.shield === 'grande' ? .2 : .14, .03, 10), o.shieldCol || '#2a5aa8', [.1, .45, -.24], [1, o.shield === 'grande' ? 1.6 : 1, 1], [Math.PI / 2, 0, 0]), P(Gs(.03, 5), o.trim || '#c8a45a', [.1, .45, -.27]));
  if (o.shield === 'grande') bE.bri.push(P(Gb(.02, .14, .02), '#6ab0ff', [.1, .46, -.26]));
}

// ---------- quadrúpede ----------
// o: corpo, barriga, cabeca, perna, compr, alto, gordo, chifre ('presas' | 'galhada' | 'coroa'), cauda (n caudas), olho, brilho
export function quadrupede(o) {
  const M = novo('quadrupede'), b = M.c('body'), A = M.c('legL', [0, .3, 0]), B = M.c('legR', [0, .3, 0]);
  const L = o.compr || 1, alt = o.alto || .32, gordo = o.gordo || 1, cor = o.corpo, pe = o.perna || escurece(cor);
  b.sol.push(P(Gi(.26), cor, [0, alt + .12, 0], [L * 1.5, .9 * gordo, .95 * gordo]));
  if (o.barriga) b.sol.push(P(Gi(.2), o.barriga, [0, alt + .05, 0], [L * 1.3, .55 * gordo, .85 * gordo]));
  const cx = L * .38 + .06, cy = alt + .24; b.sol.push(P(Gi(.15), o.cabeca || cor, [cx, cy, 0], [1.2, 1, 1]), P(Gb(.14, .09, .11), o.cabeca || cor, [cx + .15, cy - .04, 0]));
  for (const z of [-.06, .06]) (o.brilhaOlho ? b.bri : b.sol).push(P(Gs(.022, 5), o.olho || '#1a120e', [cx + .12, cy + .04, z]));
  if (!o.semOrelha) for (const z of [-.07, .07]) b.sol.push(P(Gk(.04, .1, 4), o.cabeca || cor, [cx - .03, cy + .14, z]));
  if (o.chifre === 'presas') for (const z of [-.05, .05]) b.sol.push(P(Gk(.02, .1, 4), '#f2ead8', [cx + .2, cy - .02, z], [1, 1, 1], [0, 0, -.8]));
  if (o.chifre === 'galhada') for (const z of [-1, 1]) { b.bri.push(P(Gc(.012, .015, .28, 4), '#ffd88a', [cx - .02, cy + .26, z * .08], [1, 1, 1], [z * .4, 0, -.2]), P(Gc(.01, .012, .14, 4), '#ffd88a', [cx + .03, cy + .34, z * .16], [1, 1, 1], [z * .9, 0, .3])); }
  if (o.chifre === 'coroa') b.sol.push(P(Gc(.08, .07, .07, 8), '#e8c040', [cx - .02, cy + .16, 0]));
  const nc = o.cauda || 1; for (let i = 0; i < nc; i++) { const z = (i - (nc - 1) / 2) * .07; b.sol.push(P(Gk(.05 * (o.caudaGrossa || 1), .3, 5), o.caudaCor || cor, [-L * .42 - .08, alt + .22, z], [1, 1, 1], [z * 2, 0, 1.9])); if (o.pontaCauda) b.bri.push(P(Gk(.04, .1, 5), o.pontaCauda, [-L * .42 - .22, alt + .3, z * 1.6], [1, 1, 1], [0, 0, 1.9])); }
  if (o.musgo) b.sol.push(P(Gi(.18), o.musgo, [0, alt + .3, 0], [L * 1.2, .35, .7]));
  // pernas em diagonal: dianteira esquerda + traseira direita andam juntas
  const px = L * .26, pz = .11, perna = (x, z) => P(Gb(.07, alt + .04, .07), pe, [x, (alt + .04) / 2, z]);
  A.sol.push(perna(px, -pz), perna(-px, pz)); B.sol.push(perna(px, pz), perna(-px, -pz));
  if (o.coroa) b.sol.push(P(Gc(.09, .08, .08, 8), '#e8c040', [cx - .02, cy + .17, 0]));
  return M;
}

// ---------- voador (grifo): corpo de quadrúpede com asas que batem ----------
export function voador(o) {
  const M = quadrupede(o); M.tipo = 'voador';
  for (const [nome, s] of [['wingL', -1], ['wingR', 1]]) { const W = M.c(nome, [0, .52, s * .12]); W.sol.push(P(Gb(.34, .03, .5), o.asa, [-.02, .54, s * .36], [1, 1, 1], [s * -.2, 0, 0]), P(Gb(.2, .025, .3), escurece(o.asa, .8), [-.12, .55, s * .62], [1, 1, 1], [s * -.3, 0, 0])); }
  return M;
}

// ---------- serpente: cabeça e partes que ondulam ----------
export function serpente(o) {
  const M = novo('serpente'), n = 6;
  for (let i = 0; i < n; i++) { const S = M.c('seg' + i), x = .5 - i * .2, r = .13 - i * .012; S.sol.push(P(Gi(r), i % 2 ? o.corpo : (o.corpo2 || o.corpo), [x, r + .02 + (i === 0 ? .1 : 0), 0], [1.3, 1, 1])); if (o.brilho) S.bri.push(P(Go(r * .5), o.brilho, [x, r * 2 + .05, 0])); }
  const h = M.c('seg0'); h.sol.push(P(Gb(.16, .1, .14), o.cabeca || o.corpo, [.66, .2, 0]), P(Gk(.025, .12, 4), '#f2ead8', [.52, .36, -.05], [1, 1, 1], [0, 0, .4]), P(Gk(.025, .12, 4), '#f2ead8', [.52, .36, .05], [1, 1, 1], [0, 0, .4]));
  for (const z of [-.05, .05]) h.bri.push(P(Gs(.02, 5), o.olho || '#ff4a2a', [.7, .25, z]));
  if (o.asa) for (const [nome, s] of [['wingL', -1], ['wingR', 1]]) M.c(nome, [.3, .3, s * .08]).sol.push(P(Gb(.22, .02, .34), o.asa, [.28, .32, s * .25]));
  return M;
}

// ---------- carro de cerco ----------
export function carro() {
  const M = novo('carro'), b = M.c('body'), r = M.c('wheel');
  b.sol.push(P(Gb(.7, .3, .42), '#8a5a30', [0, .3, 0]), P(Gk(.42, .3, 4), '#9a2a22', [0, .6, 0], [1.2, 1, .8], [0, Math.PI / 4, 0]), P(Gc(.06, .07, .42, 8), '#3a3a40', [.42, .32, 0], [1, 1, 1], [0, 0, Math.PI / 2]), P(Gc(.01, .01, .4, 4), '#5a3e26', [-.25, .9, .1]), P(Gb(.16, .09, .01), '#c0392b', [-.17, 1.03, .1]));
  for (const x of [-.22, .22]) for (const z of [-.24, .24]) r.sol.push(P(Gc(.13, .13, .05, 10), '#3a2614', [x, .13, z], [1, 1, 1], [Math.PI / 2, 0, 0]));
  return M;
}

// ---------- quem é quem ----------
// fichas que o jogo 2D já tem (ART_SVG): a página passa em "fichas"; as que faltam ficam aqui, feitas a partir da arte atual
export function catalogo(fichas) {
  const F = fichas || {}, base = { skin: '#e2b48e' };
  const B = o => bipede(o);
  return {
    kaela: B(F.kaela || { skin: '#f0cfb0', cloth: ['#5a90e8', '#14306a'], robe: true, head: 'hair', hair: '#f4f0e6', weapon: 'staff', top: 'crystal', cape: '#16305a' }),
    brann: B({ ...(F.brann || { cloth: ['#dfe5ea', '#4a5258'], head: 'greathelm', weapon: 'hammer' }), shield: true }),
    sylra: B(F.sylra || { skin: '#ecc8a6', cloth: ['#6cb87e', '#1f4a2a'], head: 'hood', hood: '#2f7040', weapon: 'bow', cape: '#1f4a2a' }),
    ilda: B(F.ilda || { skin: '#f2d6bc', cloth: ['#fffaf0', '#b8a878'], robe: true, head: 'hair', hair: '#eec668', halo: true, weapon: 'staff', top: 'sun' }),
    zarin: B({ skin: '#6b4a32', cloth: ['#c0392b', '#5a1408'], robe: true, head: 'bald', weapon: 'staff', top: 'flame', staffCol: '#3a2a1a', trim: '#e8b040', belt: '#e8b040', cape: '#5a1408' }),
    torvald: B({ ...base, cloth: ['#8a7a5a', '#4a3a24'], leg: ['#5a4a32'], boot: '#2a1c10', head: 'helmet', helm: ['#9aa2aa', '#4a5258'], beard: '#a8a29a', weapon: 'mace', shield: 'grande', shieldCol: '#6a4a2a', belt: '#3a2a1a', pauldron: true, trim: '#c8a45a' }),
    varek: B({ skin: '#c8a088', cloth: ['#2e3a3a', '#103a3a'], leg: ['#3a3226'], head: 'hood', hood: '#1a3a3a', weapon: 'crossbow', cape: '#103a3a', belt: '#5a3a20' }),
    nayla: B({ skin: '#ecc8a6', cloth: ['#6aa84a', '#2a5a20'], robe: true, head: 'hair', hair: '#7a4a2a', hairBack: '#6a3a1a', weapon: 'staff', top: 'flower', staffCol: '#6a4424', trim: '#e8d070', crown: false }),
    kesh: B({ skin: '#c8a8a0', cloth: ['#4a4a5a', '#2a1440'], leg: ['#3a3a48'], boot: '#1a1a22', head: 'mask', hood: '#2a2a38', weapon: 'daggers', belt: '#2a1440', cape: '#2a1440' }),
    ragna: B({ skin: '#ecc4a2', cloth: ['#6a4a3a', '#3a2a1a'], leg: ['#4a3426'], head: 'hair', hair: '#c4421a', hairBack: '#a43414', weapon: 'axe', belt: '#3a2a1a', pauldron: true, helm: ['#8a6a4a'] }),
    soldier: B(F.soldier || { ...base, cloth: ['#cf4636', '#6e1a14'], head: 'helmet', plume: '#cf4636', weapon: 'spear' }),
    scout: B(F.scout || { ...base, cloth: ['#ec8a44', '#7a2e12'], head: 'hood', hood: '#6a2416', weapon: 'daggers' }),
    shaman: B(F.shaman || { ...base, cloth: ['#9a56c0', '#2e1240'], robe: true, head: 'mask', hood: '#40184e', weapon: 'staff', top: 'flame' }),
    vorna: B(F.vorna || { skin: '#ecc4a2', cloth: ['#e05844', '#5a1410'], head: 'hair', hair: '#c42222', weapon: 'blade' }),
    drask: B(F.drask || { skin: '#c8a088', cloth: ['#868b94', '#2e3238'], head: 'hood', hood: '#50555e', weapon: 'bow' }),
    morbida: B(F.morbida || { skin: '#dcc4d6', cloth: ['#8a44b4', '#1e0a2c'], robe: true, head: 'horns', hair: '#1e0a24', weapon: 'staff', top: 'orb' }),
    minotauro: B({ skin: '#8a5a3a', cloth: ['#7a4a2a', '#4a2a18'], leg: ['#6a4028'], boot: '#2a1a10', head: 'bull', weapon: 'axe', belt: '#3a2010', pauldron: true, helm: ['#9a9a90'] }),
    cronos: B({ skin: '#d8c8b0', cloth: ['#5a2a7a', '#2a1240'], robe: true, head: 'hair', hair: '#e8e4dc', hairBack: '#d8d4cc', beard: '#e8e4dc', weapon: 'scythe', staffCol: '#4a3a2a', trim: '#e8c060', belt: '#e8c060' }),
    atlas: B({ skin: '#4a6a9a', cloth: ['#3a5a8a', '#2a3a5a'], leg: ['#3a5a8a'], boot: '#2a3a5a', head: 'stone', weapon: 'globe', glow: [[.55, .14], [.5, -.14], [.62, 0]], glowCol: '#ffd060', sleeve: '#4a6a9a', glove: '#4a6a9a' }),
    anubis: B({ skin: '#1e1e24', cloth: ['#f2ead8', '#c8a45a'], leg: ['#1e1e24'], boot: '#c8a45a', head: 'jackal', weapon: 'staff', top: 'sun', staffCol: '#c8a45a', belt: '#e8c040', trim: '#3a8ab0', sleeve: '#1e1e24' }),
    sekhmet: B({ skin: '#c88a4a', hair: '#e09a3a', cloth: ['#c0392b', '#7a1a10'], robe: true, head: 'lion', weapon: 'bow', trim: '#e8c040', belt: '#e8c040' }),
    thor: B({ skin: '#e2b48e', cloth: ['#7a828a', '#3a4048'], leg: ['#4a4e56'], head: 'hair', hair: '#c4521a', hairBack: '#a4421a', beard: '#c4521a', weapon: 'thorhammer', cape: '#8a1c1c', belt: '#5a3a20', pauldron: true, helm: ['#9aa2aa'] }),
    odin: B({ skin: '#d8c0a8', cloth: ['#4a5a5a', '#2a3434'], robe: true, head: 'hat', hood: '#3a4040', beard: '#e0e0d8', weapon: 'spear', staffCol: '#4a3a2a', cape: '#2a3a3a' }),
    golem: B({ skin: '#7a6040', cloth: ['#7a6040', '#5a4430'], leg: ['#6a5438'], boot: '#5a4430', head: 'stone', sleeve: '#7a6040', glove: '#6a5438', glow: [[.86, .06], [.86, -.06]], glowCol: '#ff6a4a' }),
    colossus: B({ skin: '#6a655e', cloth: ['#7a746c', '#4e4a45'], leg: ['#5a5650'], boot: '#4e4a45', head: 'stone', sleeve: '#6a655e', glove: '#7a746c', glow: [[.5, .14], [.6, -.14], [.4, .1], [.3, -.07]], glowCol: '#ff7a2a' }),
    guardian: B({ skin: '#6a7a5a', cloth: ['#7a8a6a', '#4a5a3a'], leg: ['#5a6a4a'], boot: '#3a4a2a', head: 'stone', sleeve: '#6a7a5a', glove: '#7a8a6a', glow: [[.86, .06], [.86, -.06], [.55, 0]], glowCol: '#8af0ff' }),
    boar: quadrupede({ corpo: '#5a4430', barriga: '#4a3624', cabeca: '#5a4430', chifre: 'presas', musgo: '#4d7a2e', gordo: 1.15, olho: '#ffd040' }),
    wolf: quadrupede({ corpo: '#3a4258', barriga: '#2a3044', cabeca: '#3a4258', olho: '#6af0ff', brilhaOlho: true, compr: 1.15, alto: .36, pontaCauda: '#a050ff' }),
    toad: quadrupede({ corpo: '#7a8a3a', barriga: '#c8c070', cabeca: '#7a8a3a', semOrelha: true, gordo: 1.5, alto: .14, compr: 1, olho: '#ff8a2a', brilhaOlho: true, coroa: true, cauda: 0 }),
    stag: quadrupede({ corpo: '#f0ece2', barriga: '#d8d0c0', cabeca: '#f0ece2', chifre: 'galhada', alto: .5, compr: 1.05, perna: '#d8d0c0' }),
    kitsune: quadrupede({ corpo: '#f2ede2', barriga: '#e0d8c8', cabeca: '#f2ede2', alto: .4, compr: 1.05, cauda: 9, caudaGrossa: .8, pontaCauda: '#7ad0ff' }),
    griffin: voador({ corpo: '#d8a868', barriga: '#c89050', cabeca: '#f2ede2', asa: '#8a6034', semOrelha: true, alto: .3, olho: '#1a120e' }),
    serpent: serpente({ corpo: '#3a9a92', corpo2: '#2a7a74', cabeca: '#3a9a92', asa: '#1e6060' }),
    boitata: serpente({ corpo: '#e8641a', corpo2: '#f0a030', cabeca: '#e8641a', brilho: '#ffd060', olho: '#ffffff' }),
    siege: carro(),
    shard: (() => { const M = novo('flutua'); M.c('body').bri.push(P(Go(.22), '#9feaff', [0, .5, 0], [1, 1.8, 1])); return M; })(),
  };
}
