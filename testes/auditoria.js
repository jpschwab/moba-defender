// Auditoria automática do MOBA Defender: segurança, desempenho, determinismo e tamanhos.
// Faz a parte que dá para medir sem gente olhando; o resto está no roteiro do AUDITORIA.md.
//
//   node testes/auditoria.js                       tudo (sobe um servidor local sozinho; precisa do Playwright, como o test_tela.js)
//   node testes/auditoria.js --rapido              só a parte estática e a regra no node (sem navegador)
//   node testes/auditoria.js --saida auditorias/2026-12-03     grava o relatório (.md) e os números (.json) com esse nome
//   node testes/auditoria.js --anterior auditorias/2026-12-03.json   compara cada número com a auditoria anterior
//
// Cada item sai como ✅ (dentro do esperado), ⚠️ (olhar) ou ❌ (problema). Sai com código 1 se houver algum ❌.
const fs = require('fs'), path = require('path'), http = require('http');
const RAIZ = path.resolve(__dirname, '..');
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const RAPIDO = process.argv.includes('--rapido'), SAIDA = arg('--saida'), ANTERIOR = arg('--anterior');
const anterior = ANTERIOR && fs.existsSync(ANTERIOR) ? JSON.parse(fs.readFileSync(ANTERIOR, 'utf8')) : null;

const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
const sim = html.split('<script id="sim">')[1].split('</script>')[0];
const linhas = [], numeros = {}, achados = { '❌': 0, '⚠️': 0, '✅': 0 };
let secao = '';
const titulo = t => { secao = t; linhas.push('', `## ${t}`, '', '| | Item | Resultado |', '| --- | --- | --- |'); };
// registra um item; n = número medido (vai para o .json e é comparado com a auditoria anterior)
function item(nome, estado, texto, n, unidade = '') {
  achados[estado]++;
  let cmp = '';
  if (n != null) {
    const chave = secao + ' · ' + nome; numeros[chave] = n;
    const a = anterior?.numeros?.[chave];
    if (typeof a === 'number' && a !== n) cmp = ` (antes ${fmt(a)}${unidade}, ${n > a ? '+' : ''}${fmt(n - a)}${unidade})`;
  }
  linhas.push(`| ${estado} | ${nome} | ${String(texto).replace(/\|/g, '\\|')}${cmp} |`);
}
const fmt = v => Number.isInteger(v) ? String(v) : v.toFixed(Math.abs(v) < 10 ? 2 : 1);
const mb = b => b / 1048576;
const lista = (dir, filtro = () => true) => { const out = []; const anda = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (!/^(node_modules|\.git|\.claude|\.wrangler)$/.test(e.name)) anda(p); } else if (filtro(p)) out.push(p); } }; anda(dir); return out; };

// ---------------------------------------------------------------- segurança
function seguranca() {
  titulo('Segurança');
  // 1. código executado a partir de texto
  const evals = [...html.matchAll(/\beval\(|new Function\(|set(Timeout|Interval)\(\s*['"`]/g)].length;
  item('eval / new Function / timer com texto', evals ? '❌' : '✅', evals ? `${evals} ocorrência(s)` : 'nenhum', evals);
  // 2. endereços externos: só os conhecidos
  const conhecidos = /^(https:\/\/unpkg\.com\/mqtt@[\d.]+\/|wss:\/\/broker\.emqx\.io|https:\/\/moba-salas\.rafael-mj\.workers\.dev|http:\/\/www\.w3\.org\/2000\/svg|http:\/\/localhost)/;
  const cspMeta = (html.match(/<meta http-equiv=["']Content-Security-Policy["'] content="([^"]*)"/i) || [])[1] || '';
  const urls = [...new Set([...html.replace(cspMeta, '').matchAll(/(?:https?|wss?):\/\/[a-zA-Z0-9.\-]+(?::\d+)?[^\s'"`)<>]*/g)].map(m => m[0]))];
  const estranhos = urls.filter(u => !conhecidos.test(u));
  item('Endereços externos no jogo', estranhos.length ? '❌' : '✅', estranhos.length ? 'desconhecidos: ' + estranhos.join(', ') : `${urls.length}, todos conhecidos (servidor de salas e reserva MQTT)`, urls.length);
  // 3. código de terceiros carregado na hora, sem conferência de integridade
  const scriptsDin = [...html.matchAll(/createElement\('script'\)[^;]*;[^\n]*/g)].map(m => m[0]);
  const semIntegridade = scriptsDin.filter(s => !/integrity/.test(s) && !/\.src = '(?![a-z]+:|\/\/)[^']+'/.test(s)).length; // arquivo do próprio jogo (endereço relativo) não precisa
  item('Script de terceiros sem integridade (SRI)', semIntegridade ? '⚠️' : '✅', semIntegridade ? `${semIntegridade}: a reserva MQTT carrega ${(html.match(/https:\/\/unpkg\.com\/mqtt@[\d.]+/) || ['?'])[0]} sem "integrity"` : 'todos com integrity', semIntegridade);
  // 4. Política de segurança de conteúdo
  // presente, sem curinga, sem http:/https: genérico, com object-src 'none', e só com os endereços conhecidos (ou localhost, para testar)
  const cspDir = Object.fromEntries(cspMeta.split(';').map(d => d.trim().split(/\s+/)).filter(d => d[0]).map(([k, ...v]) => [k, v]));
  const cspFora = Object.values(cspDir).flat().filter(v => /:\/\//.test(v) && !conhecidos.test(v) && !/^(https:\/\/unpkg\.com|wss:\/\/moba-salas\.rafael-mj\.workers\.dev|(https?|wss?):\/\/(localhost|127\.0\.0\.1)(:\*)?)$/.test(v));
  const cspFrouxa = Object.entries(cspDir).filter(([, v]) => v.some(x => x === '*' || x === 'http:' || x === 'https:' || x === "'unsafe-eval'")).map(([k]) => k);
  const cspProbs = [...(cspDir['default-src'] ? [] : ['sem default-src']), ...((cspDir['object-src'] || []).includes("'none'") ? [] : ["sem object-src 'none'"]), ...cspFrouxa.map(k => k + ' aberto demais'), ...cspFora.map(u => 'endereço desconhecido ' + u)];
  item('Política de segurança de conteúdo (CSP)', !cspMeta ? '⚠️' : cspProbs.length ? '❌' : '✅', !cspMeta ? 'ausente: nada limita de onde a página carrega código' : cspProbs.length ? cspProbs.join('; ') : `presente, ${Object.keys(cspDir).length} regras, só endereços conhecidos`, cspMeta ? 1 : 0);
  // 5. innerHTML com dado que pode vir da rede, sem esc()
  const inner = html.split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => /innerHTML/.test(l));
  const suspeitos = inner.filter(([, l]) => /\$\{[^}]*(nick|_nick|\.no\b|d\.|m\.|msg|foe\b|o\.nick)[^}]*\}/.test(l) && !/\$\{esc\(/.test(l));
  item('innerHTML com dado da rede sem esc()', suspeitos.length ? '❌' : '✅', suspeitos.length ? 'linhas ' + suspeitos.map(s => s[0]).join(', ') : `${inner.length} usos de innerHTML; nenhum com apelido ou recado sem esc()`, suspeitos.length);
  // 6. armazenamento local só pelo store (com try/catch)
  const lsDireto = (html.match(/localStorage\./g) || []).length;
  item('localStorage fora do store', lsDireto > 2 ? '⚠️' : '✅', lsDireto > 2 ? `${lsDireto} usos (o store tem 2)` : 'só pelo store, com try/catch', lsDireto);
  // 7. todo comando do online tem conferência em duelExec
  const cmds = (html.match(/DUEL_CMDS = \[([^\]]+)\]/) || [, ''])[1].match(/'(\w+)'/g)?.map(s => s.slice(1, -1)) || [];
  const exec = html.slice(html.indexOf('function duelExec'), html.indexOf('function duelExec') + 4000);
  const semConf = cmds.filter(k => k !== 'callWave' && !new RegExp(`k === '${k}'|'${k}' \\|\\||k === '\\w+' \\|\\| k === '${k}'`).test(exec));
  item('Comandos do online conferidos em duelExec', semConf.length ? '❌' : '✅', semConf.length ? 'sem conferência: ' + semConf.join(', ') : `${cmds.length} comandos, todos com conferência de tipo/valor`, semConf.length);
  item('Comando "bot" só no 3v3', /k === 'bot'\) \{ if \(V\.team\)/.test(exec) ? '✅' : '❌', /k === 'bot'\) \{ if \(V\.team\)/.test(exec) ? 'recusado no duelo 1v1' : 'aceito no 1v1 (trava a partida)');
  // 8. limites para o que chega pela rede
  const lim = [[/cs\.length <= 12/, 'duelo: até 12 comandos por turno'], [/d\.c\.slice\(0, 24\)/, '3v3: até 24 comandos por pacote do convidado'], [/t3\.out\.length < 60/, '3v3: fila de 60'], [/slice\(0, 20\)/, 'apelidos cortados em 20 letras']];
  const faltam = lim.filter(([r]) => !r.test(html)).map(([, t]) => t);
  item('Limites para o que chega pela rede', faltam.length ? '❌' : '✅', faltam.length ? 'faltando: ' + faltam.join('; ') : lim.map(l => l[1]).join('; '));
  // 9. parâmetros da URL
  const urlOk = /code = String\(code \|\| ''\)\.toUpperCase\(\)\.replace\(\/\[\^A-Z0-9\]\/g, ''\)/.test(html) && /get\('salas'\); if \(q && \/\^\(localhost/.test(html);
  item('Parâmetros da URL (?sala3, ?salas)', urlOk ? '✅' : '⚠️', urlOk ? 'código limpo para A-Z0-9; ?salas só vale no localhost' : 'conferir a validação');
  // 10. segredos no repositório
  const padroes = /(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|(api[_-]?key|secret|password|senha)\s*[:=]\s*['"][^'"]{8,})/i;
  const arquivos = lista(RAIZ, p => /\.(js|mjs|html|json|toml|md|yml|yaml|txt|webmanifest)$/.test(p) && !/sons\.js$/.test(p));
  const vazados = arquivos.filter(p => padroes.test(fs.readFileSync(p, 'utf8'))).map(p => path.relative(RAIZ, p));
  item('Segredos no repositório', vazados.length ? '❌' : '✅', vazados.length ? vazados.join(', ') : `nenhum em ${arquivos.length} arquivos de texto`, vazados.length);
  // 11. service worker
  const sw = fs.existsSync(path.join(RAIZ, 'sw.js')) ? fs.readFileSync(path.join(RAIZ, 'sw.js'), 'utf8') : '';
  const swOk = sw && /searchParams\.get\('v'\)/.test(sw) && /if \(!local\) return;/.test(sw) && /res\.ok \|\| res\.type === 'opaque'/.test(sw) && /req\.method !== 'GET'/.test(sw);
  item('Service worker', swOk ? '✅' : '❌', swOk ? 'cache com o VERSAO; só GET; só a própria origem; não guarda resposta de erro' : 'conferir sw.js');
  // 12. servidor de salas
  const srv = fs.readFileSync(path.join(RAIZ, 'servidor/src/index.js'), 'utf8'), wr = fs.readFileSync(path.join(RAIZ, 'servidor/wrangler.toml'), 'utf8');
  const srvItens = [[/MAX_RECADO = \d+/, 'tamanho máximo de recado'], [/MAX_POR_SEG = \d+/, 'recados por segundo'], [/ENTRADAS_POR_MIN = \d+/, 'entradas por minuto'], [/VIDA_MS = /, 'sala expira'], [/CODIGO = \/\^\[A-Z0-9\]/, 'código validado'], [/origem não autorizada/, 'confere a origem']];
  const srvFalta = srvItens.filter(([r]) => !r.test(srv)).map(([, t]) => t), origens = (wr.match(/ORIGENS = "([^"]*)"/) || [, ''])[1];
  item('Servidor de salas', srvFalta.length || !origens ? '❌' : '✅', srvFalta.length ? 'faltando: ' + srvFalta.join(', ') : !origens ? 'ORIGENS vazio: qualquer site abre salas' : 'confere origem, código e papel; limita tamanho, ritmo e entradas; sala expira; ORIGENS: ' + origens.split(',').length + ' endereços');
  item('Limite de entradas do servidor', '⚠️', 'fica na memória de cada servidor da Cloudflare: somando vários, quem tenta adivinhar códigos consegue mais tentativas (risco baixo)');
  // 13. permissões do GitHub Actions
  const wf = lista(path.join(RAIZ, '.github/workflows')).map(p => [path.basename(p), fs.readFileSync(p, 'utf8')]);
  // cada fluxo precisa declarar permissões explícitas (sem write-all); escrever só onde precisa
  const perms = wf.map(([n, t]) => { const m = t.match(/^permissions:\s*\n((?:\s+[\w-]+: \w+\n?)+)/m); return [n, m ? m[1].trim().split(/\s*\n\s*/).join(', ') : /^permissions:\s*(read-all|\{\s*\})/m.test(t) ? 'só leitura' : null]; });
  const semPerm = perms.filter(([, p]) => !p || /write-all/.test(p)).map(([n]) => n);
  item('Permissões dos fluxos do GitHub', semPerm.length ? '⚠️' : '✅', semPerm.length ? 'sem "permissions" restrito: ' + semPerm.join(', ') : perms.map(([n, p]) => `${n}: ${p}`).join(' · '));
  // 14. reserva pública
  item('Reserva pública de salas (MQTT)', '⚠️', 'quando o servidor próprio falha, os recados passam por broker.emqx.io, onde qualquer um pode ouvir (só comandos de jogo, sem dado pessoal além do apelido)');
  const google = /fonts\.(googleapis|gstatic)\.com/.test(html);
  item('Fontes no próprio jogo', google ? '⚠️' : '✅', google ? 'fontes vindas do Google: o IP de quem joga vai para lá a cada visita' : 'arte/fontes (licença OFL): nada é pedido ao Google');
}

// ---------------------------------------------------------------- determinismo
function determinismo() {
  titulo('Determinismo (partida online)');
  // a mesma regra do test_duelo.js: ignora comentários de linha e as contas marcadas "só nos modos sozinhos" (nunca rodam no duelo)
  const proibido = /Math\.(hypot|sin|cos|tan|asin|acos|atan2?|exp|expm1|log\w*|pow|cbrt|sinh|cosh|tanh|random)\b|\*\*|Date\.now|new Date|performance\.now/;
  const ruins = sim.split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => proibido.test(l.replace(/\/\/.*$/, '')) && !/só nos modos sozinhos/.test(l));
  item('Sorteio, relógio e contas que variam entre navegadores nas regras', ruins.length ? '❌' : '✅', ruins.length ? 'linhas do bloco das regras: ' + ruins.map(r => r[0]).join(', ') : 'nada disso no bloco das regras (só + − × ÷ e Math.sqrt)', ruins.length);
  item('Retrato conferido entre os computadores', /Math\.imul\(h, 16777619\)/.test(html) ? '✅' : '⚠️', /Math\.imul\(h, 16777619\)/.test(html) ? 'mistura de inteiros com torres, bichos, deus, tiros, itens e recargas (v81)' : 'retrato antigo (soma simples)');
  item('Partida que se desencontrou', /function duelBad/.test(html) && /só avisa/.test(html) ? '⚠️' : '✅', 'é detectada, mas só avisa: não há conserto no meio da partida');
}

// ---------------------------------------------------------------- tamanhos
function tamanhos() {
  titulo('Tamanhos');
  const kb = fs.statSync(path.join(RAIZ, 'index.html')).size / 1024;
  item('index.html', kb > 600 ? '⚠️' : '✅', `${kb.toFixed(0)} KB, ${html.split('\n').length} linhas`, Math.round(kb), ' KB');
  const arte = lista(path.join(RAIZ, 'arte')), total = arte.reduce((a, p) => a + fs.statSync(p).size, 0);
  const pesados = arte.filter(p => fs.statSync(p).size > 400 * 1024).map(p => path.relative(RAIZ, p));
  item('Pasta arte/', mb(total) > 15 ? '⚠️' : '✅', `${mb(total).toFixed(1)} MB em ${arte.length} arquivos`, +mb(total).toFixed(2), ' MB');
  item('Imagens acima de 400 KB', pesados.length ? '⚠️' : '✅', pesados.length ? pesados.join(', ') : 'nenhuma', pesados.length);
  const naoWebp = arte.filter(p => /\.(png|jpe?g)$/i.test(p) && !/icone-/.test(p)).map(p => path.relative(RAIZ, p));
  item('Arte ainda em PNG/JPG (fora os ícones do app)', naoWebp.length ? '⚠️' : '✅', naoWebp.length ? naoWebp.length + ' arquivos' : 'nenhuma', naoWebp.length);
  const som = lista(path.join(RAIZ, 'som')).reduce((a, p) => a + fs.statSync(p).size, 0);
  item('Pasta som/', mb(som) > 5 ? '⚠️' : '✅', `${mb(som).toFixed(1)} MB`, +mb(som).toFixed(2), ' MB');
  const longas = html.split('\n').filter(l => l.length > 600).length;
  item('Linhas com mais de 600 caracteres', longas > 15 ? '⚠️' : '✅', `${longas} (difíceis de revisar e de juntar sem conflito)`, longas);
}

// ---------------------------------------------------------------- regra no node
function regraNode() {
  titulo('Desempenho da regra (node)');
  const m = { exports: {} }; new Function('module', sim)(m); const S = m.exports;
  const monta = W => { const g = S.newGame('kaela', 'survival', 3); g.state = 'play'; g.gold = 1e9; g.hero.lvl = 30; let n = 0;
    for (const o of S.SOCKETS) { if (n >= 60) break; if (S.place(g, o.id, S.ORDER[n % 5])) { const t = S.towerAt(g, o.id); S.upgrade(g, t); S.upgrade(g, t); S.upgrade(g, t, 'a'); S.upgrade(g, t); n++; } }
    g.wave = W - 1; g.countdown = 0; S.step(g, 1 / 60); return g; };
  for (const W of [20, 60, 100]) {
    const g = monta(W); let passos = 0, tot = 0, pior = 0, pico = 0;
    while (passos < 60 * 90) { const t0 = process.hrtime.bigint(); S.step(g, 1 / 60); const dt = Number(process.hrtime.bigint() - t0) / 1e6; tot += dt; pior = Math.max(pior, dt); passos++; pico = Math.max(pico, g.enemies.length); if (passos > 120 && !g.enemies.length && !g.queue.length) break; }
    const med = tot / passos, quadro3x = med * 18; // na 3× a tela roda até 18 passos por quadro
    item(`Rodada ${W} do Survival`, quadro3x > 8 ? '⚠️' : '✅', `pico de ${pico} inimigos · ${med.toFixed(3)} ms por passo · ~${quadro3x.toFixed(1)} ms por quadro na 3× (neste computador; celular ~5 a 10× mais)`, +quadro3x.toFixed(2), ' ms');
  }
  // listas que não podem crescer sem parar numa partida longa
  const g = monta(40); let maxShots = 0, maxEv = 0;
  for (let i = 0; i < 60 * 300; i++) { S.step(g, 1 / 60); maxShots = Math.max(maxShots, g.shots.length); maxEv = Math.max(maxEv, g.events.length); g.events.length = 0; }
  item('Listas numa partida de 5 min', maxShots > 2000 ? '❌' : '✅', `até ${maxShots} tiros em voo; eventos esvaziados a cada quadro pela tela; ${g.towers.length} torres; zonas ${g.zones.length}`, maxShots);
}

// ---------------------------------------------------------------- navegador
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.css': 'text/css' };
function servidor() {
  return new Promise(ok => {
    const s = http.createServer((req, res) => {
      const u = decodeURIComponent(new URL(req.url, 'http://x').pathname); const p = path.join(RAIZ, u.endsWith('/') ? u + 'index.html' : u);
      if (!p.startsWith(RAIZ) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': TIPOS[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
    });
    s.listen(0, '127.0.0.1', () => ok(s));
  });
}
async function navegador() {
  let chromium; try { ({ chromium } = require('playwright')); } catch { titulo('Desempenho no navegador'); item('Playwright', '⚠️', 'não encontrado: rode "npm install" em testes/ (ou use --rapido)'); return; }
  const srv = await servidor(), URL0 = `http://127.0.0.1:${srv.address().port}/index.html`;
  const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--enable-precise-memory-info', '--js-flags=--expose-gc'] }); // memória medida de verdade (sem isso o Chromium arredonda para 0)
  try {
    titulo('Carregamento');
    const ctx = await b.newContext({ viewport: { width: 1600, height: 900 } }), p = await ctx.newPage(), erros = [], falhas = [];
    let bytes = 0, arqs = 0; p.on('pageerror', e => erros.push(e.message));
    p.on('requestfinished', async r => { try { const s = await r.sizes(); bytes += s.responseBodySize; arqs++; } catch { } });
    p.on('requestfailed', r => { if (!/fonts\.(googleapis|gstatic)/.test(r.url())) falhas.push(r.url()); });
    p.on('response', r => { if (r.status() >= 400) falhas.push(r.status() + ' ' + r.url()); });
    const t0 = Date.now(); await p.goto(URL0); await p.waitForFunction(() => document.querySelector('.picks'), null, { timeout: 60000 });
    const tMenu = Date.now() - t0; await p.waitForTimeout(800); const menuB = bytes, menuN = arqs;
    item('Baixado até o menu', mb(menuB) > 5 ? '⚠️' : '✅', `${mb(menuB).toFixed(1)} MB em ${menuN} arquivos (rede local: ${(tMenu / 1000).toFixed(1)} s; num celular com 10 Mb/s seriam ~${(mb(menuB) * 8 / 10).toFixed(0)} s)`, +mb(menuB).toFixed(2), ' MB');
    await p.evaluate(() => { store.set('tutDone', true); heroId = 'zarin'; newRun('classico'); animCarrega(Object.keys(ANIM_K)); vfxCarrega(Object.keys(VFX_META)); });
    await p.waitForTimeout(6000);
    item('Toda a arte (efeitos e poses de todos)', mb(bytes) > 20 ? '⚠️' : '✅', `${mb(bytes).toFixed(1)} MB em ${arqs} arquivos`, +mb(bytes).toFixed(2), ' MB');
    item('Arquivos que falharam ao carregar', falhas.length ? '❌' : '✅', falhas.length ? falhas.slice(0, 6).join(' · ') : 'nenhum', falhas.length);

    titulo('Desempenho no navegador');
    const mede = async (W, seg) => p.evaluate(async ([W, seg]) => {
      store.set('tutDone', true); newRun('survival'); g.gold = 1e9; g.hero.lvl = 30; let n = 0;
      for (const o of SIM.SOCKETS) { if (n >= 60) break; if (SIM.place(g, o.id, SIM.ORDER[n % 5])) { const t = SIM.towerAt(g, o.id); SIM.upgrade(g, t); SIM.upgrade(g, t); SIM.upgrade(g, t, 'a'); SIM.upgrade(g, t); n++; } }
      if (W) { g.wave = W - 1; g.countdown = 0; } speed = 3; centerOn(1100, 700);
      drain(); fx.length = 0; // os efeitos das 180 melhorias feitas de uma vez acima não contam: na partida elas vêm aos poucos
      const d0 = draw, t = []; draw = function () { const a = performance.now(); const r = d0.apply(this, arguments); t.push(performance.now() - a); return r; };
      if (window.gc) window.gc(); const mem0 = performance.memory?.usedJSHeapSize || 0; let picoInim = 0, picoFx = 0; const fim = Date.now() + seg * 1000;
      while (Date.now() < fim) { await new Promise(r => setTimeout(r, 250)); picoInim = Math.max(picoInim, g.enemies.length); picoFx = Math.max(picoFx, fx.length); }
      draw = d0; t.sort((a, b) => a - b); if (window.gc) window.gc(); const mem1 = performance.memory?.usedJSHeapSize || 0; // coleta o lixo antes de medir: sobra só o que ficou preso
      return { med: t[t.length >> 1], p95: t[Math.floor(t.length * .95)], qps: t.length / seg, picoInim, picoFx, mem: (mem1 - mem0) / 1048576 };
    }, [W, seg]);
    const vazio = await mede(0, 5), cheio = await mede(100, 12);
    item('Desenho com o mapa quase vazio', vazio.med > 20 ? '⚠️' : '✅', `mediana ${vazio.med.toFixed(1)} ms por quadro, 95% abaixo de ${vazio.p95.toFixed(1)} ms (navegador sem placa de vídeo: compare só com as auditorias anteriores)`, +vazio.med.toFixed(1), ' ms');
    item('Desenho na rodada 100 do Survival, na 3×', cheio.med > 33 ? '⚠️' : '✅', `${cheio.picoInim} inimigos e ${cheio.picoFx} efeitos no pico · mediana ${cheio.med.toFixed(1)} ms, 95% abaixo de ${cheio.p95.toFixed(1)} ms · ${cheio.qps.toFixed(0)} quadros/s`, +cheio.med.toFixed(1), ' ms');
    item('Custo fixo do desenho (vazio ÷ cheio)', vazio.med / cheio.med > 0.6 ? '⚠️' : '✅', `${Math.round(vazio.med / cheio.med * 100)}% do custo com 100+ inimigos já existe com o mapa vazio: o gargalo é o desenho do quadro (inclinação em faixas), não a quantidade de inimigos`, Math.round(vazio.med / cheio.med * 100), '%');
    item('Efeitos na tela (teto 1500)', cheio.picoFx > 1400 ? '⚠️' : '✅', `pico de ${cheio.picoFx}`, cheio.picoFx);
    item('Memória durante 12 s de Survival na 3×', cheio.mem > 80 ? '⚠️' : '✅', `${cheio.mem >= 0 ? '+' : ''}${cheio.mem.toFixed(1)} MB presos depois de coletar o lixo (inclui a partida nova e os efeitos na tela)`, +cheio.mem.toFixed(1), ' MB');
    item('Erros na página', erros.length ? '❌' : '✅', erros.length ? erros.slice(0, 3).join(' · ') : 'nenhum', erros.length);
    await ctx.close();
  } finally { await b.close(); srv.close(); }
}

(async () => {
  const quando = new Date().toISOString().slice(0, 10), versao = (html.match(/const VERSAO = '([^']+)'/) || [, '?'])[1];
  linhas.push(`# Auditoria automática · ${versao} · ${quando}`, '', 'Gerada por `node testes/auditoria.js`. O roteiro completo (o que o script não alcança) está no [AUDITORIA.md](../AUDITORIA.md).');
  if (anterior) linhas.push('', `Comparada com a auditoria de ${anterior.quando} (${anterior.versao}).`);
  seguranca(); determinismo(); tamanhos(); regraNode();
  if (!RAPIDO) await navegador();
  linhas.splice(anterior ? 5 : 3, 0, '', `**Resumo:** ${achados['❌']} ❌ · ${achados['⚠️']} ⚠️ · ${achados['✅']} ✅`);
  const md = linhas.join('\n') + '\n';
  console.log(md);
  if (SAIDA) { fs.mkdirSync(path.dirname(path.resolve(SAIDA)), { recursive: true }); fs.writeFileSync(SAIDA + '.md', md); fs.writeFileSync(SAIDA + '.json', JSON.stringify({ quando, versao, rapido: RAPIDO, numeros }, null, 1) + '\n'); console.log(`gravado: ${SAIDA}.md e ${SAIDA}.json`); }
  console.log(achados['❌'] ? `auditoria: ${achados['❌']} problema(s)` : 'auditoria ok');
  process.exit(achados['❌'] ? 1 : 0);
})();
