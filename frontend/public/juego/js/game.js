/* =========================================================
   Flarelet: Rancho Guardián — motor del juego
   ========================================================= */
(function () {
'use strict';
var COLS = CFG.COLS, ROWS = CFG.ROWS;
var $ = function (id) { return document.getElementById(id); };
var cv = $('world'), cx = cv.getContext('2d');
var DPR = 1, W = 0, H = 0, T = 48, OX = 0, OY = 0;

/* ================= ASSETS ================= */
var IMG = {}, BYKEY = {}, loadedCount = 0;
function paintPlaceholder(a) {
  var c = document.createElement('canvas'); c.width = a.w; c.height = a.h;
  try { a.paint(c.getContext('2d'), a.w, a.h, a.key); } catch (e) { console.warn('placeholder', a.key, e); }
  return c;
}
function initAssets() {
  ASSETS.forEach(function (a) {
    BYKEY[a.key] = a;
    var ph = paintPlaceholder(a);
    IMG[a.key] = { img: ph, ph: ph, loaded: false, data: null };
    var im = new Image();
    im.onload = function () { IMG[a.key].img = im; IMG[a.key].loaded = true; loadedCount++; refreshIcons(); };
    im.src = 'assets/' + a.file;
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () {
    ['logo'].forEach(function (k) { if (!IMG[k].loaded) { IMG[k].ph = IMG[k].img = paintPlaceholder(BYKEY[k]); IMG[k].data = null; } });
    refreshIcons();
  });
}
function src(key) {
  var o = IMG[key]; if (!o) return '';
  if (o.loaded) return 'assets/' + BYKEY[key].file;
  return o.data || (o.data = o.ph.toDataURL());
}
function ic(key, cls) { return '<img class="ic ' + (cls || '') + '" data-a="' + key + '" src="' + src(key) + '" alt="">'; }
var iconTimer = 0;
function refreshIcons() {
  clearTimeout(iconTimer);
  iconTimer = setTimeout(function () {
    document.querySelectorAll('img[data-a]').forEach(function (im) { var s = src(im.getAttribute('data-a')); if (im.getAttribute('src') !== s) im.src = s; });
    var tb = $('titleBg'); if (tb) tb.style.backgroundImage = 'url(' + src('title_bg') + ')';
  }, 60);
}
function I(key) { return IMG[key] ? IMG[key].img : null; }

/* ================= SONIDO ================= */
var AC = null, soundOn = true;
/* ===== Puente con la web de Flarelet (iframe / postMessage / URL) ===== */
var QS = new URLSearchParams(location.search), EMBED = QS.get('dev') !== '1', REAL = null;
if (QS.get('riesgo')) REAL = { level: Math.max(0, Math.min(1, +QS.get('riesgo') || 0)), region: QS.get('region') || '' };
function emit(type, data) { try { if (window.parent !== window) window.parent.postMessage({ source: 'rancho-guardian', type: type, data: data || {} }, '*'); } catch (e) { } }
window.addEventListener('message', function (e) {
  var m = e.data; if (!m || m.source !== 'flarelet') return;
  if (m.type === 'risk' && typeof m.level === 'number') { REAL = { level: Math.max(0, Math.min(1, m.level)), region: m.region || '' }; if (U && U.started) toast(ic('ui_shield') + ' Datos reales de Flarelet' + (REAL.region ? ' (' + REAL.region + ')' : '') + ': riesgo ' + (REAL.level > .66 ? 'ALTO' : REAL.level > .33 ? 'medio' : 'bajo') + ' hoy.', REAL.level > .66 ? 'warn' : ''); }
});
var OPT = { big: false, calm: false, lite: false, vib: true };
try { var _o = JSON.parse(localStorage.getItem('rg_opts') || 'null'); if (_o) for (var _k in _o) OPT[_k] = _o[_k]; else if (navigator.deviceMemory && navigator.deviceMemory <= 3) OPT.lite = true; } catch (e) { }
if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches && !localStorage.getItem('rg_opts')) OPT.calm = true;
function applyOpts() { document.documentElement.classList.toggle('big', !!OPT.big); try { localStorage.setItem('rg_opts', JSON.stringify(OPT)); } catch (e) { } if (typeof layout === 'function' && W) layout(); }
function vib(ms) { if (OPT.vib && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { } }
function snd(type) {
  if (!soundOn) return;
  try {
    if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
    var t = AC.currentTime;
    var seq = { click: [[660, .05]], coin: [[880, .06], [1320, .09]], harvest: [[520, .05], [780, .08]], alert: [[440, .12], [330, .14], [440, .12]],
      level: [[523, .1], [659, .1], [784, .1], [1046, .2]], bad: [[220, .2], [160, .3]], water: null, build: [[300, .06], [420, .08]], quest: [[660, .08], [880, .08], [990, .16]] }[type];
    if (type === 'water' || type === 'fire') {
      var len = type === 'water' ? .18 : .4, buf = AC.createBuffer(1, AC.sampleRate * len, AC.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      var s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
      f.type = type === 'water' ? 'highpass' : 'lowpass'; f.frequency.value = type === 'water' ? 1800 : 600; g.gain.value = .12;
      s.buffer = buf; s.connect(f); f.connect(g); g.connect(AC.destination); s.start(); return;
    }
    if (!seq) return;
    seq.forEach(function (n) {
      var o = AC.createOscillator(), g = AC.createGain(); o.type = 'triangle'; o.frequency.value = n[0];
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.12, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + n[1]);
      o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + n[1] + .02); t += n[1] * .9;
    });
  } catch (e) { }
}

/* ================= ESTADO ================= */
var S = null;
var U = { tool: 'hand', seed: 'trigo', place: null, move: null, hover: null, panel: null, speed: 1, paused: false, started: false };
var FX = [], PART = [], toasts = [];
var cov = [], covTimer = 0, indexVal = 50, secTimer = 0, rainT = 0, truckX = 0, truckAway = 0;
var TRUCK_PARK = 6.9, TR = { c: 6.9, dir: 1, st: 'park' };
function truckPark() { var P = CFG.PARCEL, py = Math.floor(CFG.ROAD / P), px = Math.floor(16 / P); while (px > 0 && S.land[(px - 1) + ',' + py]) px--; return px * P + .9; }

function T0(g) { return { g: g || 'grass', crop: null, weed: 0, fire: 0, ft: 0, wet: 0, b: 0 }; }
function newGame() {
  S = { v: 2, land: {}, coins: CFG.START_COINS, xp: 0, lvl: 1, water: CFG.START_WATER, day: 1, t: 0, inv: { trigo: 2 }, grid: [], blds: [], hz: [], orders: [], story: 0, storyClaim: false,
    sides: [], stats: {}, up: {}, seen: {}, ach: {}, fc: {}, wind: { x: 1, y: 0 }, critRun: 0, critFire: false, nid: 1, sideCd: 5, cert: false, lostToday: false };
  for (var r = 0; r < ROWS; r++) { var row = []; for (var c = 0; c < COLS; c++) row.push(T0()); S.grid.push(row); }
  var X = 6, Y = 6, RD = CFG.ROAD;
  for (var py = 1; py <= 2; py++) for (var px = 1; px <= 3; px++) S.land[px + ',' + py] = 1;
  for (c = 0; c < COLS; c++) S.grid[RD][c].g = 'path';
  for (r = Y + 3; r < RD; r++) S.grid[r][X + 5].g = 'path';
  [[13, 9], [14, 9], [15, 9], [13, 10], [14, 10], [15, 10], [16, 10], [14, 11], [15, 11], [16, 11], [16, 9], [14, 8]].forEach(function (p) { S.grid[p[1] + Y][p[0] + X].g = 'water'; });
  // estanques y arroyo en terrenos por comprar
  [[2, 2], [3, 2], [2, 3], [3, 3], [4, 3], [26, 19], [27, 19], [26, 20], [27, 20], [27, 21], [25, 20], [8, 20], [9, 20], [9, 21], [10, 21]].forEach(function (p) { S.grid[p[1]][p[0]].g = 'water'; });
  for (r = Y + 8; r < Y + 10; r++) for (c = X + 3; c < X + 7; c++) S.grid[r][c].g = 'soil';
  addB('casa', X + 3, Y + 1); addB('granero', X + 8, Y + 1); addB('cobertizo', X + 12, Y + 2); addB('basurero', X + 15, Y + 4); addB('pozo', X + 6, Y + 4);
  [[1, 2], [10, 9], [11, 10], [12, 8], [2, 10], [14, 1], [17, 3]].forEach(function (p, i) { S.grid[p[1] + Y][p[0] + X].weed = i < 3 ? .2 : .7; });
  for (var i = 0; i < 3; i++) S.orders.push(makeOrder());
  for (var d = 1; d < 30; d++) fc(d);
}
function addB(type, c, r) {
  var b = { id: S.nid++, type: type, c: c, r: r, hp: 100, ruin: false, q: [], done: 0 };
  S.blds.push(b); occupy(b, b.id); return b;
}
function occupy(b, val) { var d = BUILDINGS[b.type]; for (var y = 0; y < d.h; y++) for (var x = 0; x < d.w; x++) { var t = S.grid[b.r + y][b.c + x]; t.b = val; if (val) { t.weed = 0; t.crop = null; if (t.g === 'soil') t.g = 'grass'; } } }
function bById(id) { for (var i = 0; i < S.blds.length; i++) if (S.blds[i].id === id) return S.blds[i]; return null; }
function pk(c, r) { return Math.floor(c / CFG.PARCEL) + ',' + Math.floor(r / CFG.PARCEL); }
function owned(c, r) { return !!(S && S.land[pk(c, r)]); }
function landBought() { return Object.keys(S.land).length - 6; }
function landPrice() { var n = landBought(); return Math.round(200 * Math.pow(1.45, n) / 50) * 50; }
function landLvl() { return 2 + Math.floor(landBought() * .7); }
function parcelBuyable(px, py) {
  if (S.land[px + ',' + py]) return false;
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(function (d) { return S.land[(px + d[0]) + ',' + (py + d[1])]; });
}
function tileAt(c, r) { return r >= 0 && r < ROWS && c >= 0 && c < COLS ? S.grid[r][c] : null; }
function season(d) { return SEASONS[Math.floor(((d || S.day) - 1) / CFG.SEASON_DAYS) % SEASONS.length]; }
function fc(d) {
  if (S.fc[d] !== undefined) return S.fc[d];
  var s = season(d), ev = null, r = rng(d * 7919 + 13), roll = r();
  if (d > 2) { var acc = 0; for (var k in EVENTS) { var ch = EVENTS[k].chance[s.id] || 0; acc += ch; if (roll < acc) { ev = k; break; } } }
  if (!ev && d > 3 && d % 6 === 0) ev = 'inspeccion';
  S.fc[d] = ev; return ev;
}
function todayEv() { return fc(S.day); }
function dayRisk(d) { var s = season(d), e = fc(d); return s.risk * (REAL ? .6 + REAL.level * .9 : 1) * (e === 'calor' ? 1.7 : 1) * (e === 'viento' ? 1.3 : 1) * (e === 'lluvia' ? .25 : 1); }
function riskLabel(v) { return v < .5 ? ['Bajo', '#4fcf5a'] : v < 1.1 ? ['Moderado', '#ffc83d'] : v < 1.9 ? ['Alto', '#ff8a2b'] : ['Extremo', '#ff3b1f']; }
function stat(k) { return S.stats[k] || 0; }
function inc(k, n) { S.stats[k] = (S.stats[k] || 0) + (n || 1); }
function invTotal() { var s = 0; for (var k in S.inv) s += S.inv[k]; return s; }
function cap() { return CFG.BASE_CAP + (S.up.granero2 ? 40 : 0) + (S.up.granero3 ? 60 : 0); }
function waterMax() { return CFG.START_WATER + 30 * countB('tanque'); }
function countB(type, any) { return S.blds.filter(function (b) { return b.type === type && (any || !b.ruin); }).length; }
function sensorR() { return S.up.sensorv2 ? 4 : 3; }
function growMul() { var e = todayEv(); return season().grow * (S.up.compost ? 1.1 : 1) * (S.up.riego ? 1.2 : 1) * (e === 'lluvia' ? 1.3 : 1); }
function bKey(b) { return b.type === 'basurero' && S.up.compost ? 'bld_compostera' : 'bld_' + b.type; }
function bName(b) { return b.type === 'basurero' && S.up.compost ? 'Compostera' : BUILDINGS[b.type].n; }

/* ================= ECONOMÍA ================= */
function addCoins(n, x, y) { S.coins += n; if (x !== undefined) fx(x, y, (n > 0 ? '+' : '') + n, '#ffd23d', 'ui_coin'); }
function addXp(n, x, y) {
  S.xp += n; if (x !== undefined) fx(x, y - 18, '+' + n + ' XP', '#7ad7ff');
  while (S.xp >= xpNeed(S.lvl)) { S.xp -= xpNeed(S.lvl); S.lvl++; levelUp(); }
}
function levelUp() {
  snd('level'); emit('levelUp', { lvl: S.lvl }); if (S.tut) queueUnlocks(S.lvl);
  var un = [];
  for (var k in CROPS) if (CROPS[k].lvl === S.lvl) un.push(ic('crop_' + k + '_3') + CROPS[k].n);
  for (k in BUILDINGS) if (BUILDINGS[k].shop && BUILDINGS[k].lvl === S.lvl) un.push(ic('bld_' + k) + BUILDINGS[k].n);
  UPGRADES.forEach(function (u) { if (u.lvl === S.lvl) un.push(ic(u.icon) + u.n); });
  queueModal('<div class="center"><div class="big">' + ic('ui_xp', 'xl') + '</div><h1>¡Nivel ' + S.lvl + '!</h1>' +
    (un.length ? '<p>Desbloqueaste:</p><div class="unl">' + un.map(function (u) { return '<span>' + u + '</span>'; }).join('') + '</div>' : '<p>Sigue así, granjero.</p>') +
    '<button class="go" data-close>¡Genial!</button></div>');
}
function gain(item, n) { S.inv[item] = (S.inv[item] || 0) + n; }
function has(req) { for (var k in req) if ((S.inv[k] || 0) < req[k]) return false; return true; }
function take(req) { for (var k in req) S.inv[k] -= req[k]; }
function availableItems() {
  var out = [];
  for (var k in CROPS) if (CROPS[k].lvl <= S.lvl) out.push(k);
  for (k in BUILDINGS) { var p = BUILDINGS[k].prod; if (p && countB(k) > 0) out.push(p.out); }
  return out;
}
function itemXp(k) { return CROPS[k] ? CROPS[k].xp : Math.round(ITEMS[k].sell / 8); }
function makeOrder() {
  var pool = availableItems(), r = Math.random, n = Math.min(pool.length, 1 + Math.floor(r() * (S.lvl > 2 ? 3 : 2)));
  pool.sort(function () { return r() - .5; });
  var items = {}, val = 0, xp = 0;
  for (var i = 0; i < n; i++) {
    var k = pool[i], price = ITEMS[k].sell, q = Math.max(1, Math.round((2 + S.lvl * .6) * (25 / (price + 15)) * (.6 + r() * .8)));
    q = Math.min(q, 8); items[k] = q; val += price * q; xp += itemXp(k) * q;
  }
  return { items: items, c: Math.round(val * 1.45 / 5) * 5 + 5, xp: Math.max(3, Math.round(xp * 1.2)), wait: 0 };
}

/* ================= ÍNDICE DE SEGURIDAD ================= */
function computeCov() {
  cov = []; var R = sensorR(), sens = S.blds.filter(function (b) { return b.type === 'sensor' && !b.ruin; });
  for (var r = 0; r < ROWS; r++) { var row = []; for (var c = 0; c < COLS; c++) { var on = false; for (var i = 0; i < sens.length && !on; i++) if (Math.hypot(sens[i].c - c, sens[i].r - r) <= R + .5) on = true; row.push(on); } cov.push(row); }
}
function bCovered(b) { var d = BUILDINGS[b.type]; for (var y = 0; y < d.h; y++) for (var x = 0; x < d.w; x++) if (cov[b.r + y] && cov[b.r + y][b.c + x]) return true; return false; }
function flam(t) {
  if (t.wet > 0 || t.lk) return 0;
  if (t.b) { var b = bById(t.b); return b && !b.ruin ? BUILDINGS[b.type].fuel : 0; }
  if (t.weed) return t.weed > .6 ? 1 : .5;
  if (t.crop) return cropStage(t.crop) === 3 ? .6 : .35;
  if (t.g === 'grass') { var s = season().id; return s === 'critica' ? .3 : s === 'seca' ? .22 : s === 'lluvias' ? .08 : .15; }
  return 0;
}
function computeIndex() {
  var imp = S.blds.filter(function (b) { return !b.ruin && BUILDINGS[b.type].hz.length; });
  var score = 40, covN = 0, ring = 0, safe = 0;
  imp.forEach(function (b) {
    if (bCovered(b)) covN++;
    var d = BUILDINGS[b.type];
    for (var y = b.r - 1; y <= b.r + d.h; y++) for (var x = b.c - 1; x <= b.c + d.w; x++) {
      if (y >= b.r && y < b.r + d.h && x >= b.c && x < b.c + d.w) continue;
      var t = tileAt(x, y); if (!t) continue; ring++;
      if (t.b || t.g === 'gravel' || t.g === 'path' || t.g === 'water' || (t.g === 'soil' && !t.crop)) safe++;
    }
  });
  score += imp.length ? 20 * covN / imp.length : 0;
  score += ring ? 15 * safe / ring : 0;
  score += 10 * Math.min(1, waterMax() / 100);
  if (countB('extintor')) score += 5; if (countB('aspersor')) score += 5; if (countB('brigada')) score += 5;
  ['compost', 'elec', 'pajar', 'bodega', 'estufa'].forEach(function (k) { if (S.up[k]) score += 2; });
  var weeds = 0, fires = 0;
  for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) { var t = S.grid[r][c]; if (t.weed) weeds += t.weed > .6 ? 2.2 : 1.2; if (t.fire) fires++; }
  score -= weeds + S.hz.filter(function (h) { return h.seen; }).length * 6 + fires * 4;
  return Math.max(0, Math.min(100, Math.round(score)));
}

/* ================= SIMULACIÓN ================= */
function update(dt) {
  var s = season(), ev = todayEv();
  S.t += dt;
  if (S.t >= CFG.DAY_LEN) endDay();
  // agua
  S.water = Math.min(waterMax(), S.water + (S.up.bomba ? 1 : .5) * (countB('pozo') ? 1 : .3) * dt);
  // cultivos
  var gm = growMul();
  for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) {
    var t = S.grid[r][c];
    if (t.crop && t.crop.t < CROPS[t.crop.id].t) t.crop.t += dt * gm;
    if (t.weed) { t.weed = Math.max(.05, Math.min(1, t.weed + (ev === 'lluvia' ? -.02 : .006 * s.dry * (ev === 'calor' ? 2 : 1)) * dt)); }
    if (t.wet > 0) t.wet -= dt;
    if (t.fire > 0) updateFire(t, c, r, dt, s, ev);
  }
  // producción
  S.blds.forEach(function (b) {
    var p = BUILDINGS[b.type].prod; if (!p || b.ruin || !b.q.length) return;
    b.q[0] += dt; if (b.q[0] >= p.t) { b.q.shift(); b.done++; }
  });
  // peligros
  S.hz.forEach(function (h) {
    h.t += dt;
    if (!h.seen && (h.cov || h.t > h.max * .4)) { h.seen = true; if (h.cov) alertSensor(h); }
  });
  for (var i = S.hz.length - 1; i >= 0; i--) { var h = S.hz[i]; if (h.t >= h.max) { S.hz.splice(i, 1); ignite(h); } }
  // cada segundo
  secTimer += dt;
  while (secTimer >= 1) { secTimer -= 1; tick1(s, ev); }
  // pedidos
  S.orders.forEach(function (o, i) { if (o.wait > 0) { o.wait -= dt; if (o.wait <= 0) S.orders[i] = makeOrder(); } });
  if (truckAway > 0) truckAway -= dt;
  // camión: se va hacia el este, desaparece y vuelve en sentido contrario
  var EDGE = -MG - 1.5; TRUCK_PARK = truckPark();
  if (TR.st === 'leave') { TR.dir = -1; TR.c -= 5 * dt; if (TR.c <= EDGE) TR.st = 'away'; }
  else if (TR.st === 'away') { if (!S.orders.some(function (o) { return o.wait > 0; })) { TR.st = 'come'; TR.c = EDGE; TR.dir = 1; } }
  else if (TR.st === 'come') { TR.dir = 1; TR.c += 4 * dt * Math.max(.35, Math.min(1, (TRUCK_PARK - TR.c) / 3)); if (TR.c >= TRUCK_PARK - .02) { TR.c = TRUCK_PARK; TR.st = 'park'; snd('click'); toast(ic('ui_truck') + ' ¡Llegó el camión con un pedido nuevo!', ''); } }
  else if (TR.st === 'park' && Math.abs(TR.c - TRUCK_PARK) > .03) { var dd = TRUCK_PARK - TR.c; TR.dir = dd > 0 ? 1 : -1; TR.c += Math.sign(dd) * Math.min(Math.abs(dd), 3 * dt); if (Math.abs(TRUCK_PARK - TR.c) <= .03) TR.dir = 1; }
  if (S.sideCd > 0) S.sideCd -= dt;
}
function tick1(s, ev) {
  computeCov(); indexVal = computeIndex();
  var started = S.story >= 4 || S.day >= 2;
  // maleza nueva
  var weeds = 0; for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) if (S.grid[r][c].weed) weeds++;
  if (weeds < 28 && Math.random() < .045 * s.weed * (ev === 'lluvia' ? 1.4 : 1)) {
    for (var k = 0; k < 8; k++) { var x = Math.floor(Math.random() * COLS), y = Math.floor(Math.random() * ROWS), t = S.grid[y][x]; if (t.g === 'grass' && !t.b && !t.fire && !t.weed && owned(x, y)) { t.weed = .05; break; } }
  }
  // ignición de maleza seca
  if (started && ev !== 'lluvia') for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) { t = S.grid[r][c]; if (t.weed >= 1 && !t.fire && Math.random() < .0011 * s.risk * (ev === 'calor' ? 1.6 : 1)) { setFire(t, 1); toast(ic('weed_dry') + ' ¡La maleza seca se prendió!', 'bad'); } }
  // peligros en edificios
  var maxHz = 2 + Math.floor(S.lvl / 3) + (s.id === 'critica' ? 1 : 0);
  if (started && ev !== 'lluvia' && S.hz.length < maxHz) {
    S.blds.forEach(function (b) {
      if (b.ruin) return;
      BUILDINGS[b.type].hz.forEach(function (hz) {
        if (S.hz.some(function (h) { return h.b === b.id; })) return;
        var rate = .0042 * s.risk * (ev === 'calor' ? 1.7 : 1) * mitig(hz);
        if (Math.random() < rate && S.hz.length < maxHz) spawnHazard(b, hz);
      });
    });
  }
  // forzar el primer peligro para la misión
  if (S.story === 4 && !S.hz.length && !stat('hazards')) { var cand = S.blds.filter(function (b) { return b.type === 'basurero' || b.type === 'casa'; })[0]; if (cand) spawnHazard(cand, BUILDINGS[cand.type].hz[0]); }
  // aspersores y brigada
  S.blds.forEach(function (b) {
    if (b.ruin) return;
    if (b.type === 'aspersor') forTiles(b.c, b.r, 2, function (t, x, y) { if (t.fire && S.water >= 2) { S.water -= 2; t.fire -= 1.2; splash(x, y); if (t.fire <= 0) putOut(t, x, y, false); } });
    if (b.type === 'brigada') {
      var f = firesList(); if (f.length) { var q = f[Math.floor(Math.random() * f.length)]; q.t.fire -= 1.5; splash(q.x, q.y); if (q.t.fire <= 0) putOut(q.t, q.x, q.y, false); }
      b.cd = (b.cd || 0) + 1; if (b.cd >= 25 && S.hz.length) { b.cd = 0; var h = S.hz[0]; resolveHazard(h, true); }
    }
  });
  // lluvia apaga
  if (ev === 'lluvia') firesList().forEach(function (q) { q.t.fire -= .6; if (q.t.fire <= 0) putOut(q.t, q.x, q.y, false); });
  // misiones secundarias
  if (S.sides.length < 3 && S.sideCd <= 0 && S.story >= 2) { var sq = makeSide(); if (sq) { S.sides.push(sq); S.sideCd = 25; toast(ic(NPCS[sq.npc].icon) + ' Nueva misión de ' + NPCS[sq.npc].n, 'info'); } }
  checkGoals();
  if (firesList().length) { if (season().id === 'critica') S.critFire = true; }
  if (Math.random() < .05) save();
  updateHud();
}
function mitig(hz) {
  var m = 1;
  if (hz === 'cables' && S.up.elec) m *= .4; if (hz === 'heno' && S.up.pajar) m *= .4; if (hz === 'combustible' && S.up.bodega) m *= .3;
  if (hz === 'fogon' && S.up.estufa) m *= .4; if (hz === 'quema' && S.up.compost) m *= .2; return m;
}
function spawnHazard(b, type) {
  var c = bCovered(b), mx = 35 * (c ? (S.up.sensorv2 ? 2 : 1.5) : 1);
  S.hz.push({ id: S.nid++, type: type, b: b.id, t: 0, max: mx, cov: c, seen: false });
}
function alertSensor(h) {
  var b = bById(h.b); if (!b) return;
  var temp = 38 + Math.round(Math.random() * 18), hum = 8 + Math.round(Math.random() * 14);
  toast(ic('bld_sensor') + ' <b>Sensor Flarelet:</b> ' + temp + ' °C, humedad ' + hum + '%. ' + HAZARDS[h.type].n + ' en ' + bName(b) + '.', 'warn');
  snd('alert');
}
function ignite(h) {
  var b = bById(h.b); if (!b || b.ruin) return;
  var d = BUILDINGS[b.type], x = b.c + Math.floor(Math.random() * d.w), y = b.r + Math.floor(Math.random() * d.h);
  setFire(S.grid[y][x], 1.2); snd('fire');
  toast(ic(HAZARDS[h.type].icon) + ' <b>¡Incendio en ' + bName(b) + '!</b> ' + HAZARDS[h.type].n + ' sin atender. ¡Usa agua!', 'bad');
  if (!S.seen['fire']) { S.seen['fire'] = 1; tipModal('fire'); }
}
function setFire(t, v) { if (flam(t) <= 0 && !t.b) return; if (!t.fire) t.ft = 0; t.fire = Math.max(t.fire, v); }
function updateFire(t, c, r, dt, s, ev) {
  t.fire = Math.min(3, t.fire + .22 * dt); t.ft += dt;
  if (Math.random() < dt * 3) PART.push({ x: wx(c + .5, r + .5) + (Math.random() - .5) * 40, y: wy(c + .5, r + .5) - 30, vy: -40 - Math.random() * 40, vx: (S.wind.x - S.wind.y) * (ev === 'viento' ? 40 : 12) + (Math.random() - .5) * 14, life: 1.6, k: 'smoke', s: 16 + Math.random() * 16 });
  if (t.b) {
    var b = bById(t.b);
    if (b && !b.ruin) {
      b.hp -= t.fire * dt * .8;
      if (b.hp <= 0) loseBuilding(b);
    } else { t.fire = 0; }
  } else {
    var dur = t.weed ? 7 : t.crop ? 9 : 6;
    if (t.ft > dur) { t.fire = 0; t.weed = 0; t.crop = null; if (t.g === 'grass') t.g = 'burnt'; t.burnT = 0; return; }
  }
  // propagación
  var spreadMul = s.spread * (ev === 'viento' ? 1.6 : 1);
  [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].forEach(function (d) {
    var n = tileAt(c + d[0], r + d[1]); if (!n || n.fire || !owned(c + d[0], r + d[1])) return;
    var fl = flam(n); if (!fl) return;
    var diag = d[0] && d[1] ? .5 : 1, dot = (d[0] * S.wind.x + d[1] * S.wind.y) / Math.hypot(d[0], d[1]);
    var wf = 1 + dot * (ev === 'viento' ? 1 : .3);
    var sameB = t.b && n.b === t.b ? 3 : 1;
    if (Math.random() < .05 * t.fire * fl * spreadMul * wf * diag * sameB * dt) { setFire(n, .6); }
  });
}
function loseBuilding(b) {
  b.ruin = true; b.hp = 0; b.q = []; b.done = 0;
  var d = BUILDINGS[b.type];
  for (var y = 0; y < d.h; y++) for (var x = 0; x < d.w; x++) S.grid[b.r + y][b.c + x].fire = 0;
  S.hz = S.hz.filter(function (h) { return h.b !== b.id; });
  S.lostToday = true; S.critRun = 0; inc('lost');
  snd('bad'); shake = OPT.calm ? 0 : .6; vib([120, 60, 120]);
  toast(ic('ruin_2x2') + ' <b>Perdiste: ' + bName(b) + '.</b> Tócalo para repararlo.', 'bad');
}
function firesList() { var o = []; for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) if (S.grid[r][c].fire > 0) o.push({ t: S.grid[r][c], x: c, y: r }); return o; }
function forTiles(c0, r0, R, fn) { for (var y = r0 - R; y <= r0 + R; y++) for (var x = c0 - R; x <= c0 + R; x++) { var t = tileAt(x, y); if (t && Math.hypot(x - c0, y - r0) <= R + .5) fn(t, x, y); } }
function putOut(t, x, y, byPlayer) {
  t.fire = 0; t.wet = 8;
  if (byPlayer) { emit('fireOut', { day: S.day }); inc('firesOut'); addXp(2, wx(x + .5, y + .5), wy(x + .5, y + .5) - 40); }
}
function endDay() {
  var s = season(), ev = todayEv();
  if (ev === 'inspeccion') {
    if (indexVal >= 70) { addCoins(150); toast(ic('ev_inspeccion') + ' <b>Inspección aprobada.</b> +150 monedas por tener la granja preparada.', 'good'); snd('coin'); }
    else toast(ic('ev_inspeccion') + ' Inspección: tu Índice era ' + indexVal + '. Necesitas 70. ¡La próxima!', 'warn');
  }
  if (s.id === 'critica') {
    if (!S.lostToday) { S.critRun++; S.stats.critSurvived = Math.max(stat('critSurvived'), S.critRun); }
    var last = (S.day % CFG.SEASON_DAYS) === 0;
    if (last) { if (!S.critFire) S.stats.cleanCrit = 1; S.critFire = false; }
  }
  S.lostToday = false;
  S.day++; S.t = 0;
  for (var d = S.day; d < S.day + 16; d++) fc(d);
  var ns = season(), ne = todayEv();
  if (ne === 'viento') { var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]]; var w = dirs[Math.floor(Math.random() * 4)]; S.wind = { x: w[0], y: w[1] }; }
  for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) { var t = S.grid[r][c]; if (t.g === 'burnt' && !t.fire) { t.burnT = (t.burnT || 0) + 1; if (t.burnT >= 2) t.g = 'grass'; } }
  if (ns !== s) { banner(ns.icon, ns.n, ns.tip, ns.color); }
  else banner(ne ? EVENTS[ne].icon : ns.icon, 'Día ' + S.day + (ne ? ' · ' + EVENTS[ne].n : ''), ne ? EVENTS[ne].d : 'Riesgo ' + riskLabel(dayRisk(S.day))[0].toLowerCase() + ' según el pronóstico Flarelet.', ne ? '#2ec4b6' : ns.color);
  if (ne === 'lluvia') S.hz = [];
  save();
}

/* ================= MISIONES ================= */
function goalVal(g) {
  var k = g.k;
  if (k.indexOf('has:') === 0) return countB(k.slice(4));
  if (k === 'index') return indexVal;
  if (k === 'certify') return S.lvl >= 8 && indexVal >= 85 ? 1 : 0;
  if (k === 'level') return S.lvl;
  return stat(k);
}
function checkGoals() {
  var st = STORY[S.story];
  if (st && !S.storyClaim && goalVal(st.goal) >= st.goal.n) { S.storyClaim = true; snd('quest'); toast(ic('ui_quest') + ' <b>¡Misión completada!</b> ' + st.t + ' — reclama tu premio.', 'good'); }
  S.sides.forEach(function (q) { if (q.type === 'count' && !q.ready && stat(q.k) - q.start >= q.n) { q.ready = true; snd('quest'); toast(ic(NPCS[q.npc].icon) + ' Misión lista: ' + q.t, 'good'); } });
  ACHIEVEMENTS.forEach(function (a) {
    if (S.ach[a.id]) return;
    if (goalVal({ k: a.k }) >= a.n2) { S.ach[a.id] = 1; addCoins(50); snd('level'); toast(ic('ui_trophy') + ' <b>Logro:</b> ' + a.n + ' (+50)', 'good'); }
  });
}
function claimStory() {
  var st = STORY[S.story]; if (!st || !S.storyClaim) return;
  if (goalVal(st.goal) < st.goal.n) { S.storyClaim = false; updateHud(); return; }
  addCoins(st.r.c); addXp(st.r.xp); snd('coin');
  S.story++; S.storyClaim = false;
  var nx = STORY[S.story];
  if (st.goal.k === 'certify') { S.cert = true; showCert(); emit('certified', { day: S.day }); }
  else if (nx) dialog(nx.npc, nx.t, nx.d);
  checkGoals(); render_panel();
}
function makeSide() {
  var pool = SIDE.filter(function (q) { return q.lvl <= S.lvl && !S.sides.some(function (s) { return s.tpl === SIDE.indexOf(q); }); });
  var av = availableItems();
  for (var tries = 0; tries < 10 && pool.length; tries++) {
    var tp = pool[Math.floor(Math.random() * pool.length)], idx = SIDE.indexOf(tp);
    if (tp.type === 'deliver') {
      var it = tp.items.filter(function (i) { return av.indexOf(i) >= 0; }); if (!it.length) continue;
      var k = it[Math.floor(Math.random() * it.length)], n = Math.max(1, Math.round((3 + S.lvl * .5) * 30 / (ITEMS[k].sell + 20)));
      var need = {}; need[k] = n;
      return { tpl: idx, npc: tp.npc, type: 'deliver', t: tp.t, d: tp.d, need: need, c: Math.round(ITEMS[k].sell * n * 1.8 + 15), xp: Math.round(itemXp(k) * n * 1.5 + 5) };
    } else {
      var nn = tp.base + Math.floor(S.lvl / 2);
      if (tp.k === 'sensorHz' && !countB('sensor')) continue;
      return { tpl: idx, npc: tp.npc, type: 'count', t: tp.t, d: tp.d, k: tp.k, n: nn, start: stat(tp.k), c: 25 + nn * 8, xp: 8 + nn * 2 };
    }
  }
  return null;
}
function claimSide(i) {
  var q = S.sides[i]; if (!q) return;
  if (q.type === 'deliver') { if (!has(q.need)) return toast('Te faltan productos para esta misión.', 'warn'); take(q.need); }
  else if (!q.ready) return;
  addCoins(q.c); addXp(q.xp); inc('sides'); snd('coin');
  S.sides.splice(i, 1); S.sideCd = 20; checkGoals(); render_panel(); updateHud();
}

/* ================= ACCIONES EN EL MAPA ================= */
function hazardOn(b) { for (var i = 0; i < S.hz.length; i++) if (S.hz[i].b === b.id) return S.hz[i]; return null; }
function resolveHazard(h, auto) {
  var b = bById(h.b); S.hz = S.hz.filter(function (x) { return x !== h; });
  inc('hazards'); if (h.cov) inc('sensorHz');
  var cxp = b ? b._x || 0 : 0, cyp = b ? (b._top || 0) - 20 : 0;
  if (!auto) { addCoins(5, cxp, cyp); addXp(4, cxp, cyp); snd('harvest'); }
  else toast(ic('bld_brigada') + ' La brigada atendió: ' + HAZARDS[h.type].n + '.', 'info');
  if (!S.seen[h.type]) { S.seen[h.type] = 1; tipModal(h.type); }
  else if (!auto) toast(ic(HAZARDS[h.type].icon) + ' <b>' + HAZARDS[h.type].fix + '.</b> ' + HAZARDS[h.type].tip, 'info', 4500);
  checkGoals();
}
function extinguish(t, x, y) {
  var ext = false;
  S.blds.forEach(function (b) { if (b.type === 'extintor' && !b.ruin && Math.hypot(b.c - x, b.r - y) <= 2.5) ext = true; });
  if (!ext) {
    if (S.water < CFG.WATER_PER_TAP) { toast(ic('ui_water') + ' ¡Sin agua! Espera que el pozo recargue o construye tanques.', 'warn'); snd('bad'); return true; }
    S.water -= CFG.WATER_PER_TAP;
  }
  var p = ext ? 3 : (S.up.manguera ? 2.5 : 1.6);
  t.fire -= p; splash(x, y); snd('water');
  [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var n = tileAt(x + d[0], y + d[1]); if (n && n.fire) { n.fire -= p * .35; if (n.fire <= 0) putOut(n, x + d[0], y + d[1], true); } });
  if (t.fire <= 0) putOut(t, x, y, true);
  return true;
}
function splash(x, y) { for (var i = 0; i < 10; i++) PART.push({ x: wx(x + .5, y + .5), y: wy(x + .5, y + .5) - 20, vx: (Math.random() - .5) * 160, vy: -Math.random() * 180, g: 420, life: .6, k: 'drop', s: 4 + Math.random() * 3 }); }
function burst(x, y, col) { for (var i = 0; i < 10; i++) PART.push({ x: wx(x + .5, y + .5), y: wy(x + .5, y + .5) - 10, vx: (Math.random() - .5) * 190, vy: -60 - Math.random() * 130, g: 420, life: .7, k: 'dot', c: col, s: 4 + Math.random() * 3 }); }

function handAt(c, r, drag) {
  var t = tileAt(c, r); if (!t) return false;
  if (t.fire) return extinguish(t, c, r);
  if (t.b) {
    var b = bById(t.b);
    var h = hazardOn(b); if (h && h.seen) { resolveHazard(h); return true; }
    if (b.done > 0 && !drag) { collect(b); return true; }
    return false;
  }
  if (t.weed) {
    t.weed = 0; inc('weeds'); addXp(COSTS.weedXp, wx(c + .5, r + .5), wy(c + .5, r + .5) - 40); burst(c, r, '#b59a45'); snd('click');
    if (!S.seen.weed) { S.seen.weed = 1; tipModal('weed'); }
    return true;
  }
  if (t.crop && cropStage(t.crop) === 3) {
    if (invTotal() >= cap()) { toast(ic('ui_barn') + ' ¡Granero lleno! Vende o entrega pedidos.', 'warn'); return true; }
    var id = t.crop.id; t.crop = null; gain(id, 1); inc('harvest'); inc('harvest_' + id);
    addXp(CROPS[id].xp, wx(c + .5, r + .5), wy(c + .5, r + .5) - 60); fx(wx(c + .5, r + .5), wy(c + .5, r + .5) - 20, '+1', '#fff', 'item_' + id); burst(c, r, CROPS[id].color); snd('harvest');
    return true;
  }
  return false;
}
function collect(b) {
  var p = BUILDINGS[b.type].prod; if (!p || !b.done) return;
  var n = Math.min(b.done, cap() - invTotal()); if (n <= 0) return toast('¡Granero lleno!', 'warn');
  b.done -= n; gain(p.out, n); inc('make_' + p.out, n);
  var x = b._x || 0, y = (b._top || 0) - 10;
  fx(x, y, '+' + n, '#fff', 'item_' + p.out); addXp(itemXp(p.out) * n, x, y); snd('harvest'); checkGoals();
}
function cropStage(cr) { var p = cr.t / CROPS[cr.id].t; return p >= 1 ? 3 : p >= .4 ? 2 : 1; }
function toolAt(c, r, drag) {
  var t = tileAt(c, r); if (!t) return;
  if (!owned(c, r)) { if (!drag) openPanel('land', { px: Math.floor(c / CFG.PARCEL), py: Math.floor(r / CFG.PARCEL) }); return true; }
  if (U.tool === 'hand') return handAt(c, r, drag);
  if (t.fire) return extinguish(t, c, r);
  if (U.tool === 'plow') {
    if (t.b || t.g === 'water' || t.g === 'path' || t.g === 'soil' || t.crop) return;
    if (S.coins < COSTS.plow) return noMoney();
    addCoins(-COSTS.plow); t.g = 'soil'; t.weed = 0; burst(c, r, '#9a6234'); snd('click');
  } else if (U.tool === 'seed') {
    if (t.g !== 'soil' || t.crop || t.b) { if (!drag && t.crop && cropStage(t.crop) === 3) handAt(c, r); return; }
    var cr = CROPS[U.seed]; if (S.coins < cr.seed) return noMoney();
    addCoins(-cr.seed); t.crop = { id: U.seed, t: 0 }; inc('plant'); inc('plant_' + U.seed); burst(c, r, '#5cc04a'); snd('click'); checkGoals();
  } else if (U.tool === 'gravel') {
    if (t.b || t.g === 'water' || t.g === 'gravel' || t.g === 'path' || t.crop) return;
    if (S.coins < COSTS.gravel) return noMoney();
    addCoins(-COSTS.gravel); t.g = 'gravel'; t.weed = 0; inc('gravel'); burst(c, r, '#a9a39a'); snd('build'); checkGoals();
  }
}
var lastNoMoney = 0;
function noMoney() { if (performance.now() - lastNoMoney > 1500) { lastNoMoney = performance.now(); toast(ic('ui_coin') + ' No te alcanzan las monedas.', 'warn'); snd('bad'); } }

/* ---- construir ---- */
function canPlace(type, c, r, ignoreId) {
  var d = BUILDINGS[type];
  if (c < 0 || r < 0 || c + d.w > COLS || r + d.h > ROWS) return false;
  for (var y = 0; y < d.h; y++) for (var x = 0; x < d.w; x++) {
    var t = S.grid[r + y][c + x];
    if ((t.b && t.b !== ignoreId) || t.g === 'water' || t.g === 'path' || t.crop || t.fire || !owned(c + x, r + y)) return false;
  }
  return true;
}
function startPlace(type) { closePanel(); U.place = type; U.move = null; setTool('place'); toast('Toca una casilla libre para colocar: ' + BUILDINGS[type].n + '. (Esc para cancelar)', 'info', 3000); }
function startMove(b) { closePanel(); occupy(b, 0); U.move = b; U.place = b.type; setTool('place'); toast('Toca dónde quieres mover ' + bName(b) + '.', 'info', 2500); }
function cancelPlace() { if (U.move) occupy(U.move, U.move.id); U.move = null; U.place = null; setTool('hand'); }
function placeAt(c, r) {
  var d = BUILDINGS[U.place], c0 = c - Math.floor((d.w - 1) / 2), r0 = r - Math.floor((d.h - 1) / 2);
  if (!canPlace(U.place, c0, r0)) { snd('bad'); return; }
  if (U.move) { var b = U.move; b.c = c0; b.r = r0; occupy(b, b.id); U.move = null; }
  else {
    if (S.coins < d.cost) return noMoney();
    addCoins(-d.cost); addB(U.place, c0, r0); addXp(Math.round(d.cost / 20) + 2, wx(c0 + d.w / 2, r0 + d.h / 2), wy(c0 + d.w / 2, r0 + d.h / 2) - 80);
    if (U.place === 'tanque') S.water += 30;
  }
  for (var y = 0; y < d.h; y++) for (var x = 0; x < d.w; x++) burst(c0 + x, r0 + y, '#e3c98f');
  snd('build'); U.place = null; setTool('hand'); computeCov(); checkGoals(); updateHud();
}

/* ================= RENDER (isométrico) ================= */
var TW = 128, TH = 64, MG = 2, CLIFF = 46, UNDER = 620;
var cam = { x: 0, y: 0, z: 1, zMin: .5, zMax: 3, fit: 1 }, HC = 0, shake = 0, tNow = 0, camInit = false;
function wx(c, r) { return (c - r) * TW / 2; }
function wy(c, r) { return (c + r) * TH / 2; }
function layout() {
  DPR = OPT.lite ? 1 : Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = W * DPR; cv.height = H * DPR; cv.style.width = W + 'px'; cv.style.height = H + 'px';
  var top = $('hud').offsetHeight + 10, bot = $('tools').offsetHeight + 10;
  HC = top + (H - top - bot) / 2;
  var minX = wx(-MG, ROWS + MG), maxX = wx(COLS + MG, -MG), minY = wy(-MG, -MG), maxY = wy(COLS + MG, ROWS + MG) + CLIFF + UNDER * .35;
  var fit = Math.min((W - 20) / (maxX - minX), (H - top - bot) / (maxY - minY));
  cam.fit = fit; cam.zMin = fit * .95; cam.zMax = fit * 3.2;
  if (!camInit) { cam.z = Math.min(cam.zMax, fit * 1.9); cam.x = wx(15, 12); cam.y = wy(15, 12) - 30; camInit = true; }
  clampCam();
  T = TW * cam.z; // tamaño aproximado en pantalla (para escalas de UI)
}
function clampCam() {
  cam.z = Math.max(cam.zMin, Math.min(cam.zMax, cam.z));
  var cxm = wx(COLS / 2, ROWS / 2), cym = wy(COLS / 2, ROWS / 2) + (CLIFF + UNDER * .35) / 2;
  var hw = (COLS + ROWS + MG * 2) * TW / 4, hh = (COLS + ROWS + MG * 2) * TH / 4 + (CLIFF + UNDER * .35) / 2;
  var vx = Math.max(0, hw - W / 2 / cam.z), vy = Math.max(0, hh - (H / 2.4) / cam.z);
  cam.x = Math.max(cxm - vx, Math.min(cxm + vx, cam.x));
  cam.y = Math.max(cym - vy, Math.min(cym + vy, cam.y));
}
function toWorld(px, py) { return { x: (px - W / 2) / cam.z + cam.x, y: (py - HC) / cam.z + cam.y }; }
function worldToTile(x, y) { var u = x / (TW / 2), v = y / (TH / 2); return { c: Math.floor((u + v) / 2), r: Math.floor((v - u) / 2) }; }
function zoomAt(f, px, py) {
  var before = toWorld(px, py); cam.z *= f; clampZ();
  var after = toWorld(px, py); cam.x += before.x - after.x; cam.y += before.y - after.y; clampCam();
}
function clampZ() { cam.z = Math.max(cam.zMin, Math.min(cam.zMax, cam.z)); }
function drawImg(key, x, y, w, h, center) {
  var im = I(key); if (!im) return;
  var iw = im.width || im.naturalWidth, ih = im.height || im.naturalHeight, r = Math.min(w / iw, h / ih), dw = iw * r, dh = ih * r;
  cx.drawImage(im, x + (w - dw) / 2, center ? y + (h - dh) / 2 : y + h - dh, dw, dh);
}
// sprite anclado: centro x, base y, ancho w (alto según proporción)
function drawTruck() {
  var c = TR.c, x = wx(c, CFG.ROAD + .5), y = wy(c, CFG.ROAD + .5), edge = -MG + .5, a = c < edge ? Math.max(0, 1 - (edge - c) / 1.6) : 1;
  var moving = TR.st !== 'park' || Math.abs(TR.c - TRUCK_PARK) > .03, bob = moving ? Math.sin(tNow * 22) * 1.5 : 0;
  cx.save(); cx.globalAlpha = a;
  cx.fillStyle = 'rgba(0,0,0,.22)'; cx.beginPath(); cx.ellipse(x, y + TH * .22, TW * .75, TH * .3, 0, 0, 7); cx.fill();
  cx.translate(x, y + TH * .3 + bob); if (TR.dir < 0) cx.scale(-1, 1);
  sprite('truck', 0, 0, TW * 1.9);
  cx.restore();
  if (moving && !OPT.calm && Math.random() < .3) PART.push({ k: 'smoke', x: x - TR.dir * TW * .8, y: y + TH * .1, vx: -TR.dir * 20, vy: -15, s: 6, life: .8 });
  if (TR.st === 'park') {
    var ready = S.orders.some(function (o) { return !o.wait && has(o.items); });
    bubble(x, y - TH * 1.9 + Math.sin(tNow * 3) * 4, ready ? 'ui_coin' : 'ui_truck');
  }
}
function sprite(key, x, base, w, maxH) {
  var im = I(key); if (!im) return 0;
  var iw = im.width || im.naturalWidth, ih = im.height || im.naturalHeight, h = w * ih / iw;
  if (maxH && h > maxH) { w = w * maxH / h; h = maxH; }
  cx.drawImage(im, x - w / 2, base - h, w, h); return h;
}
function diamond(c, r, w, h) {
  cx.beginPath(); cx.moveTo(wx(c, r), wy(c, r)); cx.lineTo(wx(c + w, r), wy(c + w, r)); cx.lineTo(wx(c + w, r + h), wy(c + w, r + h)); cx.lineTo(wx(c, r + h), wy(c, r + h)); cx.closePath();
}
function tileTex(key, c, r) {
  var im = I(key); if (!im) return;
  cx.save(); cx.transform(TW / 2 / 128, TH / 2 / 128, -TW / 2 / 128, TH / 2 / 128, wx(c, r), wy(c, r));
  cx.drawImage(im, -.8, -.8, 129.6, 129.6); cx.restore();
}
var DECO = null;
function decoAt(c, r) {
  if (!DECO) {
    DECO = {}; var keys = ['deco_tree', 'deco_tree2', 'deco_tree3', 'deco_pine', 'deco_pine', 'deco_bush', 'deco_rock', 'deco_stump', 'deco_bush'];
    for (var y = -MG; y < ROWS + MG; y++) for (var x = -MG; x < COLS + MG; x++) {
      if (y === CFG.ROAD) continue; // camino
      var h = hashStr(x + ':' + y) % 100, front = y >= ROWS || x >= COLS;
      if (x >= 0 && x < COLS && y >= 0 && y < ROWS) { if (S.grid[y][x].g === 'grass' && !S.grid[y][x].b && h < 24) DECO[x + ',' + y] = keys[(h * 7) % keys.length]; continue; }
      if (!front && h < 58) DECO[x + ',' + y] = keys[h % 5];
      else if (front && h < 30) DECO[x + ',' + y] = ['deco_bush', 'deco_rock', 'deco_stump', 'deco_bush'][h % 4];
    }
  }
  var k = DECO[c + ',' + r];
  if (k && c >= 0 && c < COLS && r >= 0 && r < ROWS && owned(c, r)) return null;
  return k;
}
function decoAtRaw(c, r) { decoAt(c, r); return DECO[c + ',' + r]; }
var lockTex = null, lockSrc = null;
function lockedGrass() {
  var im = I('tile_grass'); if (lockTex && lockSrc === im) return lockTex;
  lockSrc = im; lockTex = document.createElement('canvas'); lockTex.width = lockTex.height = 128;
  var g = lockTex.getContext('2d'); g.filter = 'saturate(.55) brightness(.78) hue-rotate(-18deg)'; g.drawImage(im, 0, 0, 128, 128); return lockTex;
}
function tileTexImg(im, c, r) {
  cx.save(); cx.transform(TW / 2 / 128, TH / 2 / 128, -TW / 2 / 128, TH / 2 / 128, wx(c, r), wy(c, r));
  cx.drawImage(im, -.8, -.8, 129.6, 129.6); cx.restore();
}
function drawSign(px, py) {
  var P = CFG.PARCEL, c = px * P + P / 2, r = py * P + P / 2, x = wx(c, r), y = wy(c, r), price = landPrice(), lvl = landLvl(), ok = S.lvl >= lvl;
  cx.fillStyle = 'rgba(0,0,0,.2)'; cx.beginPath(); cx.ellipse(x, y + 6, 40, 12, 0, 0, 7); cx.fill();
  cx.fillStyle = '#7a4a2a'; cx.fillRect(x - 6, y - 70, 12, 76);
  cx.fillStyle = '#c98a4a'; cx.strokeStyle = '#3a2218'; cx.lineWidth = 6; rr(cx, x - 92, y - 150, 184, 92, 16); cx.fill(); cx.stroke();
  cx.font = '400 30px "Lilita One","Arial Black",sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  cx.fillStyle = '#fff6d8'; cx.fillText(window.__t(ok ? 'EN VENTA' : 'Nivel ' + lvl), x, y - 126);
  drawImg(ok ? 'ui_coin' : 'ui_xp', x - 74, y - 108, 36, 36, true);
  cx.fillStyle = ok && S.coins >= price ? '#fff6d8' : '#ffd0c0'; cx.fillText(price.toLocaleString('es'), x + 12, y - 88);
}
/* ===== Isla flotante: cielo, roca inferior y nubes ===== */
var SKY = null, UND = null;
function srand(seed) { var x = seed; return function () { x = (x * 16807) % 2147483647; return (x - 1) / 2147483646; }; }
function puff(x, y, s, a) {
  if (HAS('nube')) { var n = IM('nube'), w = s * 2.8, h = w * n.height / n.width; cx.globalAlpha = a; cx.drawImage(n, x - w / 2, y - h * .6, w, h); cx.globalAlpha = 1; return; }
  // nube esponjosa: base sombreada + bolas blancas
  cx.globalAlpha = a;
  cx.fillStyle = '#e4edf8';
  cx.beginPath(); cx.ellipse(x, y + s * .18, s * 1.25, s * .38, 0, 0, 7); cx.fill();
  cx.fillStyle = '#ffffff';
  var B = [[-.8, .05, .45], [-.35, -.2, .6], [.2, -.32, .7], [.75, -.05, .5], [1.05, .12, .35], [-1.1, .15, .3], [0, .05, .62]];
  cx.beginPath(); for (var i = 0; i < B.length; i++) { cx.moveTo(x + B[i][0] * s + B[i][2] * s, y + B[i][1] * s); cx.arc(x + B[i][0] * s, y + B[i][1] * s, B[i][2] * s, 0, 7); } cx.fill();
  cx.fillStyle = 'rgba(255,255,255,.9)';
  cx.beginPath(); cx.ellipse(x - s * .1, y + s * .12, s * 1.15, s * .3, 0, 0, 7); cx.fill();
  cx.globalAlpha = 1;
}
var BG = null;
function HAS(k) { return IMG[k] && IMG[k].loaded; }
function IM(k) { return IMG[k].img; }
function buildBG() {
  // fondo pintado una vez: cielo, montañas, valle con río y banco de nubes
  var w = Math.ceil(W * 1.25), h = Math.ceil(H), c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'), r = srand(99);
  if (HAS('bg_cielo')) { var im = IM('bg_cielo'), sc = Math.max(w / im.width, h / im.height); g.drawImage(im, (w - im.width * sc) / 2, (h - im.height * sc) / 2, im.width * sc, im.height * sc); BG = { c: c, w: W, h: H }; return; }
  var sk = g.createLinearGradient(0, 0, 0, h); sk.addColorStop(0, '#3fa4ec'); sk.addColorStop(.45, '#8ccdf6'); sk.addColorStop(1, '#d9f1ff'); g.fillStyle = sk; g.fillRect(0, 0, w, h);
  var sun = g.createRadialGradient(w * .84, h * .09, 6, w * .84, h * .09, h * .5); sun.addColorStop(0, 'rgba(255,252,220,1)'); sun.addColorStop(.08, 'rgba(255,250,210,.9)'); sun.addColorStop(1, 'rgba(255,250,210,0)'); g.fillStyle = sun; g.fillRect(0, 0, w, h);
  function ridge(base, amp, col, rough, snow) {
    var pts = [], x = 0; while (x <= w + 60) { pts.push([x, base - amp * (.35 + r() * .65)]); x += rough * (.6 + r() * .8); }
    g.fillStyle = col; g.beginPath(); g.moveTo(0, h); pts.forEach(function (p, i) { if (i === 0) g.lineTo(p[0], p[1]); else { var q = pts[i - 1]; g.quadraticCurveTo(q[0] + (p[0] - q[0]) / 2, Math.min(q[1], p[1]) - amp * .12, p[0], p[1]); } }); g.lineTo(w, h); g.closePath(); g.fill();
    if (snow) { g.fillStyle = 'rgba(255,255,255,.55)'; pts.forEach(function (p) { if (p[1] < base - amp * .8) { g.beginPath(); g.moveTo(p[0] - 18, p[1] + 14); g.lineTo(p[0], p[1] - 4); g.lineTo(p[0] + 18, p[1] + 14); g.closePath(); g.fill(); } }); }
    var hz = g.createLinearGradient(0, base - amp, 0, base + 60); hz.addColorStop(0, 'rgba(220,240,255,0)'); hz.addColorStop(1, 'rgba(220,240,255,.45)'); g.fillStyle = hz; g.fillRect(0, base - amp, w, amp + 200);
  }
  ridge(h * .36, h * .2, '#93b9e0', 120, true);
  ridge(h * .45, h * .16, '#7aa7cf', 90, false);
  ridge(h * .55, h * .13, '#6f9fae', 70, false);
  ridge(h * .64, h * .1, '#5e9a78', 55, false);
  // río serpenteando por el valle
  g.strokeStyle = '#a9dcf5'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(-10, h * .6);
  g.bezierCurveTo(w * .08, h * .58, w * .12, h * .66, w * .2, h * .64); g.bezierCurveTo(w * .28, h * .62, w * .3, h * .7, w * .38, h * .72); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2; g.stroke();
  // pinos lejanos
  for (var i = 0; i < 140; i++) { var x = r() * w, y = h * (.6 + r() * .14), s = 5 + r() * 7; g.fillStyle = r() < .5 ? '#3f7d5a' : '#4b8a62'; g.beginPath(); g.moveTo(x, y - s * 2.2); g.lineTo(x + s * .8, y); g.lineTo(x - s * .8, y); g.closePath(); g.fill(); }
  ridge(h * .74, h * .06, '#4f8f62', 40, false);
  var fog = g.createLinearGradient(0, h * .6, 0, h); fog.addColorStop(0, 'rgba(240,250,255,0)'); fog.addColorStop(1, 'rgba(240,250,255,.85)'); g.fillStyle = fog; g.fillRect(0, h * .6, w, h * .4);
  BG = { c: c, w: W, h: H };
}
function drawSky() {
  if (!BG || BG.w !== W || BG.h !== H || (HAS('bg_cielo') && !BG.img)) { buildBG(); BG.img = HAS('bg_cielo'); }
  var off = Math.max(0, Math.min(BG.c.width - W, (BG.c.width - W) / 2 - (cam.x || 0) * .03));
  cx.drawImage(BG.c, off, 0, W, H, 0, 0, W, H);
  if (!SKY) { var r = srand(77); SKY = []; for (var i = 0; i < (OPT.lite ? 5 : 10); i++) SKY.push({ x: r() * 2400, y: r(), s: 26 + r() * 46, v: 3 + r() * 6, p: .03 + r() * .08 }); }
  var span = W + 400;
  for (i = 0; i < SKY.length; i++) {
    var c = SKY[i], px = ((c.x + tNow * c.v - cam.x * c.p * cam.z) % span + span) % span - 200, py = H * (.04 + c.y * .3);
    puff(px, py, c.s, .9);
  }
  for (i = 0; i < 12; i++) puff(((i * 230 + tNow * 6) % (W + 300)) - 150, H * .99 - (i % 3) * 24, 100 + (i % 4) * 26, 1);
}
function drawCorners() {
  // arbustos con flores en las esquinas (solo pantallas grandes)
  if (OPT.lite || W < 900 || H < 560) return;
  cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  var k = Math.min(1.2, H / 800);
  function bush(x, y, s, flip) {
    var r = srand(Math.round(x * 7 + y)), i;
    cx.fillStyle = '#9aa0a6'; cx.beginPath(); cx.ellipse(x + flip * 60 * s, y + 10 * s, 70 * s, 42 * s, 0, 0, 7); cx.fill();
    cx.fillStyle = '#c4c9cc'; cx.beginPath(); cx.ellipse(x + flip * 50 * s, y - 2 * s, 52 * s, 26 * s, 0, 0, 7); cx.fill();
    for (i = 0; i < 26; i++) { var a = r() * Math.PI, d = r() * 110 * s, bx = x - flip * Math.cos(a) * d * .9, by = y - Math.sin(a) * d * .8 + 20 * s, rr = (16 + r() * 18) * s; cx.fillStyle = ['#2f7d32', '#3f9a3a', '#5cb847', '#78c95a'][i % 4]; cx.beginPath(); cx.ellipse(bx, by, rr * 1.4, rr * .7, (r() - .5) * 1.4, 0, 7); cx.fill(); }
    for (i = 0; i < 9; i++) { var fx2 = x - flip * r() * 110 * s, fy = y - r() * 80 * s + 10 * s, fr = (6 + r() * 5) * s; cx.fillStyle = i % 3 ? '#ff9fc8' : '#ffffff'; for (var q = 0; q < 5; q++) { cx.beginPath(); cx.arc(fx2 + Math.cos(q * 1.257) * fr * .7, fy + Math.sin(q * 1.257) * fr * .7, fr * .55, 0, 7); cx.fill(); } cx.fillStyle = '#ffd23d'; cx.beginPath(); cx.arc(fx2, fy, fr * .35, 0, 7); cx.fill(); }
  }
  if (HAS('esquina_izq')) { var L = IM('esquina_izq'), lw = 300 * k; cx.drawImage(L, 0, H - lw * L.height / L.width, lw, lw * L.height / L.width); } else bush(40 * k, H - 30 * k, k, -1);
  if (HAS('esquina_der')) { var Rr = IM('esquina_der'), rw = 300 * k; cx.drawImage(Rr, W - rw, H - rw * Rr.height / Rr.width, rw, rw * Rr.height / Rr.width); } else bush(W - 40 * k, H - 30 * k, k, 1);
}
function skewTile(img, A, B, C, top, depth, tw, shade) {
  // pega una textura sobre las dos caras del acantilado siguiendo la inclinación del borde
  var th = depth > 0 ? tw * img.height / img.width : tw * img.height / img.width;
  [[A, B, 1], [B, C, .72]].forEach(function (f) {
    var p = f[0], q = f[1], k = (q[1] - p[1]) / (q[0] - p[0]);
    cx.save();
    cx.beginPath(); cx.rect(p[0], p[1] - 4000, q[0] - p[0], 9000); cx.clip();
    cx.transform(1, k, 0, 1, 0, p[1] - k * p[0]);
    var rows = depth > 0 ? Math.ceil(depth / th) : 1;
    for (var x = p[0] - ((p[0] - A[0]) % tw); x < q[0]; x += tw) for (var j = 0; j < rows; j++) cx.drawImage(img, x, top + j * th, tw, th);
    cx.restore();
    if (shade && f[2] < 1) { cx.save(); cx.beginPath(); cx.rect(p[0], p[1] - 4000, q[0] - p[0], 9000); cx.clip(); cx.fillStyle = 'rgba(30,15,10,.28)'; cx.fillRect(p[0], p[1] - 100, q[0] - p[0], 4000); cx.restore(); }
  });
}
var RIM = null;
function drawRim() {
  // matas de musgo irregulares sobre el borde de la isla para que no se vea recto
  if (!RIM) {
    var r = srand(777), T0 = [wx(-MG, -MG), wy(-MG, -MG)], A = [wx(-MG, ROWS + MG), wy(-MG, ROWS + MG)], B = [wx(COLS + MG, ROWS + MG), wy(COLS + MG, ROWS + MG)], C = [wx(COLS + MG, -MG), wy(COLS + MG, -MG)];
    var O = [wx(COLS / 2, ROWS / 2), wy(COLS / 2, ROWS / 2)], list = [];
    [[T0, A, .6], [T0, C, .6], [A, B, 1], [B, C, 1]].forEach(function (e) {
      var p = e[0], q = e[1], len = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.round(len / 20);
      for (var i = 0; i <= n; i++) {
        var t = i / n, x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t, dx = O[0] - x, dy = O[1] - y, dl = Math.hypot(dx, dy);
        var big = r() < .18, inw = (big ? 30 + r() * 50 : r() * 34) * e[2] - 4;
        list.push({ x: x + dx / dl * inw, y: y + dy / dl * inw * .5, rr: (big ? 22 + r() * 16 : 11 + r() * 13) * e[2], c: r(), f: r() < .12 ? (r() < .6 ? '#ffffff' : '#ffe066') : null, back: e[2] < 1 });
      }
    });
    list.sort(function (a, b) { return a.y - b.y; });
    RIM = list;
  }
  var cols = ['#3f8a2a', '#4a9a2e', '#5aae35', '#6cc046'];
  RIM.forEach(function (m) {
    cx.fillStyle = 'rgba(30,60,15,.35)'; cx.beginPath(); cx.ellipse(m.x + 2, m.y + m.rr * .25, m.rr * 1.25, m.rr * .5, 0, 0, 7); cx.fill();
    cx.fillStyle = cols[Math.floor(m.c * 4)]; cx.beginPath(); cx.ellipse(m.x, m.y, m.rr * 1.2, m.rr * .62, 0, 0, 7); cx.fill();
    cx.fillStyle = cols[Math.min(3, Math.floor(m.c * 4) + 1)]; cx.beginPath(); cx.ellipse(m.x - m.rr * .25, m.y - m.rr * .18, m.rr * .7, m.rr * .33, 0, 0, 7); cx.fill();
    cx.fillStyle = '#8fd85e'; cx.beginPath(); cx.ellipse(m.x - m.rr * .35, m.y - m.rr * .26, m.rr * .3, m.rr * .14, 0, 0, 7); cx.fill();
    if (m.f) { cx.fillStyle = m.f; for (var q = 0; q < 5; q++) { cx.beginPath(); cx.arc(m.x + Math.cos(q * 1.257) * 4, m.y - 3 + Math.sin(q * 1.257) * 4, 3.2, 0, 7); cx.fill(); } cx.fillStyle = '#f2b51d'; cx.beginPath(); cx.arc(m.x, m.y - 3, 2.2, 0, 7); cx.fill(); }
  });
}
function edgeY(x, A, B, C) { return x <= B[0] ? A[1] + (B[1] - A[1]) * (x - A[0]) / (B[0] - A[0]) : B[1] + (C[1] - B[1]) * (x - B[0]) / (C[0] - B[0]); }
function drawUnderside() {
  var A = [wx(-MG, ROWS + MG), wy(-MG, ROWS + MG)], B = [wx(COLS + MG, ROWS + MG), wy(COLS + MG, ROWS + MG)], C = [wx(COLS + MG, -MG), wy(COLS + MG, -MG)];
  var WD = C[0] - A[0], j;
  if (!UND) {
    var r = srand(4242), N = 70, pts = [], cells = [], vines = [], flw = [], rocks = [], bould = [];
    for (var i = 0; i <= N; i++) {
      var t = i / N, x = A[0] + WD * t, base = Math.pow(Math.sin(Math.PI * t), .4);
      pts.push([x, edgeY(x, A, B, C) + CLIFF + UNDER * base * (.8 + r() * .28)]);
    }
    // bloques de roca: columnas a lo largo del borde, filas hacia abajo
    var cw = 96, rh = 120, cols = Math.ceil(WD / cw);
    for (i = 0; i < cols; i++) {
      var x0 = A[0] + i * cw, x1 = Math.min(C[0], x0 + cw), xm = (x0 + x1) / 2;
      var jit = [0, 0, 0, 0, 0, 0, 0, 0].map(function () { return (r() - .5) * 40; });
      for (var row = 0; row < 7; row++) {
        var right = xm > B[0], tone = r();
        var y00 = edgeY(x0, A, B, C) + row * rh + (row ? jit[row] : 0), y10 = edgeY(x1, A, B, C) + row * rh + (row ? jit[row] * .6 : 0);
        var y01 = edgeY(x0, A, B, C) + (row + 1) * rh + jit[row + 1], y11 = edgeY(x1, A, B, C) + (row + 1) * rh + jit[row + 1] * .6;
        cells.push({ p: [[x0 + (r() - .5) * 10, y00], [x1, y10], [x1 + (r() - .5) * 12, y11], [x0, y01]], right: right, tone: tone, row: row });
      }
    }
    for (i = 0; i < 70; i++) { var tx = A[0] + 30 + (WD - 60) * r(); vines.push([tx, 40 + r() * 170, (r() - .5) * 24, r()]); }
    for (i = 0; i < 110; i++) { var fxx = A[0] + 20 + (WD - 40) * r(); flw.push([fxx, r() * 22 - 4, r() < .7 ? '#ffffff' : '#ffe066']); }
    for (i = 0; i < 9; i++) { var bx = A[0] + 120 + (WD - 240) * r(); bould.push([bx, 26 + r() * 24]); }
    rocks.push([A[0] - 260, A[1] + 140, 70], [C[0] + 240, C[1] + 80, 90], [A[0] + 380, A[1] + 520, 46], [C[0] - 300, C[1] + 560, 56], [B[0] - 900, B[1] + 380, 38]);
    var fcl = [];
    for (i = 0; i < 14; i++) { var x3 = A[0] - 300 + (WD + 600) * r(); fcl.push([x3, r(), 110 + r() * 130, 5 + r() * 9]); }
    UND = { pts: pts, cells: cells, vines: vines, flw: flw, bould: bould, rocks: rocks, fcl: fcl };
  }
  // nubes detrás de la isla
  for (j = 0; j < 5; j++) { var xb = A[0] + WD * (j + .5) / 5; puff(xb + Math.sin(tNow * .1 + j) * 40, edgeY(xb, A, B, C) + UNDER * .55, 220 + j % 2 * 60, .85); }
  var P = UND.pts;
  function shape() { cx.beginPath(); cx.moveTo(A[0], A[1]); cx.lineTo(B[0], B[1]); cx.lineTo(C[0], C[1]); for (var q = P.length - 1; q >= 0; q--) cx.lineTo(P[q][0], P[q][1]); cx.closePath(); }
  shape(); cx.fillStyle = '#6b4a33'; cx.fill();
  cx.save(); shape(); cx.clip();
  // bloques de roca café con luz arriba-izquierda
  cx.lineJoin = 'round';
  if (HAS('acantilado_roca')) skewTile(IM('acantilado_roca'), A, B, C, 0, UNDER + 200, 820, true);
  else UND.cells.forEach(function (c) {
    var p = c.p, dark = c.right ? .78 : 1, l = (.85 + c.tone * .3) * dark * (1 - c.row * .07);
    var rC = Math.round(176 * l), gC = Math.round(122 * l), bC = Math.round(80 * l);
    cx.fillStyle = 'rgb(' + rC + ',' + gC + ',' + bC + ')';
    cx.beginPath(); cx.moveTo(p[0][0], p[0][1]); cx.lineTo(p[1][0], p[1][1]); cx.lineTo(p[2][0], p[2][1]); cx.lineTo(p[3][0], p[3][1]); cx.closePath(); cx.fill();
    cx.strokeStyle = 'rgba(60,32,18,.75)'; cx.lineWidth = 5; cx.stroke();
    cx.strokeStyle = 'rgba(255,220,170,.28)'; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(p[3][0] + 5, p[3][1] - 6); cx.lineTo(p[0][0] + 5, p[0][1] + 6); cx.lineTo(p[1][0] - 6, p[1][1] + 6); cx.stroke();
    // grieta interna
    if (c.tone > .55) { cx.strokeStyle = 'rgba(60,32,18,.4)'; cx.lineWidth = 3; var mx = (p[0][0] + p[1][0]) / 2, my = (p[0][1] + p[3][1]) / 2; cx.beginPath(); cx.moveTo(mx - 14, my - 18); cx.lineTo(mx + 4, my); cx.lineTo(mx - 6, my + 20); cx.stroke(); }
  });
  // sombra bajo el borde de musgo
  var sg = cx.createLinearGradient(0, B[1], 0, B[1] + 60); cx.fillStyle = 'rgba(30,20,10,.25)';
  cx.beginPath(); cx.moveTo(A[0], A[1]); cx.lineTo(B[0], B[1]); cx.lineTo(C[0], C[1]); cx.lineTo(C[0], C[1] + 40); cx.lineTo(B[0], B[1] + 40); cx.lineTo(A[0], A[1] + 40); cx.closePath(); cx.fill();
  // la parte baja se pierde en la bruma
  var mist = cx.createLinearGradient(0, B[1] + UNDER * .35, 0, B[1] + UNDER + 80); mist.addColorStop(0, 'rgba(200,225,245,0)'); mist.addColorStop(1, 'rgba(200,225,245,.75)');
  cx.fillStyle = mist; cx.fillRect(A[0] - 50, A[1] - 400, WD + 100, UNDER + 1200);
  cx.restore();
  // enredaderas
  cx.lineCap = 'round';
  UND.vines.forEach(function (v) {
    var y0 = edgeY(v[0], A, B, C) + 18, sw = OPT.calm ? 0 : Math.sin(tNow * .8 + v[3] * 9) * 3, ex = v[0] + v[2] + sw, ey = y0 + v[1];
    cx.strokeStyle = '#3d8a2c'; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(v[0], y0); cx.quadraticCurveTo(v[0] + v[2] * .5, y0 + v[1] * .5, ex, ey); cx.stroke();
    cx.fillStyle = '#5cb847'; for (var q = 1; q <= 4; q++) { var tt = q / 4.5; cx.beginPath(); cx.ellipse(v[0] + (ex - v[0]) * tt + (q % 2 ? 6 : -6), y0 + v[1] * tt, 7, 4, q % 2 ? .6 : -.6, 0, 7); cx.fill(); }
  });
  // borde de musgo que cuelga sobre la roca
  function lip(p, q) {
    cx.fillStyle = '#4a9a2e'; cx.beginPath(); cx.moveTo(p[0], p[1]); cx.lineTo(q[0], q[1]); cx.lineTo(q[0], q[1] + 22); cx.lineTo(p[0], p[1] + 22); cx.closePath(); cx.fill();
    for (var u = 0; u <= 60; u++) { var x = p[0] + (q[0] - p[0]) * u / 60, y = p[1] + (q[1] - p[1]) * u / 60 + 20, rr = 12 + ((u * 37) % 11); cx.fillStyle = u % 2 ? '#4a9a2e' : '#5aae35'; cx.beginPath(); cx.ellipse(x, y, rr * 1.4, rr * (.8 + ((u * 13) % 7) / 10), 0, 0, 7); cx.fill(); }
    cx.fillStyle = '#7ccf4c'; cx.beginPath(); cx.moveTo(p[0], p[1]); cx.lineTo(q[0], q[1]); cx.lineTo(q[0], q[1] + 9); cx.lineTo(p[0], p[1] + 9); cx.closePath(); cx.fill();
  }
  if (HAS('acantilado_musgo')) skewTile(IM('acantilado_musgo'), A, B, C, -10, 0, 900, false); else { lip(A, B); lip(B, C); }
  // piedras y flores sobre el borde
  UND.bould.forEach(function (b) { var y = edgeY(b[0], A, B, C) + 8; cx.fillStyle = '#9ea4a8'; cx.beginPath(); cx.ellipse(b[0], y, b[1] * 1.3, b[1] * .8, 0, 0, 7); cx.fill(); cx.fillStyle = '#c9ced1'; cx.beginPath(); cx.ellipse(b[0] - b[1] * .2, y - b[1] * .25, b[1] * .8, b[1] * .45, 0, 0, 7); cx.fill(); });
  if (!HAS('acantilado_musgo')) UND.flw.forEach(function (f) { var y = edgeY(f[0], A, B, C) + 14 + f[1]; cx.fillStyle = f[2]; for (var q = 0; q < 5; q++) { cx.beginPath(); cx.arc(f[0] + Math.cos(q * 1.257) * 4, y + Math.sin(q * 1.257) * 4, 3.4, 0, 7); cx.fill(); } cx.fillStyle = '#f2b51d'; cx.beginPath(); cx.arc(f[0], y, 2.4, 0, 7); cx.fill(); });
  // cascadas grandes
  [[.22, 1], [.47, 1.05], [.8, .9]].forEach(function (f, i) {
    var x = A[0] + WD * f[0], y0 = edgeY(x, A, B, C) + 4, len = UNDER * f[1] * Math.pow(Math.sin(Math.PI * f[0]), .4) + 140, w2 = 30;
    var wg = cx.createLinearGradient(x - w2, 0, x + w2, 0); wg.addColorStop(0, '#3fb4e6'); wg.addColorStop(.35, '#8fe0ff'); wg.addColorStop(.6, '#5fc8f0'); wg.addColorStop(1, '#2f9ad2');
    if (HAS('cascada')) { var cimg = IM('cascada'), cwid = w2 * 2.6, ch = cwid * cimg.height / cimg.width, off = (tNow * (OPT.calm ? 30 : 160)) % ch; cx.save(); cx.beginPath(); cx.rect(x - cwid / 2, y0 - 6, cwid, len); cx.clip(); for (var yy = y0 - 6 - ch + off; yy < y0 + len; yy += ch) cx.drawImage(cimg, x - cwid / 2, yy, cwid, ch); cx.restore(); puff(x, y0 + len - 6, 70, .95); return; }
    cx.fillStyle = wg; cx.beginPath(); cx.moveTo(x - w2, y0 - 6); cx.quadraticCurveTo(x - w2 - 4, y0 + 30, x - w2 - 10, y0 + len); cx.lineTo(x + w2 + 10, y0 + len); cx.quadraticCurveTo(x + w2 + 4, y0 + 30, x + w2, y0 - 6); cx.closePath(); cx.fill();
    cx.strokeStyle = 'rgba(255,255,255,.75)'; cx.lineWidth = 4;
    for (var q = 0; q < 7; q++) { var oy = ((tNow * (OPT.calm ? 30 : 160) + q * len / 7 + i * 37) % len), ox = x - w2 + 8 + q * (w2 * 2 - 16) / 6; cx.beginPath(); cx.moveTo(ox, y0 + oy); cx.lineTo(ox + 1, y0 + Math.min(len, oy + 40)); cx.stroke(); }
    cx.fillStyle = 'rgba(255,255,255,.9)'; cx.beginPath(); cx.ellipse(x, y0, w2 + 6, 8, 0, 0, 7); cx.fill();
    puff(x, y0 + len - 6, 70, .95);
  });
  // islotes flotantes que suben y bajan
  UND.rocks.forEach(function (k2, i) {
    var x = k2[0], y = k2[1] + (OPT.calm ? 0 : Math.sin(tNow * .6 + i * 1.7) * 14), s = k2[2];
    var ik = i % 2 ? 'islita_2' : 'islita_1'; if (HAS(ik)) { var im = IM(ik), iw = s * 2.6, ih = iw * im.height / im.width; cx.drawImage(im, x - iw / 2, y - ih * .42, iw, ih); return; }
    cx.fillStyle = '#9a6a42'; cx.beginPath(); cx.moveTo(x - s, y); cx.lineTo(x + s, y); cx.lineTo(x + s * .5, y + s * .6); cx.lineTo(x + s * .1, y + s * 1.4); cx.lineTo(x - s * .4, y + s * .7); cx.closePath(); cx.fill();
    cx.fillStyle = 'rgba(40,20,10,.25)'; cx.beginPath(); cx.moveTo(x + s * .05, y); cx.lineTo(x + s, y); cx.lineTo(x + s * .5, y + s * .6); cx.lineTo(x + s * .1, y + s * 1.4); cx.closePath(); cx.fill();
    cx.fillStyle = '#5aae35'; cx.beginPath(); cx.ellipse(x, y, s * 1.04, s * .36, 0, 0, 7); cx.fill();
    cx.fillStyle = '#8fd85e'; cx.beginPath(); cx.ellipse(x - s * .15, y - s * .06, s * .7, s * .2, 0, 0, 7); cx.fill();
    if (s > 60 && IMG.deco_pine && IMG.deco_pine.loaded) { var tr = IMG.deco_pine.img; cx.drawImage(tr, x - 30, y - 80 * tr.height / tr.width + 6, 60, 80 * tr.height / tr.width * .75); }
  });
  // nubes delanteras bajo la isla
  UND.fcl.forEach(function (c) {
    var x = c[0] + Math.sin(tNow * .05 * c[3] + c[1] * 6) * 60, top = edgeY(Math.max(A[0], Math.min(C[0], x)), A, B, C) + CLIFF + 120;
    puff(x, top + c[2] * .9 + c[1] * UNDER * .8, c[2], 1);
  });
}
function render() {
  cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  // fondo: cielo con nubes lejanas
  drawSky();
  if (!S) return;
  var sh = shake > 0 ? (Math.random() - .5) * shake * 12 : 0;
  cx.setTransform(DPR * cam.z, 0, 0, DPR * cam.z, DPR * (W / 2 - cam.x * cam.z + sh), DPR * (HC - cam.y * cam.z + sh * .6));
  var s = season(), dry = s.id === 'seca' || s.id === 'critica';
  drawUnderside();
  // suelo
  for (var r = -MG; r < ROWS + MG; r++) for (var c = -MG; c < COLS + MG; c++) {
    var inMap = c >= 0 && c < COLS && r >= 0 && r < ROWS, t = inMap ? S.grid[r][c] : null, k;
    if (!inMap) { if (r === CFG.ROAD) tileTex('tile_path', c, r); else tileTexImg(lockedGrass(), c, r); continue; }
    if (!owned(c, r) && t.g === 'grass') { tileTexImg(lockedGrass(), c, r); continue; }
    k = t.g === 'grass' ? (dry ? 'tile_grass_dry' : 'tile_grass') : 'tile_' + t.g;
    tileTex(k, c, r);
    if (!owned(c, r)) { diamond(c, r, 1, 1); cx.fillStyle = 'rgba(30,40,20,.22)'; cx.fill(); }
    if (t && t.g === 'soil') { diamond(c, r, 1, 1); cx.strokeStyle = 'rgba(70,35,10,.28)'; cx.lineWidth = 2; cx.stroke(); }
    if (t && t.wet > 0) { diamond(c, r, 1, 1); cx.fillStyle = 'rgba(60,140,255,' + Math.min(.25, t.wet / 30) + ')'; cx.fill(); }
  }
  drawRim();
  // borde de tus terrenos
  var P = CFG.PARCEL; cx.strokeStyle = 'rgba(255,255,255,.75)'; cx.setLineDash([16, 12]); cx.lineWidth = 5; cx.beginPath();
  for (var py = 0; py < ROWS / P; py++) for (var px = 0; px < COLS / P; px++) {
    if (!S.land[px + ',' + py]) continue; var c0 = px * P, r0 = py * P;
    if (!S.land[px + ',' + (py - 1)]) { cx.moveTo(wx(c0, r0), wy(c0, r0)); cx.lineTo(wx(c0 + P, r0), wy(c0 + P, r0)); }
    if (!S.land[px + ',' + (py + 1)]) { cx.moveTo(wx(c0, r0 + P), wy(c0, r0 + P)); cx.lineTo(wx(c0 + P, r0 + P), wy(c0 + P, r0 + P)); }
    if (!S.land[(px - 1) + ',' + py]) { cx.moveTo(wx(c0, r0), wy(c0, r0)); cx.lineTo(wx(c0, r0 + P), wy(c0, r0 + P)); }
    if (!S.land[(px + 1) + ',' + py]) { cx.moveTo(wx(c0 + P, r0), wy(c0 + P, r0)); cx.lineTo(wx(c0 + P, r0 + P), wy(c0 + P, r0 + P)); }
  }
  cx.stroke(); cx.setLineDash([]);
  if (U.hover && tileAt(U.hover.c, U.hover.r) && !owned(U.hover.c, U.hover.r)) { var hp = Math.floor(U.hover.c / P), hq = Math.floor(U.hover.r / P); diamond(hp * P, hq * P, P, P); cx.fillStyle = parcelBuyable(hp, hq) ? 'rgba(255,210,61,.18)' : 'rgba(0,0,0,.12)'; cx.fill(); }
  // rangos al colocar
  if (U.tool === 'place' && (U.place === 'sensor' || U.place === 'extintor' || U.place === 'aspersor') && U.hover) {
    var R = U.place === 'sensor' ? sensorR() : 2; cx.fillStyle = 'rgba(46,196,182,.25)';
    forTiles(U.hover.c, U.hover.r, R, function (t, x, y) { diamond(x, y, 1, 1); cx.fill(); });
  }
  // hover
  if (U.hover && !U.hoverB && U.tool !== 'place' && tileAt(U.hover.c, U.hover.r) && owned(U.hover.c, U.hover.r)) { diamond(U.hover.c, U.hover.r, 1, 1); cx.strokeStyle = 'rgba(255,255,255,.9)'; cx.lineWidth = 4; cx.stroke(); cx.fillStyle = 'rgba(255,255,255,.12)'; cx.fill(); }
  // objetos ordenados por profundidad
  var L = [];
  for (r = -MG; r < ROWS + MG; r++) for (c = -MG; c < COLS + MG; c++) {
    var dk = decoAt(c, r); if (dk) L.push({ d: c + r + .5, f: drawDeco, a: [dk, c, r] });
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) continue;
    t = S.grid[r][c];
    if (t.crop) L.push({ d: c + r + .5, f: drawCrop, a: [t, c, r] });
    if (t.weed) L.push({ d: c + r + .5, f: drawWeed, a: [t, c, r] });
    if (t.fire) L.push({ d: (t.b ? bDepth(bById(t.b)) + .05 : c + r + .7), f: drawFire, a: [t, c, r] });
  }
  S.blds.forEach(function (b) { L.push({ d: bDepth(b), f: drawBuilding, a: [b] }); });
  for (py = 0; py < ROWS / P; py++) for (px = 0; px < COLS / P; px++) if (parcelBuyable(px, py)) L.push({ d: px * P + py * P + P + .9, f: drawSign, a: [px, py] });
  if (TR.st !== 'away') L.push({ d: TR.c + CFG.ROAD + .9, f: drawTruck, a: [] });
  L.sort(function (a, b) { return a.d - b.d; });
  L.forEach(function (o) { o.f.apply(null, o.a); });
  // peligros
  S.hz.forEach(function (h) {
    var b = bById(h.b); if (!b || !h.seen || b._top === undefined) return;
    var x = b._x, y = b._top - TH * .2, p = 1 - h.t / h.max, pulse = 1 + Math.sin(tNow * 8) * .06, R = TW * .26 * pulse;
    cx.fillStyle = 'rgba(255,77,46,.3)'; cx.beginPath(); cx.arc(x, y, R * 1.4, 0, 7); cx.fill();
    cx.fillStyle = '#fffdf3'; cx.beginPath(); cx.arc(x, y, R * 1.12, 0, 7); cx.fill();
    cx.strokeStyle = '#3a2218'; cx.lineWidth = 7; cx.beginPath(); cx.arc(x, y, R * 1.15, 0, 7); cx.stroke();
    cx.strokeStyle = p > .5 ? '#ffc83d' : '#ff4d2e'; cx.lineWidth = 6; cx.beginPath(); cx.arc(x, y, R * 1.15, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2); cx.stroke();
    drawImg(HAZARDS[h.type].icon, x - R * .85, y - R * .85, R * 1.7, R * 1.7, true);
    if (h.cov) drawImg('bld_sensor', x + R * .8, y - R * 1.6, R * .9, R * 1.1, true);
  });
  S.hz.forEach(function (h) { if (h.seen || h.t < h.max * .25) return; var b = bById(h.b); if (b && b._top !== undefined && Math.random() < .05) PART.push({ x: b._x, y: b._top + TH * .3, vx: 0, vy: -25, life: 1.5, k: 'smoke', s: 22 }); });
  // partículas
  PART.forEach(function (p) {
    var a = Math.max(0, Math.min(1, p.life));
    if (p.k === 'smoke') { cx.globalAlpha = a * .6; drawImg('smoke', p.x - p.s, p.y - p.s, p.s * 2, p.s * 2, true); }
    else { cx.globalAlpha = a; cx.fillStyle = p.k === 'drop' ? '#6cc8ff' : p.c; cx.beginPath(); cx.arc(p.x, p.y, p.s, 0, 7); cx.fill(); }
  });
  cx.globalAlpha = 1;
  // colocar edificio
  if (U.hover && U.tool === 'place' && U.place) {
    var d = BUILDINGS[U.place], c0 = U.hover.c - Math.floor((d.w - 1) / 2), r0 = U.hover.r - Math.floor((d.h - 1) / 2), ok = canPlace(U.place, c0, r0);
    diamond(c0, r0, d.w, d.h); cx.fillStyle = ok ? 'rgba(79,207,90,.45)' : 'rgba(255,77,46,.5)'; cx.fill();
    cx.globalAlpha = .75; drawBSprite(U.move ? bKey(U.move) : 'bld_' + U.place, U.place, c0, r0); cx.globalAlpha = 1;
  }
  // textos flotantes
  FX.forEach(function (f) {
    cx.globalAlpha = Math.max(0, Math.min(1, f.life * 2));
    cx.font = '400 ' + Math.round(Math.max(16 / cam.z, 34)) + 'px "Lilita One","Arial Black",sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    var tx2 = f.x + (f.icon ? 16 : 0);
    if (f.icon) drawImg(f.icon, tx2 - cx.measureText(f.t).width / 2 - 42, f.y - 18, 36, 36, true);
    cx.lineWidth = 7; cx.strokeStyle = '#3a2218'; cx.strokeText(f.t, tx2, f.y); cx.fillStyle = f.c; cx.fillText(f.t, tx2, f.y);
  });
  cx.globalAlpha = 1;
  // efectos de pantalla
  cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  var ev = todayEv();
  if (ev === 'lluvia') { cx.strokeStyle = 'rgba(220,240,255,.6)'; cx.lineWidth = 2; cx.beginPath(); for (i = 0; i < 110; i++) { var rx = (i * 137.5 + tNow * 300) % W, ry = (i * 89.3 + tNow * 700) % H; cx.moveTo(rx, ry); cx.lineTo(rx - 6, ry + 16); } cx.stroke(); cx.fillStyle = 'rgba(40,70,110,.12)'; cx.fillRect(0, 0, W, H); }
  if (ev === 'calor' || s.id === 'critica') { var vg = cx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .7); vg.addColorStop(0, 'rgba(255,90,20,0)'); vg.addColorStop(1, 'rgba(255,90,20,' + (ev === 'calor' ? .28 : .16) + ')'); cx.fillStyle = vg; cx.fillRect(0, 0, W, H); }
  if (ev === 'viento') { cx.strokeStyle = 'rgba(255,255,255,.4)'; cx.lineWidth = 2; var dx = (S.wind.x - S.wind.y), dy = (S.wind.x + S.wind.y) * .5; for (i = 0; i < 14; i++) { var wx2 = ((i * 211 + tNow * 200 * dx) % (W + 200) + W + 200) % (W + 200) - 100, wy2 = ((i * 97 + tNow * 200 * dy) % (H + 200) + H + 200) % (H + 200) - 100; cx.beginPath(); cx.moveTo(wx2, wy2); cx.lineTo(wx2 + dx * 40, wy2 + dy * 40); cx.stroke(); } }
  var dp = S.t / CFG.DAY_LEN, night = dp > .78 ? (dp - .78) / .22 * .32 : dp < .06 ? (1 - dp / .06) * .32 : 0;
  if (night > 0) { cx.fillStyle = 'rgba(30,20,80,' + night + ')'; cx.fillRect(0, 0, W, H); }
}
function bDepth(b) { var d = BUILDINGS[b.type]; return b.c + d.w - 1 + b.r + d.h - 1 + .6; }
function drawDeco(k, c, r) { var x = wx(c + .5, r + .5), y = wy(c + .5, r + .5), big = k.indexOf('tree') >= 0 || k.indexOf('pine') >= 0; sprite(k, x, y + TH * .3, TW * (big ? 1.05 : .55)); }
function drawCrop(t, c, r) { var st = cropStage(t.crop), x = wx(c + .5, r + .5), y = wy(c + .5, r + .5), bob = st === 3 ? Math.sin(tNow * 3 + c + r) * 2 : 0; sprite('crop_' + t.crop.id + '_' + st, x, y + TH * .32 + bob, TW * .66, TH * 1.6); }
function drawWeed(t, c, r) { sprite(t.weed > .6 ? 'weed_dry' : 'weed_green', wx(c + .5, r + .5), wy(c + .5, r + .5) + TH * .25, TW * .52); }
function drawFire(t, c, r) {
  var x = wx(c + .5, r + .5), y = wy(c + .5, r + .5), sc = .5 + t.fire * .17;
  var g = cx.createRadialGradient(x, y, 4, x, y, TW * sc); g.addColorStop(0, 'rgba(255,170,40,.55)'); g.addColorStop(1, 'rgba(255,90,20,0)'); cx.fillStyle = g; cx.fillRect(x - TW, y - TW, TW * 2, TW * 2);
  sprite('fire_' + (1 + (Math.floor(tNow * 8 + c * 3 + r) % 3)), x, y + TH * .25, TW * .62 * sc * 1.6);
}
function drawBSprite(key, type, c, r) {
  var d = BUILDINGS[type], x = wx(c + d.w / 2, r + d.h / 2), bot = wy(c + d.w, r + d.h), dw = (d.w + d.h) * TW / 2;
  var small = d.w === 1, w = small ? TW * .9 : dw * 1.22, base = bot - (d.w + d.h) * TH / 2 * (small ? .3 : .16);
  var h = sprite(key, x, base, w, small ? TW * 1.15 : null), im = I(key), ww = im ? h * (im.width || im.naturalWidth) / (im.height || im.naturalHeight) : w;
  return { x: x, top: base - h, base: base, w: w, hit: { k: key, x: x - ww / 2, y: base - h, w: ww, h: h } };
}
function drawBuilding(b) {
  var d = BUILDINGS[b.type], key = bKey(b);
  if (b.ruin) {
    cx.save(); cx.filter = 'brightness(.3) saturate(.3)'; cx.globalAlpha = .45; drawBSprite(key, b.type, b.c, b.r); cx.restore();
    var q = drawBSprite(d.w > 1 ? 'ruin_2x2' : 'ruin_1x1', b.type, b.c, b.r); b._x = q.x; b._top = q.top; b._hit = q.hit;
    bubble(q.x, q.top - 10, 'tool_build'); return;
  }
  var h2 = hazardOn(b);
  cx.save(); if (h2 && h2.seen) cx.translate(Math.sin(tNow * 30) * 1.5, 0);
  if (U.hoverB === b && U.tool !== 'place') cx.filter = 'brightness(1.12) drop-shadow(0 0 3px #fff) drop-shadow(0 0 3px #fff)';
  var o = drawBSprite(key, b.type, b.c, b.r); cx.restore();
  b._x = o.x; b._top = o.top; b._hit = o.hit;
  if (b.hp < 100) { var bw = o.w * .5; cx.fillStyle = '#3a2218'; cx.fillRect(o.x - bw / 2, o.base + 4, bw, 12); cx.fillStyle = b.hp > 50 ? '#4fcf5a' : '#ff4d2e'; cx.fillRect(o.x - bw / 2 + 2, o.base + 6, (bw - 4) * b.hp / 100, 8); }
  var an = d.animal; if (an && (b.q.length || b.done)) for (var i = 0; i < 2; i++) {
    var ph = tNow * .35 + i * 2.1 + b.id, px = o.x + o.w * .32 * Math.sin(ph), dir = Math.cos(ph) > 0 ? 1 : -1, sz = TW * .34;
    cx.save(); cx.translate(px, o.base + TH * .22 - Math.abs(Math.sin(tNow * 6 + i)) * 4); cx.scale(dir, 1); drawImg(an, -sz / 2, -sz, sz, sz); cx.restore();
  }
  var p = d.prod, by = o.top + 6;
  if (p && b.done) bubble(o.x, by, 'item_' + p.out, b.done);
  else if (p && b.q.length) { var pr = b.q[0] / p.t, bw2 = o.w * .4; cx.fillStyle = '#3a2218'; cx.fillRect(o.x - bw2 / 2, by, bw2, 14); cx.fillStyle = '#2ec4b6'; cx.fillRect(o.x - bw2 / 2 + 2, by + 2, (bw2 - 4) * pr, 10); }
  else if (p && !h2) { cx.globalAlpha = .55 + Math.sin(tNow * 3) * .2; bubble(o.x, by, 'item_' + Object.keys(p.in)[0], null, true); cx.globalAlpha = 1; }
}
function bubble(x, y, key, n, ghost) {
  var r = TW * .2, bob = Math.sin(tNow * 4) * 4;
  cx.fillStyle = ghost ? 'rgba(255,253,243,.8)' : '#fffdf3'; cx.strokeStyle = '#3a2218'; cx.lineWidth = 5;
  cx.beginPath(); cx.arc(x, y + bob, r, 0, 7); cx.fill(); cx.stroke();
  drawImg(key, x - r * .72, y + bob - r * .72, r * 1.44, r * 1.44, true);
  if (n > 1) { cx.font = '400 ' + Math.round(r * .9) + 'px "Lilita One",sans-serif'; cx.fillStyle = '#ff4d2e'; cx.textAlign = 'center'; cx.fillText(n, x + r, y + bob - r * .6); }
}
function fx(x, y, t, c, icon) { FX.push({ x: x, y: y, t: t, c: c, icon: icon, life: 1.1 }); }

/* ================= HUD Y PANELES ================= */
function updateHud() {
  if (!S) return;
  $('hLvl').textContent = S.lvl;
  $('hXp').style.width = Math.min(100, S.xp / xpNeed(S.lvl) * 100) + '%';
  $('hCoins').textContent = S.coins.toLocaleString('es');
  var wm = waterMax(); $('hWater').textContent = Math.floor(S.water) + '/' + wm; $('hWaterBar').style.width = S.water / wm * 100 + '%';
  var iv = indexVal, col = iv >= 80 ? '#4fcf5a' : iv >= 60 ? '#ffc83d' : iv >= 40 ? '#ff8a2b' : '#ff3b1f';
  $('hIdx').textContent = iv; $('hIdxBox').style.background = col;
  var s = season(), ev = todayEv();
  $('hDay').textContent = 'Día ' + S.day; $('hSeason').textContent = s.short; $('hSeasonDot').style.background = s.color;
  setIcon('hSeasonIc', s.icon); var ei = $('hEv'); if (ev) { ei.style.display = ''; setIcon('hEv', EVENTS[ev].icon); ei.title = EVENTS[ev].n; } else ei.style.display = 'none';
  $('hTime').style.width = Math.min(100, S.t / CFG.DAY_LEN * 100) + '%';
  $('hWind').style.display = ev === 'viento' ? '' : 'none';
  $('hWind').style.transform = 'rotate(' + Math.atan2(S.wind.y, S.wind.x) + 'rad)';
  // tracker
  var st = STORY[S.story], tr = $('tracker');
  if (st) {
    var v = Math.min(goalVal(st.goal), st.goal.n);
    tr.innerHTML = '<img class="pt" data-a="' + NPCS[st.npc].icon + '" src="' + src(NPCS[st.npc].icon) + '"><div class="tt"><b>' + st.t + '</b><div class="bar sm"><i style="width:' + (v / st.goal.n * 100) + '%"></i></div><small>' + (S.storyClaim ? '¡Toca para reclamar!' : v + ' / ' + st.goal.n) + '</small></div>';
    tr.classList.toggle('ready', S.storyClaim);
  } else tr.innerHTML = '<div class="tt"><b>' + (S.cert ? '🏅 Granja Certificada' : '¡Historia completa!') + '</b><small>Sigue mejorando tu rancho</small></div>';
  var nside = S.sides.filter(function (q) { return q.ready || (q.type === 'deliver' && has(q.need)); }).length + (S.storyClaim ? 1 : 0);
  badgeN('bQuest', nside); badgeN('bOrders', S.orders.filter(function (o) { return !o.wait && has(o.items); }).length);
  badgeN('bUp', 0);
  $('capTxt').textContent = invTotal() + '/' + cap();
  // pistas de tutorial
  var hint = { 0: 'tSeed', 2: 'bOrders', 5: 'tBuild', 6: 'tBuild', 8: 'tGravel', 9: 'bCal' }[S.story];
  document.querySelectorAll('.hint').forEach(function (e) { e.classList.remove('hint'); });
  if (hint && !S.storyClaim && !U.panel) $(hint).classList.add('hint');
  if (S.storyClaim) $('tracker').classList.add('hint');
}
function setIcon2(e, key) { e.setAttribute('data-a', key); e.src = src(key); }
function setIcon(id, key) { var e = $(id); e.setAttribute('data-a', key); var s2 = src(key); if (e.getAttribute('src') !== s2) e.src = s2; }
function badgeN(id, n) { var e = $(id).querySelector('.nb'); if (!e) { e = document.createElement('span'); e.className = 'nb'; $(id).appendChild(e); } e.textContent = n; e.style.display = n ? '' : 'none'; }

function setTool(t) {
  U.tool = t;
  document.querySelectorAll('#tools .tool').forEach(function (b) { b.classList.toggle('on', b.dataset.tool === t); });
  $('seedBar').style.display = t === 'seed' ? 'flex' : 'none';
  if (t === 'seed') renderSeedBar();
  cv.style.cursor = t === 'place' ? 'copy' : 'pointer';
}
function renderSeedBar() {
  $('seedBar').innerHTML = Object.keys(CROPS).map(function (k) {
    var c = CROPS[k], lock = c.lvl > S.lvl;
    return '<button class="seed ' + (U.seed === k ? 'on' : '') + (lock ? ' lock' : '') + '" data-seed="' + k + '" ' + (lock ? 'disabled' : '') + '>' + ic('item_' + k) + '<span>' + (lock ? 'Nv ' + c.lvl : c.seed + ic('ui_coin', 'xs')) + '</span><small>' + c.n + ' · ' + c.t + 's</small></button>';
  }).join('');
  setIcon2($('tSeed').querySelector('img'), 'item_' + U.seed);
}

var modalQ = [];
function openPanel(name, arg) { U.panel = name; U.arg = arg; $('ov').classList.add('show'); render_panel(); snd('click'); if (name === 'cal') { inc('forecast'); checkGoals(); } }
function closePanel() { U.panel = null; $('ov').classList.remove('show'); if (modalQ.length) { var m = modalQ.shift(); showModal(m); } updateHud(); }
function queueModal(html) { if (U.panel) modalQ.push(html); else showModal(html); }
function showModal(html) { U.panel = 'modal'; U.html = html; $('ov').classList.add('show'); render_panel(); }
function render_panel() {
  if (!U.panel) return;
  var p = $('panel'), n = U.panel, h = '';
  var head = function (icon, title) { return '<div class="ph">' + ic(icon, 'lg') + '<h2>' + title + '</h2><button class="x" data-close aria-label="Cerrar">✕</button></div>'; };
  if (n === 'modal') h = '<button class="x abs" data-close aria-label="Cerrar">✕</button>' + U.html;
  else if (n === 'shop') {
    var tab = U.arg || 'prod';
    h = head('tool_build', 'Tienda') + '<div class="tabs"><button class="' + (tab === 'prod' ? 'on' : '') + '" data-shop="prod">Producción</button><button class="' + (tab === 'seg' ? 'on' : '') + '" data-shop="seg">Seguridad</button></div><div class="grid">';
    for (var k in BUILDINGS) {
      var b = BUILDINGS[k]; if (!b.shop || b.cat !== tab) continue;
      var lock = b.lvl > S.lvl, own = countB(k, true);
      h += '<div class="card ' + (lock ? 'lock' : '') + '">' + ic('bld_' + k, 'bld') + '<b>' + b.n + '</b><small>' + b.d + '</small>' +
        (b.prod ? '<div class="rec">' + Object.keys(b.prod.in).map(function (i) { return b.prod.in[i] + ic('item_' + i, 'xs'); }).join(' + ') + ' → ' + ic('item_' + b.prod.out, 'xs') + ' · ' + b.prod.t + 's</div>' : '') +
        (own ? '<small class="own">Tienes ' + own + '</small>' : '') +
        (lock ? '<button disabled>🔒 Nivel ' + b.lvl + '</button>' : '<button data-buy="' + k + '" ' + (S.coins < b.cost ? 'class="poor"' : '') + '>' + b.cost + ' ' + ic('ui_coin', 'xs') + '</button>') + '</div>';
    }
    h += '</div>';
  } else if (n === 'orders') {
    h = head('ui_truck', 'Pedidos de la cooperativa') + '<p class="sub">El camión paga más que el mercado.' + (indexVal >= 70 ? ' <b class="okc">Bono por granja segura: +10%</b>' : ' Con Índice de seguridad 70+ ganas 10% extra.') + '</p><div class="grid">';
    S.orders.forEach(function (o, i) {
      if (o.wait > 0) { h += '<div class="card wait">' + ic('ui_truck', 'bld') + '<b>Nuevo pedido en camino…</b><small>' + Math.ceil(o.wait) + ' s</small></div>'; return; }
      var ok = has(o.items), bonus = indexVal >= 70 ? 1.1 : 1;
      h += '<div class="card">' + '<div class="need">' + Object.keys(o.items).map(function (k2) { var hv = S.inv[k2] || 0; return '<span class="' + (hv >= o.items[k2] ? 'okc' : 'noc') + '">' + ic('item_' + k2) + hv + '/' + o.items[k2] + '</span>'; }).join('') + '</div>' +
        '<div class="rew">' + Math.round(o.c * bonus) + ic('ui_coin', 'xs') + ' · ' + o.xp + ic('ui_xp', 'xs') + '</div>' +
        '<button data-deliver="' + i + '" ' + (ok ? '' : 'disabled') + '>Entregar</button><button class="ghost" data-skip="' + i + '">Descartar</button></div>';
    });
    h += '</div>';
  } else if (n === 'quests') {
    var st = STORY[S.story];
    h = head('ui_quest', 'Misiones');
    if (st) {
      var v = Math.min(goalVal(st.goal), st.goal.n);
      h += '<h3>Historia · ' + (S.story + 1) + ' de ' + STORY.length + '</h3><div class="quest main">' + ic(NPCS[st.npc].icon, 'pt') + '<div><b>' + st.t + '</b><small class="who">' + NPCS[st.npc].n + ' · ' + NPCS[st.npc].role + '</small><p>' + st.d + '</p><div class="bar"><i style="width:' + v / st.goal.n * 100 + '%"></i></div><small>' + v + ' / ' + st.goal.n + ' · Premio: ' + st.r.c + ic('ui_coin', 'xs') + ' ' + st.r.xp + ic('ui_xp', 'xs') + '</small>' +
        (S.storyClaim ? '<button class="go sm" data-claim>¡Reclamar!</button>' : '') + '</div></div>';
    } else h += '<p class="sub">' + (S.cert ? '🏅 Tu granja está certificada. ¡Eres ejemplo para toda la región!' : 'Completaste la historia.') + '</p>';
    h += '<h3>Misiones secundarias</h3>';
    if (!S.sides.length) h += '<p class="sub">' + (S.story < 2 ? 'Avanza la historia para que los vecinos te pidan ayuda.' : 'Pronto llegarán nuevos encargos…') + '</p>';
    S.sides.forEach(function (q, i) {
      var prog, ready;
      if (q.type === 'deliver') { var kk = Object.keys(q.need)[0], hv = S.inv[kk] || 0; ready = hv >= q.need[kk]; prog = 'Entrega ' + ic('item_' + kk, 'xs') + ' ' + Math.min(hv, q.need[kk]) + ' / ' + q.need[kk] + ' ' + ITEMS[kk].n.toLowerCase(); }
      else { var vv = Math.min(stat(q.k) - q.start, q.n); ready = q.ready; prog = vv + ' / ' + q.n + '<div class="bar"><i style="width:' + vv / q.n * 100 + '%"></i></div>'; }
      h += '<div class="quest">' + ic(NPCS[q.npc].icon, 'pt') + '<div><b>' + q.t + '</b><small class="who">' + NPCS[q.npc].n + '</small><p>' + q.d + '</p><small>' + prog + '</small><div class="rew">' + q.c + ic('ui_coin', 'xs') + ' · ' + q.xp + ic('ui_xp', 'xs') + '</div>' +
        '<button class="sm" data-side="' + i + '" ' + (ready ? '' : 'disabled') + '>' + (q.type === 'deliver' ? 'Entregar' : 'Reclamar') + '</button></div></div>';
    });
  } else if (n === 'barn') {
    h = head('ui_barn', 'Granero') + '<p class="sub">Capacidad: <b>' + invTotal() + ' / ' + cap() + '</b>. Vender aquí paga el precio base; los pedidos pagan más.</p><div class="inv">';
    var any = false;
    Object.keys(ITEMS).forEach(function (k2) {
      var q = S.inv[k2] || 0; if (!q) return; any = true;
      h += '<div class="it">' + ic('item_' + k2, 'lg') + '<b>' + ITEMS[k2].n + ' ×' + q + '</b><small>' + ITEMS[k2].sell + ic('ui_coin', 'xs') + ' c/u</small><div class="row"><button class="sm" data-sell="' + k2 + '">Vender 1</button><button class="sm ghost" data-sellall="' + k2 + '">Todo</button></div></div>';
    });
    if (!any) h += '<p class="sub">El granero está vacío. ¡A cosechar!</p>';
    h += '</div>';
  } else if (n === 'up') {
    h = head('ui_upgrade', 'Mejoras');
    ['Prevención', 'Equipo', 'Granja'].forEach(function (cat) {
      h += '<h3>' + cat + '</h3><div class="grid">';
      UPGRADES.filter(function (u) { return u.cat === cat; }).forEach(function (u) {
        var own = S.up[u.id], lock = u.lvl > S.lvl || (u.req && !S.up[u.req]);
        h += '<div class="card ' + (own ? 'own' : lock ? 'lock' : '') + '">' + ic(u.icon, 'lg') + '<b>' + u.n + '</b><small>' + u.d + '</small>' +
          (own ? '<button disabled>✔ Instalada</button>' : lock ? '<button disabled>🔒 ' + (u.lvl > S.lvl ? 'Nivel ' + u.lvl : 'Requiere anterior') + '</button>' : '<button data-up="' + u.id + '" ' + (S.coins < u.cost ? 'class="poor"' : '') + '>' + u.cost + ' ' + ic('ui_coin', 'xs') + '</button>') + '</div>';
      });
      h += '</div>';
    });
  } else if (n === 'cal') {
    var days = S.up.pro ? 14 : 6, s = season();
    h = head('ui_calendar', 'Pronóstico Flarelet') + '<p class="sub">' + ic(s.icon, 'xs') + ' <b>' + s.n + '</b>: ' + s.tip + '</p><div class="cal">';
    for (var d = S.day; d < S.day + days; d++) {
      var ss = season(d), e = fc(d), rl = riskLabel(dayRisk(d));
      h += '<div class="day ' + (d === S.day ? 'today' : '') + '" style="--sc:' + ss.color + '"><small>' + (d === S.day ? 'Hoy' : 'Día ' + d) + '</small>' + ic(e ? EVENTS[e].icon : ss.icon, 'lg') + '<span class="rk" style="background:' + rl[1] + '">' + rl[0] + '</span><small>' + (e ? EVENTS[e].n : ss.short) + '</small></div>';
    }
    h += '</div><div class="legend">' + Object.keys(EVENTS).map(function (k2) { return '<div>' + ic(EVENTS[k2].icon, 'xs') + ' <b>' + EVENTS[k2].n + ':</b> ' + EVENTS[k2].d + '</div>'; }).join('') + '</div>' +
      (S.up.pro ? '' : '<p class="sub">Con la mejora <b>Flarelet Pro</b> verás 14 días.</p>') +
      '<p class="sub">Este pronóstico imita el calendario de <a href="https://flarelet.vercel.app" target="_blank" rel="noopener">flarelet.vercel.app</a>, que usa datos reales de incendios de NASA FIRMS.</p>';
  } else if (n === 'ach') {
    h = head('ui_trophy', 'Logros') + '<div class="grid">' + ACHIEVEMENTS.map(function (a) { var v2 = Math.min(goalVal({ k: a.k }), a.n2); return '<div class="card ' + (S.ach[a.id] ? 'own' : '') + '">' + ic('ui_trophy', 'lg' + (S.ach[a.id] ? '' : ' dim')) + '<b>' + a.n + '</b><small>' + a.d + '</small><small>' + (S.ach[a.id] ? '✔ Conseguido' : v2 + ' / ' + a.n2) + '</small></div>'; }).join('') + '</div>' +
      '<h3>Estadísticas</h3><div class="stats">' + [['Cosechas', 'harvest'], ['Malezas limpiadas', 'weeds'], ['Peligros atendidos', 'hazards'], ['Casillas apagadas', 'firesOut'], ['Pedidos entregados', 'orders'], ['Edificios perdidos', 'lost']].map(function (x) { return '<div><b>' + stat(x[1]) + '</b><small>' + x[0] + '</small></div>'; }).join('') + '</div>';
  } else if (n === 'land') {
    var lp = U.arg, can = parcelBuyable(lp.px, lp.py), price = landPrice(), lv = landLvl();
    h = head('tool_build', 'Terreno por comprar') + '<p class="sub">Un terreno nuevo de ' + CFG.PARCEL + '×' + CFG.PARCEL + ' casillas para sembrar y construir. Más terreno también es más pasto que vigilar: limpia la maleza y abre cortafuegos.</p>' +
      '<div class="stats"><div><b>' + price.toLocaleString('es') + '</b><small>Precio en monedas</small></div><div><b>' + lv + '</b><small>Nivel requerido</small></div><div><b>' + Object.keys(S.land).length + '</b><small>Terrenos tuyos</small></div></div>' +
      (!can ? '<p class="sub">⚠ Primero compra un terreno que esté al lado de tu granja.</p>' : S.lvl < lv ? '<p class="sub">🔒 Llega a nivel ' + lv + ' para comprarlo.</p>' : '') +
      '<button class="go" data-buyland="' + lp.px + ',' + lp.py + '" ' + (can && S.lvl >= lv && S.coins >= price ? '' : 'disabled') + '>Comprar por ' + price.toLocaleString('es') + ' ' + ic('ui_coin', 'xs') + '</button>';
  } else if (n === 'bld') {
    h = bldPanel(U.arg);
  } else if (n === 'menu') {
    h = head('ui_menu', 'Menú') + '<div class="menu">' +
      '<button data-speed>Velocidad: ' + U.speed + '×</button>' +
      '<button data-sound>Sonido: ' + (soundOn ? 'Sí' : 'No') + '</button>' +
      '<button data-opt="big">Texto grande: ' + (OPT.big ? 'Sí' : 'No') + '</button>' +
      '<button data-opt="calm">Menos movimiento: ' + (OPT.calm ? 'Sí' : 'No') + '</button>' +
      '<button data-opt="lite">Modo ligero (celulares lentos): ' + (OPT.lite ? 'Sí' : 'No') + '</button>' +
      (navigator.vibrate ? '<button data-opt="vib">Vibrar con alertas: ' + (OPT.vib ? 'Sí' : 'No') + '</button>' : '') +
      (canFull() ? '<button data-full>Pantalla completa</button>' : isIOS() && !standalone() ? '<p class="sub">📱 En iPhone: toca Compartir → "Agregar a pantalla de inicio" para jugar en pantalla completa.</p>' : '') +
      '<button data-tour>Recorrido guiado</button>' +
      '<button data-help>Cómo jugar</button>' +
      (EMBED ? '' : '<button data-assets>Lista de imágenes (assets)</button>') +
      '<button data-save>Guardar ahora</button>' +
      '<button class="danger" data-new>Nueva partida</button>' +
      '<button class="ghost" data-title>Volver al inicio</button></div>' +
      '<p class="sub">Flarelet: Rancho Guardián · proyecto para NASA Space Apps 2026. Datos reales en <a href="https://flarelet.vercel.app" target="_blank" rel="noopener">flarelet.vercel.app</a>.</p>';
  } else if (n === 'help') h = head('ui_quest', 'Cómo jugar') + HELP;
  else if (n === 'confirmNew') h = '<div class="center"><h2>¿Empezar de cero?</h2><p>Se borrará tu progreso actual.</p><div class="row"><button class="danger" data-newyes>Sí, nueva partida</button><button class="ghost" data-close>Cancelar</button></div></div>';
  p.innerHTML = h;
}
function bldPanel(b) {
  var d = BUILDINGS[b.type], name = bName(b);
  var h = '<div class="ph">' + ic(bKey(b), 'lg') + '<h2>' + name + '</h2><button class="x" data-close aria-label="Cerrar">✕</button></div>';
  if (b.ruin) {
    var rc = repairCost(b);
    return h + '<p class="sub">Este edificio se quemó. ' + FIRE_TIP + '</p><button class="go" data-repair="' + b.id + '" ' + (S.coins < rc ? 'disabled' : '') + '>Reparar por ' + rc + ' ' + ic('ui_coin', 'xs') + '</button>';
  }
  h += '<p class="sub">' + (b.type === 'basurero' && S.up.compost ? 'Los residuos orgánicos se convierten en abono en lugar de quemarse.' : d.d) + '</p>';
  h += '<div class="hp"><small>Estado</small><div class="bar"><i style="width:' + b.hp + '%;background:' + (b.hp > 50 ? '#4fcf5a' : '#ff4d2e') + '"></i></div></div>';
  var p = d.prod;
  if (p) {
    h += '<h3>Producción</h3><div class="prod">';
    for (var i = 0; i < p.slots; i++) {
      var cls = i < b.done ? 'done' : i < b.done + b.q.length ? 'busy' : 'free';
      var pr = cls === 'busy' && i === b.done ? Math.round(b.q[0] / p.t * 100) : 0;
      h += '<div class="slot ' + cls + '">' + (cls === 'free' ? '<small>Libre</small>' : ic('item_' + p.out) + (cls === 'busy' ? '<div class="bar sm"><i style="width:' + pr + '%"></i></div>' : '<small>¡Listo!</small>')) + '</div>';
    }
    h += '</div><div class="row">';
    var req = Object.keys(p.in).map(function (k) { return '<span class="' + ((S.inv[k] || 0) >= p.in[k] ? 'okc' : 'noc') + '">' + p.in[k] + ic('item_' + k, 'xs') + '</span>'; }).join(' + ');
    var full = b.q.length + b.done >= p.slots;
    h += '<button data-feed="' + b.id + '" ' + (full || !has(p.in) ? 'disabled' : '') + '>Producir: ' + req + ' → ' + ic('item_' + p.out, 'xs') + '</button>';
    if (b.done) h += '<button class="go sm" data-collect="' + b.id + '">Recoger ' + b.done + '</button>';
    h += '</div>';
  }
  if (b.type === 'sensor') h += '<h3>Lecturas en vivo</h3><div class="stats"><div><b>' + (24 + Math.round(season().risk * 9 + Math.random() * 3)) + ' °C</b><small>Temperatura</small></div><div><b>' + Math.round(70 - season().dry * 25 + Math.random() * 5) + '%</b><small>Humedad</small></div><div><b>' + (S.hz.length ? '⚠' : 'OK') + '</b><small>Humo</small></div><div><b>' + sensorR() + '</b><small>Radio</small></div></div>';
  if (b.type === 'pozo' || b.type === 'tanque') h += '<p class="sub">Agua: <b>' + Math.floor(S.water) + ' / ' + waterMax() + '</b>. Recarga: ' + (S.up.bomba ? 1 : .5) + '/s.</p>';
  if (d.hz.length) {
    h += '<h3>Riesgos de este edificio</h3>';
    d.hz.forEach(function (k) { var z = HAZARDS[k]; h += '<div class="tip">' + ic(z.icon, 'lg') + '<div><b>' + z.n + '</b><small>' + z.tip + '</small></div></div>'; });
    h += '<p class="sub">' + (bCovered(b) ? '📡 Este edificio está vigilado por un sensor Flarelet.' : '⚠ Sin sensor: solo verás los peligros cuando ya salga humo.') + '</p>';
  }
  h += '<div class="row">';
  h += '<button class="ghost sm" data-move="' + b.id + '">Mover</button>';
  if (d.shop) h += '<button class="ghost sm danger" data-sellb="' + b.id + '">Demoler (+' + Math.round(d.cost / 2) + ')</button>';
  h += '</div>';
  return h;
}
function repairCost(b) { var d = BUILDINGS[b.type]; return d.cost ? Math.round(d.cost * .5) : { casa: 250, granero: 200, cobertizo: 200, basurero: 40, pozo: 60 }[b.type] || 100; }
var HELP = '<div class="help">' +
  '<div class="tip">' + '<img class="ic lg" data-a="tool_hand"><div><b>Mano</b><small>Cosecha, limpia maleza, atiende peligros, apaga fuego y abre edificios. Puedes arrastrar para cosechar varias.</small></div></div>' +
  '<div class="tip"><img class="ic lg" data-a="tool_plow"><div><b>Arar (' + COSTS.plow + ' monedas)</b><small>Convierte pasto en tierra de cultivo.</small></div></div>' +
  '<div class="tip"><img class="ic lg" data-a="tool_seed"><div><b>Sembrar</b><small>Elige una semilla y toca o arrastra sobre la tierra arada.</small></div></div>' +
  '<div class="tip"><img class="ic lg" data-a="tool_gravel"><div><b>Cortafuego (' + COSTS.gravel + ' monedas)</b><small>La grava no arde. Rodea tus edificios para frenar el fuego.</small></div></div>' +
  '<div class="tip"><img class="ic lg" data-a="ui_shield"><div><b>Índice de seguridad</b><small>Sube con sensores, agua, cortafuegos y mejoras de prevención. Baja con maleza, peligros y fuego. Con 70+ ganas bonos.</small></div></div>' +
  '<div class="tip"><img class="ic lg" data-a="bld_sensor"><div><b>Sensores Flarelet</b><small>Sin sensor, los peligros solo se ven cuando ya echan humo. Con sensor te avisan al instante y tienes más tiempo.</small></div></div>' +
  '<div class="tip"><img class="ic lg" data-a="ui_calendar"><div><b>Temporadas</b><small>Lluvias → Seca → Crítica → Recuperación. Revisa el pronóstico y prepárate antes de la temporada crítica.</small></div></div>' +
  '<p class="sub">Atajos: 1-4 herramientas, B tienda, Q misiones, P pedidos, Esc cerrar.</p></div>';

function tipModal(type) {
  var z = type === 'weed' ? { n: 'Maleza seca', icon: 'weed_dry', tip: WEED_TIP } : type === 'fire' ? { n: '¡Fuego!', icon: 'fire_1', tip: FIRE_TIP } : HAZARDS[type];
  snd('alert');
  queueModal('<div class="center">' + ic(z.icon, 'xl') + '<h2>' + z.n + '</h2><p class="tipbig">' + z.tip + '</p><button class="go" data-close>¡Entendido!</button></div>');
}
function dialog(npc, title, text) {
  queueModal('<div class="dlg">' + ic(NPCS[npc].icon, 'pt xl') + '<div><small class="who">' + NPCS[npc].n + ' · ' + NPCS[npc].role + '</small><h2>' + title + '</h2><p>' + text + '</p><button class="go" data-close>¡Vamos!</button></div></div>');
}
function showCert() {
  snd('level');
  queueModal('<div class="center">' + ic('ui_shield', 'xl') + '<h1>¡Granja Certificada Flarelet!</h1><p>Mantuviste tu rancho productivo y seguro frente al fuego. Ahora tu granja es ejemplo de prevención para toda la región.</p><p class="sub">Día ' + S.day + ' · Nivel ' + S.lvl + ' · Índice ' + indexVal + ' · ' + stat('hazards') + ' peligros atendidos</p><button class="go" data-close>Seguir jugando</button></div>');
}
function banner(icon, title, text, color) {
  var b = $('banner'); b.innerHTML = ic(icon, 'lg') + '<div><b>' + title + '</b><small>' + text + '</small></div>'; b.style.borderColor = color || '#3a2218';
  b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
}
function toast(html, kind, ms) {
  var box = $('toasts'), e = document.createElement('div');
  e.className = 'toast ' + (kind || ''); e.innerHTML = html; box.appendChild(e);
  while (box.children.length > 4) box.removeChild(box.firstChild);
  setTimeout(function () { e.classList.add('out'); setTimeout(function () { e.remove(); }, 400); }, ms || 3200);
}

/* ================= EVENTOS DE UI ================= */
document.addEventListener('click', function (e) {
  var t = e.target.closest('button, [data-open], #tracker'); if (!t) { if (e.target.id === 'ov' && U.panel !== 'modal') closePanel(); return; }
  var ds = t.dataset;
  if (ds.close !== undefined) return closePanel();
  if (t.id === 'tracker') { if (S.storyClaim) claimStory(); else openPanel('quests'); return; }
  if (ds.open) return openPanel(ds.open);
  if (ds.tool) { snd('click'); if (ds.tool === 'build') return openPanel('shop', 'prod'); if (U.tool === 'place') cancelPlace(); return setTool(ds.tool); }
  if (ds.seed) { U.seed = ds.seed; renderSeedBar(); snd('click'); return; }
  if (ds.shop) { U.arg = ds.shop; return render_panel(); }
  if (ds.buy) { if (S.coins < BUILDINGS[ds.buy].cost) return noMoney(); return startPlace(ds.buy); }
  if (ds.deliver !== undefined) {
    var o = S.orders[+ds.deliver]; if (!o || !has(o.items)) return;
    take(o.items); var bonus = indexVal >= 70 ? 1.1 : 1, c = Math.round(o.c * bonus); addCoins(c); addXp(o.xp); inc('orders');
    o.wait = 8; truckAway = 6; TR.st = 'leave'; snd('coin'); toast(ic('ui_truck') + ' Pedido entregado: +' + c + ' monedas' + (bonus > 1 ? ' (incluye bono de seguridad)' : ''), 'good');
    checkGoals(); render_panel(); updateHud(); return;
  }
  if (ds.skip !== undefined) { S.orders[+ds.skip].wait = 20; render_panel(); return; }
  if (ds.claim !== undefined) return claimStory();
  if (ds.buyland) {
    var q2 = ds.buyland.split(','), lpx = +q2[0], lpy = +q2[1], pr2 = landPrice();
    if (!parcelBuyable(lpx, lpy) || S.lvl < landLvl()) return; if (S.coins < pr2) return noMoney();
    addCoins(-pr2); S.land[lpx + ',' + lpy] = 1; inc('land'); emit('land', { parcels: Object.keys(S.land).length }); addXp(20); snd('level');
    var P2 = CFG.PARCEL; for (var yy = lpy * P2; yy < lpy * P2 + P2; yy++) for (var xx = lpx * P2; xx < lpx * P2 + P2; xx++) { if (decoAtRaw(xx, yy)) burst(xx, yy, '#5aa83a'); if (Math.random() < .12 && S.grid[yy][xx].g === 'grass') S.grid[yy][xx].weed = .3; }
    toast(ic('tool_build') + ' <b>¡Terreno comprado!</b> Tu granja creció.', 'good'); closePanel(); checkGoals(); updateHud(); return;
  }
  if (ds.side !== undefined) return claimSide(+ds.side);
  if (ds.sell || ds.sellall) {
    var k = ds.sell || ds.sellall, q = ds.sell ? 1 : S.inv[k]; if (!S.inv[k]) return;
    S.inv[k] -= q; addCoins(ITEMS[k].sell * q); inc('sold', q); snd('coin'); render_panel(); updateHud(); return;
  }
  if (ds.up) {
    var u = UPGRADES.filter(function (x) { return x.id === ds.up; })[0]; if (S.coins < u.cost) return noMoney();
    addCoins(-u.cost); S.up[u.id] = 1; addXp(Math.round(u.cost / 15)); snd('build'); toast(ic(u.icon) + ' Mejora instalada: <b>' + u.n + '</b>', 'good');
    if (u.id === 'compost') S.hz = S.hz.filter(function (h) { return h.type !== 'quema'; });
    computeCov(); indexVal = computeIndex(); render_panel(); updateHud(); return;
  }
  if (ds.feed) {
    var b = bById(+ds.feed), p = BUILDINGS[b.type].prod; if (!has(p.in) || b.q.length + b.done >= p.slots) return;
    take(p.in); b.q.push(0); snd('click'); render_panel(); return;
  }
  if (ds.collect) { collect(bById(+ds.collect)); render_panel(); return; }
  if (ds.repair) {
    b = bById(+ds.repair); var rc = repairCost(b); if (S.coins < rc) return noMoney();
    addCoins(-rc); b.ruin = false; b.hp = 100; snd('build'); toast(ic(bKey(b)) + ' ' + bName(b) + ' reparado.', 'good'); closePanel(); return;
  }
  if (ds.move) return startMove(bById(+ds.move));
  if (ds.sellb) {
    b = bById(+ds.sellb); occupy(b, 0); S.blds = S.blds.filter(function (x) { return x !== b; }); S.hz = S.hz.filter(function (h) { return h.b !== b.id; });
    addCoins(Math.round(BUILDINGS[b.type].cost / 2)); snd('coin'); closePanel(); return;
  }
  if (ds.speed !== undefined) { U.speed = U.speed === 1 ? 2 : U.speed === 2 ? 3 : 1; $('bSpeed').textContent = U.speed + '×'; render_panel(); return; }
  if (ds.opt) { OPT[ds.opt] = !OPT[ds.opt]; applyOpts(); if (ds.opt === 'lite') SKY = null; render_panel(); return; }
  if (ds.full !== undefined) { goFull(); return; }
  if (ds.sound !== undefined) { soundOn = !soundOn; try { localStorage.setItem('rg_sound', soundOn ? '1' : '0'); } catch (er) { } render_panel(); return; }
  if (ds.tutyes !== undefined) { closePanel(); setTool('hand'); startTour('intro', introSteps(), true); return; }
  if (ds.tutno !== undefined) { S.tut.intro = 1; save(); closePanel(); dialog('ramon', STORY[S.story].t, STORY[S.story].d); return; }
  if (ds.tour !== undefined) { closePanel(); setTool('hand'); startTour('intro', introSteps(), true); return; }
  if (ds.help !== undefined) { U.panel = 'help'; render_panel(); refreshIcons(); return; }
  if (ds.assets !== undefined) { closePanel(); return showAssets(); }
  if (ds.save !== undefined) { save(); toast('Partida guardada.', 'good'); return; }
  if (ds.new !== undefined) { U.panel = 'confirmNew'; return render_panel(); }
  if (ds.newyes !== undefined) { closePanel(); startGame(true); return; }
  if (ds.title !== undefined) { save(); closePanel(); showTitle(); return; }
  if (t.id === 'zIn') return zoomBtn(1.25);
  if (t.id === 'zOut') return zoomBtn(1 / 1.25);
  if (t.id === 'bSpeed') { U.speed = U.speed === 1 ? 2 : U.speed === 2 ? 3 : 1; t.textContent = U.speed + '×'; snd('click'); return; }
});

/* ---- puntero en el mapa ---- */
var ptr = { down: false, last: null, moved: false, pend: null, pan: false, sx: 0, sy: 0, cx0: 0, cy0: 0, acted: false };
var touches = {}, pinch = null;
var MASK = {};
function alphaAt(key, u, v) {
  // u,v en 0..1 dentro de la imagen; devuelve true si ese píxel no es transparente
  var m = MASK[key];
  if (m === undefined) {
    var im = I(key); if (!im) return true;
    try {
      var iw = im.width || im.naturalWidth, ih = im.height || im.naturalHeight, sc = Math.min(1, 160 / Math.max(iw, ih)), w = Math.max(1, Math.round(iw * sc)), h = Math.max(1, Math.round(ih * sc));
      var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); g.drawImage(im, 0, 0, w, h);
      var d = g.getImageData(0, 0, w, h).data, a = new Uint8Array(w * h); for (var i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
      m = MASK[key] = { w: w, h: h, a: a };
    } catch (er) { m = MASK[key] = null; }
  }
  if (!m) return true;
  var x = Math.floor(u * m.w), y = Math.floor(v * m.h); if (x < 0 || y < 0 || x >= m.w || y >= m.h) return false;
  for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { var xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < m.w && yy < m.h && m.a[yy * m.w + xx] > 60) return true; }
  return false;
}
function bldHit(e) {
  // edificio bajo el puntero según su dibujo (el de más adelante gana)
  var r = cv.getBoundingClientRect(), p = toWorld(e.clientX - r.left, e.clientY - r.top), best = null, bd = -1e9;
  S.blds.forEach(function (b) {
    var h = b._hit; if (!h || p.x < h.x || p.x > h.x + h.w || p.y < h.y || p.y > h.y + h.h) return;
    if (!alphaAt(h.k, (p.x - h.x) / h.w, (p.y - h.y) / h.h)) return;
    var d = bDepth(b); if (d > bd) { bd = d; best = b; }
  });
  return best;
}
function tileFromEvent(e) { var r = cv.getBoundingClientRect(), w = toWorld(e.clientX - r.left, e.clientY - r.top); return worldToTile(w.x, w.y); }
function tCount() { return Object.keys(touches).length; }
cv.addEventListener('pointerdown', function (e) {
  if (!S || U.panel || !U.started) return;
  if (AC && AC.state === 'suspended') AC.resume();
  touches[e.pointerId] = { x: e.clientX, y: e.clientY };
  try { cv.setPointerCapture(e.pointerId); } catch (er) { }
  if (tCount() === 2) { // pellizco
    var k = Object.keys(touches), a = touches[k[0]], b = touches[k[1]];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: cam.z, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
    ptr.down = false; ptr.pan = false; ptr.pend = null; return;
  }
  var p = tileFromEvent(e); U.hover = p;
  var hb = U.tool === 'hand' ? bldHit(e) : null; U.hoverB = hb; if (hb) p = { c: hb.c, r: hb.r };
  ptr.down = true; ptr.moved = false; ptr.last = p.c + ',' + p.r; ptr.pend = null; ptr.pan = false; ptr.acted = false;
  ptr.sx = e.clientX; ptr.sy = e.clientY; ptr.cx0 = cam.x; ptr.cy0 = cam.y;
  if (e.button === 1 || e.button === 2) { ptr.pan = true; return; }
  if (U.tool === 'place') return;
  if (TR.st === 'park' && Math.abs(p.c + .5 - TR.c) < 1.8 && p.r >= CFG.ROAD - 2 && p.r <= CFG.ROAD) { openPanel('orders'); ptr.down = false; return; }
  var did = toolAt(p.c, p.r, false);
  ptr.acted = !!did;
  if (!did) { var t = tileAt(p.c, p.r); if (U.tool === 'hand' && t && t.b) ptr.pend = t.b; }
  updateHud();
});
cv.addEventListener('pointermove', function (e) {
  if (!S) return;
  if (touches[e.pointerId]) touches[e.pointerId] = { x: e.clientX, y: e.clientY };
  if (pinch && tCount() >= 2) {
    var k = Object.keys(touches), a = touches[k[0]], b = touches[k[1]], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    var r0 = cv.getBoundingClientRect();
    zoomAt(pinch.z * d / pinch.d / cam.z, mx - r0.left, my - r0.top);
    cam.x -= (mx - pinch.mx) / cam.z; cam.y -= (my - pinch.my) / cam.z; pinch.mx = mx; pinch.my = my; clampCam(); return;
  }
  var p = tileFromEvent(e); U.hover = p;
  U.hoverB = U.tool === 'hand' && !ptr.down ? bldHit(e) : U.hoverB; cv.style.cursor = U.tool === 'place' ? 'copy' : U.hoverB ? 'pointer' : (U.tool === 'hand' ? 'grab' : 'pointer');
  if (!ptr.down) return;
  var dist = Math.hypot(e.clientX - ptr.sx, e.clientY - ptr.sy);
  // la mano arrastra el mapa si no empezó sobre algo que hacer
  if (!ptr.pan && dist > 8 && ((U.tool === 'hand' && !ptr.acted) || U.tool === 'place')) { ptr.pan = true; ptr.pend = null; }
  if (ptr.pan) { cam.x = ptr.cx0 - (e.clientX - ptr.sx) / cam.z; cam.y = ptr.cy0 - (e.clientY - ptr.sy) / cam.z; clampCam(); return; }
  var key = p.c + ',' + p.r; if (key === ptr.last) return;
  if (U.tool === 'place') return;
  ptr.last = key; ptr.moved = true; ptr.pend = null;
  toolAt(p.c, p.r, true);
});
function ptrUp(e) {
  delete touches[e.pointerId];
  if (pinch) { if (tCount() < 2) pinch = null; ptr.down = false; return; }
  var p = tileFromEvent(e);
  var tap = Math.hypot(e.clientX - ptr.sx, e.clientY - ptr.sy) < 10;
  if (U.tool === 'place' && U.place && !U.panel && U.started && ptr.down && tap) placeAt(p.c, p.r);
  else if (ptr.pend && !ptr.pan && !ptr.moved) { var b = bById(ptr.pend); if (b) openPanel('bld', b); }
  ptr.down = false; ptr.pend = null; ptr.pan = false;
}
cv.addEventListener('pointerup', ptrUp);
cv.addEventListener('pointercancel', function (e) { delete touches[e.pointerId]; pinch = null; ptr.down = false; ptr.pan = false; });
cv.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { U.hover = null; U.hoverB = null; } });
cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
cv.addEventListener('wheel', function (e) { e.preventDefault(); var r = cv.getBoundingClientRect(); zoomAt(Math.exp(-e.deltaY * .0015), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
function zoomBtn(f) { zoomAt(f, W / 2, HC); }
window.addEventListener('keydown', function (e) {
  if (!U.started) return;
  if (e.key === 'Escape') { if (U.panel) closePanel(); else if (U.tool === 'place') cancelPlace(); else setTool('hand'); return; }
  if (U.panel) return;
  var m = { '1': 'hand', '2': 'plow', '3': 'seed', '4': 'gravel' }[e.key]; if (m) { if (U.tool === 'place') cancelPlace(); setTool(m); }
  if (e.key === 'b' || e.key === 'B') openPanel('shop', 'prod');
  if (e.key === '+' || e.key === '=') zoomBtn(1.2);
  if (e.key === '-') zoomBtn(1 / 1.2);
  if (e.key === 'q' || e.key === 'Q') openPanel('quests');
  if (e.key === 'p' || e.key === 'P') openPanel('orders');
});
window.addEventListener('resize', layout);
function isIOS() { return /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
function standalone() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone; }
function canFull() { var d = document.documentElement; return !!(d.requestFullscreen || d.webkitRequestFullscreen) && !isIOS(); }
function goFull() { var d = document.documentElement; try { if (document.fullscreenElement) document.exitFullscreen(); else (d.requestFullscreen || d.webkitRequestFullscreen).call(d); if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () { }); } catch (e) { } }
// teclado: mover cámara con flechas o WASD
var KEYS = {};
window.addEventListener('keydown', function (e) { var k = e.key.toLowerCase(); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].indexOf(k) >= 0 && !U.panel && U.started) { KEYS[k] = 1; if (k.indexOf('arrow') === 0) e.preventDefault(); } });
window.addEventListener('keyup', function (e) { delete KEYS[e.key.toLowerCase()]; });
window.addEventListener('blur', function () { KEYS = {}; });
function keyPan(dt) { var v = 700 * dt / cam.z, dx = 0, dy = 0; if (KEYS.arrowleft || KEYS.a) dx -= v; if (KEYS.arrowright || KEYS.d) dx += v; if (KEYS.arrowup || KEYS.w) dy -= v; if (KEYS.arrowdown || KEYS.s) dy += v; if (dx || dy) { cam.x += dx; cam.y += dy; clampCam(); } }
// iPhone: evitar zoom de la página con dos dedos y doble toque
document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
window.addEventListener('pagehide', function () { save(); });
document.addEventListener('visibilitychange', function () { if (document.hidden) save(); });

/* ================= GUARDADO ================= */
function save() { if (!S || !U.started) return; try { localStorage.setItem(CFG.SAVE_KEY, JSON.stringify(S)); } catch (e) { } }
function load() {
  try { var j = localStorage.getItem(CFG.SAVE_KEY); if (!j) return null; var s = JSON.parse(j); return s && s.v === 2 ? s : null; } catch (e) { return null; }
}

/* ================= PANTALLAS ================= */
function showTitle() {
  U.started = false; $('title').classList.add('show'); $('game').classList.remove('show');
  var has2 = !!load();
  $('btnCont').style.display = has2 ? '' : 'none'; if (EMBED) $('btnAssets').style.display = 'none';
  $('btnNew').textContent = has2 ? 'Nueva partida' : '¡Jugar!';
  refreshIcons();
}
function startGame(fresh) {
  var sv = fresh ? null : load();
  if (sv) S = sv; else newGame();
  DECO = null; camInit = false;
  $('title').classList.remove('show'); $('assetsView').classList.remove('show'); $('game').classList.add('show');
  U.started = true; setTool('hand'); layout(); computeCov(); indexVal = computeIndex(); updateHud(); renderSeedBar();
  $('bSpeed').textContent = U.speed + '×';
  tutInit(); TRUCK_PARK = truckPark(); TR.c = TRUCK_PARK; TR.st = 'park'; TR.dir = 1;
  if (!sv) { save(); tutOffer(); banner(season().icon, 'Día 1 · ' + season().n, season().tip, season().color); }
  else { banner(season().icon, 'Día ' + S.day + ' · ' + season().n, '¡Bienvenido de vuelta!', season().color); if (!S.tut.intro) tutOffer(); }
  refreshIcons(); emit('start', { fresh: !sv, lvl: S.lvl });
}
function showAssets() {
  $('assetsView').classList.add('show');
  var cats = [], by = {};
  ASSETS.forEach(function (a) { if (!by[a.cat]) { by[a.cat] = []; cats.push(a.cat); } by[a.cat].push(a); });
  var nOk = ASSETS.filter(function (a) { return IMG[a.key].loaded; }).length;
  var h = '<div class="ah"><div><h1>Lista de imágenes</h1><p>Guarda cada PNG en la carpeta <code>assets/</code> con el nombre exacto y recarga. <b>' + nOk + ' de ' + ASSETS.length + '</b> imágenes reales cargadas; el resto usa el dibujo provisional.</p>' +
    '<p class="sub">Estilo común para todos los prompts: <i>' + STYLE + '</i>. Usa fondo transparente salvo en el terreno y las pantallas.</p></div>' +
    '<div class="row"><button data-csv>Descargar CSV</button><button class="ghost" onclick="location.reload()">Recargar</button><button class="ghost" data-backtitle>Volver</button></div></div>';
  cats.forEach(function (c) {
    h += '<h2>' + c + '</h2><div class="alist">';
    by[c].forEach(function (a) {
      var ok = IMG[a.key].loaded;
      h += '<div class="arow ' + (ok ? 'ok' : '') + '"><div class="thumb"><img src="' + src(a.key) + '"></div><div class="ainfo"><b>' + a.file + '</b> <span class="tag">' + a.w + '×' + a.h + ' px</span> <span class="tag p' + a.prio + '">' + a.prio + '</span> <span class="tag">' + (ok ? '✅ cargada' : '⬜ provisional') + '</span><p>' + a.desc + '</p><code>' + a.prompt + '</code></div><button class="sm ghost" data-copy="' + a.key + '">Copiar prompt</button></div>';
    });
    h += '</div>';
  });
  $('assetsView').innerHTML = h;
}
document.addEventListener('click', function (e) {
  var t = e.target.closest('button'); if (!t) return;
  if (t.dataset.copy) { var a = BYKEY[t.dataset.copy]; try { navigator.clipboard.writeText(a.prompt); t.textContent = '¡Copiado!'; } catch (er) { } }
  if (t.dataset.csv !== undefined) {
    var rows = [['archivo', 'ancho', 'alto', 'categoria', 'prioridad', 'descripcion', 'prompt']].concat(ASSETS.map(function (a) { return [a.file, a.w, a.h, a.cat, a.prio, a.desc, a.prompt]; }));
    var csv = rows.map(function (r) { return r.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(','); }).join('\n');
    var bl = new Blob(['﻿' + csv], { type: 'text/csv' }), u = URL.createObjectURL(bl), l = document.createElement('a'); l.href = u; l.download = 'assets_rancho_guardian.csv'; l.click();
  }
  if (t.dataset.backtitle !== undefined) { $('assetsView').classList.remove('show'); if (!U.started && !$('game').classList.contains('show')) showTitle(); else if (S) { $('game').classList.add('show'); U.started = true; } }
  if (t.id === 'btnCont') startGame(false);
  if (t.id === 'btnNew') { if (load()) { if (confirmNew()) startGame(true); } else startGame(true); }
  if (t.id === 'btnAssets') { $('title').classList.remove('show'); showAssets(); }
  if (t.id === 'btnHelp') { $('title').classList.remove('show'); startGame(false); U.panel = 'help'; $('ov').classList.add('show'); render_panel(); refreshIcons(); }
});
function confirmNew() { return window.confirm('¿Empezar una partida nueva? Se borrará el progreso guardado.'); }

/* ================= BUCLE ================= */
var last = performance.now();
function frame(now) {
  var dt = Math.min(.1, (now - last) / 1000); last = now; tNow += dt;
  if (S && U.started && !U.panel && !TUT.pause) {
    var steps = U.speed;
    for (var i = 0; i < steps; i++) update(dt);
  }
  FX.forEach(function (f) { f.y -= 60 * dt; f.life -= dt; }); FX = FX.filter(function (f) { return f.life > 0; });
  PART.forEach(function (p) { p.x += p.vx * dt; p.y += p.vy * dt; if (p.g) p.vy += p.g * dt; if (p.k === 'smoke') p.s += dt * 10; p.life -= dt; }); PART = PART.filter(function (p) { return p.life > 0; });
  if (PART.length > 400) PART.splice(0, PART.length - 400);
  if (shake > 0) shake -= dt;
  keyPan(dt);
  if (S && U.started) tutFrame(dt);
  if ($('game').classList.contains('show')) { render(); if (S) drawCorners(); }
  requestAnimationFrame(frame);
}


/* ================= RECORRIDO GUIADO ================= */
var TUT = { steps: null, i: 0, name: '', pause: false, base: {}, q: [], wait: 0, go: null };
var TOUCH = window.matchMedia && matchMedia('(pointer:coarse)').matches;
function tutInit() {
  if (!S.tut) S.tut = { seen: {}, pend: [], intro: S.story > 0 ? 1 : 0 };
  if (!$('tut')) {
    var d = document.createElement('div'); d.id = 'tut';
    d.innerHTML = '<div id="tutHole"></div><div id="tutArrow"></div><div id="tutCard" class="box" role="dialog" aria-live="polite"></div>';
    document.body.appendChild(d);
    $('tutCard').addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t) return;
      if (t.dataset.tnext !== undefined) tutNext();
      if (t.dataset.tskip !== undefined) tutEnd(true);
    });
  }
}
function soilCount() { var n = 0; for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) if (S.grid[r][c].g === 'soil') n++; return n; }
function firstB(type) { return S.blds.filter(function (b) { return b.type === type && !b.ruin; }).slice(-1)[0]; }
function boxB(type, up) { return function () { var b = firstB(type); if (!b) return null; var d = BUILDINGS[b.type]; return { c: b.c, r: b.r, w: d.w, h: d.h, up: up || (d.w > 1 ? 150 : 90) }; }; }
function fieldBox() { var mc = 99, mr = 99, xc = -1, xr = -1; for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) { var t = S.grid[r][c]; if (t.g === 'soil' && owned(c, r)) { mc = Math.min(mc, c); mr = Math.min(mr, r); xc = Math.max(xc, c); xr = Math.max(xr, r); } } return xc < 0 ? null : { c: mc, r: mr, w: xc - mc + 1, h: xr - mr + 1, up: 30 }; }
function cropBox(ready) { var o = null; for (var r = 0; r < ROWS && !o; r++) for (var c = 0; c < COLS && !o; c++) { var t = S.grid[r][c]; if (t.crop && (!ready || cropStage(t.crop) === 3)) o = { c: c, r: r, w: 1, h: 1, up: 50 }; } return o; }
function weedBox() { var best = null, bd = 1e9; for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) { var t = S.grid[r][c]; if (t.weed && owned(c, r)) { var d = Math.abs(c - 15) + Math.abs(r - 10); if (d < bd) { bd = d; best = { c: c, r: r, w: 1, h: 1, up: 40 }; } } } return best; }
function signBox() { var P = CFG.PARCEL; for (var py = 0; py < ROWS / P; py++) for (var px = 0; px < COLS / P; px++) if (parcelBuyable(px, py)) return { c: px * P + 2, r: py * P + 2, w: 2, h: 2, up: 120 }; return null; }
function truckBox() { return TR.st === 'away' ? null : { c: TR.c - 1.2, r: CFG.ROAD, w: 2.4, h: 1, up: 120 }; }
function hzBox() { for (var i = 0; i < S.hz.length; i++) if (S.hz[i].seen) { var b = bById(S.hz[i].b); if (b) { var d = BUILDINGS[b.type]; return { c: b.c, r: b.r, w: d.w, h: d.h, up: 170 }; } } return null; }
function fireBox() { var f = firesList().filter(function (x) { return owned(x.x, x.y); })[0]; return f ? { c: f.x, r: f.y, w: 1, h: 1, up: 70 } : null; }
function navTxt() { return TOUCH ? 'Arrastra con un dedo para moverte por el mapa y pellizca con dos dedos (o usa + y −) para acercar o alejar.' : 'Arrastra con el mouse para moverte (o usa las flechas / WASD) y usa la rueda o los botones + y − para el zoom.'; }

function startTour(name, steps, pause) {
  if (TUT.steps) { if (TUT.name !== name && !TUT.q.some(function (q) { return q.name === name; })) TUT.q.push({ name: name, steps: steps, pause: pause }); return; }
  tutInit(); TUT.steps = steps; TUT.i = -1; TUT.name = name; TUT.pause = !!pause; $('tut').classList.add('on'); tutNext();
}
function tutEnd(skipped) {
  if (!TUT.steps) return;
  var nm = TUT.name; TUT.steps = null; TUT.pause = false; TUT.go = null;
  $('tut').classList.remove('on'); document.querySelectorAll('.tutOn').forEach(function (e) { e.classList.remove('tutOn'); });
  if (nm === 'intro') { S.tut.intro = 1; save(); if (!skipped) { addCoins(50); addXp(10); toast(ic('ui_quest') + ' <b>¡Recorrido completado!</b> +50 monedas y +10 XP', 'good'); } }
  if (TUT.q.length) { var n = TUT.q.shift(); setTimeout(function () { startTour(n.name, n.steps, n.pause); }, 400); }
}
function tutNext() {
  if (!TUT.steps) return;
  do { TUT.i++; } while (TUT.i < TUT.steps.length && TUT.steps[TUT.i].cond && !TUT.steps[TUT.i].cond());
  if (TUT.i >= TUT.steps.length) return tutEnd(false);
  var st = TUT.steps[TUT.i]; TUT.wait = 0;
  TUT.base = { soil: soilCount(), plant: stat('plant'), harvest: stat('harvest'), weeds: stat('weeds'), coins: S.coins, hz: stat('hazards'), fires: stat('firesOut'), orders: stat('orders') };
  if (st.enter) st.enter();
  if (st.world) { var bx = st.world(); if (bx) { var cxw = wx(bx.c + bx.w / 2, bx.r + bx.h / 2), cyw = wy(bx.c + bx.w / 2, bx.r + bx.h / 2) - (bx.up || 0) / 2; TUT.go = { x: cxw, y: cyw, z: Math.max(cam.z, cam.fit * (st.zoom || 1.8)) }; } }
  else TUT.go = null;
  var npc = NPCS[st.npc || 'ramon'];
  var real = TUT.steps.filter(function (s) { return !s.cond || s.cond(); }).length, pos = TUT.steps.slice(0, TUT.i + 1).filter(function (s) { return !s.cond || s.cond(); }).length;
  $('tutCard').innerHTML = ic(npc.icon, 'pt') + '<div class="tc"><small class="who">' + npc.n + (real > 1 ? ' · ' + pos + ' de ' + real : '') + '</small><b>' + st.t + '</b><p>' + st.d + '</p>' +
    '<div class="row">' + (st.wait ? '<span class="tdo">👉 ' + (st.doTxt || 'Hazlo para continuar') + '</span>' + (st.optional ? '<button class="sm ghost" data-tnext>Saltar paso</button>' : '') : '<button class="sm go" data-tnext>' + (TUT.i === TUT.steps.length - 1 ? '¡Listo!' : 'Siguiente') + '</button>') +
    '<button class="sm ghost" data-tskip>' + (TUT.name === 'intro' ? 'Saltar recorrido' : 'Cerrar') + '</button></div></div>';
  refreshIcons(); snd('click');
}
function tutRect(st) {
  if (st.el) {
    var e = typeof st.el === 'function' ? st.el() : document.querySelector(st.el);
    if (e) { var r = e.getBoundingClientRect(); if (r.width > 0 && r.height > 0) return { x: r.left, y: r.top, w: r.width, h: r.height, e: e }; }
    return null;
  }
  if (st.world) {
    var b = st.world(); if (!b) return null;
    var pts = [[b.c, b.r], [b.c + b.w, b.r], [b.c, b.r + b.h], [b.c + b.w, b.r + b.h]], x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    pts.forEach(function (p) { var sx = (wx(p[0], p[1]) - cam.x) * cam.z + W / 2, sy = (wy(p[0], p[1]) - cam.y) * cam.z + HC; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); });
    y0 -= (b.up || 0) * cam.z;
    return { x: x0 - 8, y: y0 - 8, w: x1 - x0 + 16, h: y1 - y0 + 16 };
  }
  return null;
}
function tutFrame(dt) {
  if (!TUT.steps) { tutAuto(); return; }
  var st = TUT.steps[TUT.i]; if (!st) return;
  if (st.wait && U.panel === 'modal' && st.wait()) { TUT.wait += dt; if (TUT.wait > .35) tutNext(); return; }
  $('tut').classList.toggle('on', U.panel !== 'modal'); if (U.panel === 'modal') return;
  if (TUT.go && !ptr.down) { var k = Math.min(1, dt * 4); cam.x += (TUT.go.x - cam.x) * k; cam.y += (TUT.go.y - cam.y) * k; cam.z += (TUT.go.z - cam.z) * k; clampCam(); if (Math.abs(TUT.go.x - cam.x) < 2 && Math.abs(TUT.go.y - cam.y) < 2) TUT.go = null; }
  var r = tutRect(st), hole = $('tutHole'), ar = $('tutArrow'), card = $('tutCard');
  document.querySelectorAll('.tutOn').forEach(function (e) { if (!r || e !== r.e) e.classList.remove('tutOn'); });
  if (r) {
    if (r.e) { r.e.classList.add('tutOn'); if ((r.y + r.h > H - 10 || r.y < 0) && TUT.scrolled !== TUT.i) { TUT.scrolled = TUT.i; try { r.e.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (er) { } } }
    hole.style.cssText = 'left:' + (r.x - 6) + 'px;top:' + (r.y - 6) + 'px;width:' + (r.w + 12) + 'px;height:' + (r.h + 12) + 'px';
    var below = r.y + r.h / 2 < H * .5;
    ar.className = below ? 'up' : 'down'; ar.style.display = 'block';
    ar.style.left = (r.x + r.w / 2 - 14) + 'px'; ar.style.top = (below ? r.y + r.h + 14 : r.y - 42) + 'px';
    card.className = 'box ' + (H < 560 ? 'side ' + (r.x + r.w / 2 > W / 2 ? 'l' : 'r') : below ? 'bot' : 'top');
  } else {
    hole.style.cssText = 'left:50%;top:40%;width:0;height:0'; ar.style.display = 'none'; card.className = 'box mid';
  }
  // en el recorrido el fondo sólo se oscurece si hay algo que señalar
  hole.classList.toggle('dim', !!r && !st.noDim);
  if (st.wait) { if (st.wait()) { TUT.wait += dt; if (TUT.wait > .35) tutNext(); } }
}
/* ---------- Recorrido de inicio ---------- */
function introSteps() {
  return [
    { t: '¡Bienvenido a Rancho Guardián!', d: 'Soy Ramón. Te voy a mostrar todo lo que hay en la pantalla y cómo se juega. El tiempo se detiene mientras te explico. Puedes saltar el recorrido cuando quieras y repetirlo desde el Menú.' },
    { el: '#lvlChip', t: 'Tu nivel', d: 'Ganas experiencia (XP) cosechando, cumpliendo misiones y protegiendo la granja. Cada nivel desbloquea cultivos, edificios, mejoras y terrenos nuevos.' },
    { el: function () { return $('hCoins').closest('.chip'); }, t: 'Monedas', d: 'Con monedas aras, siembras, construyes, compras mejoras y terreno. Las ganas vendiendo tu cosecha y entregando pedidos.' },
    { el: '#waterChip', t: 'Agua', d: 'Sirve para apagar fuegos: con la Mano tocas el fuego y gastas agua. El pozo la recarga poco a poco y los tanques aumentan el máximo.' },
    { el: function () { return $('hIdx').closest('.chip'); }, t: 'Índice de seguridad', d: 'Mide qué tan preparada está tu granja contra incendios: sensores, agua, cortafuegos, poca maleza y mejoras lo suben. Con 70 o más los pedidos pagan 10% extra.' },
    { el: '#dayChip', t: 'Día y temporada', d: 'Cada día dura poco más de un minuto. Las temporadas cambian: en la seca y la crítica hay muchos más incendios. La flecha indica hacia dónde sopla el viento: el fuego se extiende hacia allá.' },
    { el: '#bSpeed', t: 'Velocidad', d: 'Acelera el tiempo a 2× o 3× cuando esperas que crezcan los cultivos.' },
    { el: '#tracker', t: 'Misión principal', d: 'Aquí ves tu misión actual de la historia. Cuando la completes, brilla: tócala para reclamar el premio.' },
    { world: boxB('casa'), t: 'Tu casa', d: 'La cocina de leña y los cables pueden causar incendios. Si ves un aviso encima, tócalo para atenderlo.' },
    { world: boxB('granero'), t: 'El granero', d: 'Aquí se guarda lo que cosechas. Tiene un límite de espacio que puedes ampliar con mejoras.' },
    { world: boxB('pozo'), t: 'El pozo', d: 'Recarga tu agua. Con la mejora "Bomba del pozo" se recarga el doble de rápido.' },
    { world: boxB('basurero'), t: 'El basurero', d: 'A veces alguien quiere quemar la basura: ¡es una de las causas más comunes de incendios! Con la mejora Compostera casi desaparece ese peligro.' },
    { world: boxB('cobertizo'), t: 'El cobertizo del tractor', d: 'Guarda el tractor y el combustible. Ojo con las fugas.' },
    { world: truckBox, t: 'El camión de pedidos', d: 'Se estaciona en el camino. Cuando tiene una moneda encima es porque puedes entregar un pedido: tócalo. Al entregar, se va y vuelve con un pedido nuevo.' },
    { world: signBox, cond: signBox, zoom: 1.4, t: 'Terrenos en venta', d: 'El pasto oscuro con árboles todavía no es tuyo. Los carteles muestran el nivel y las monedas que necesitas para comprar esa parcela y agrandar tu granja.' },
    { el: '#zoom', t: 'Moverte por el mapa', d: navTxt() },
    // práctica
    { el: '[data-tool="plow"]', t: 'Herramienta Arar', d: 'Primero hay que preparar la tierra. Toca el botón Arar (cuesta 2 monedas por casilla).', wait: function () { return U.tool === 'plow'; }, doTxt: 'Toca Arar' },
    { world: fieldBox, noDim: true, t: 'Ara una casilla', d: 'Toca una casilla de pasto verde de tu terreno, junto a la tierra café, para ararla.', wait: function () { return soilCount() > TUT.base.soil; }, doTxt: 'Ara 1 casilla de pasto', optional: true },
    { el: '#tSeed', t: 'Sembrar', d: 'Ahora toca Sembrar. Abajo aparecen las semillas que tienes desbloqueadas.', wait: function () { return U.tool === 'seed'; }, doTxt: 'Toca Sembrar' },
    { el: '#seedBar', t: 'Elige la semilla', d: 'Cada semilla dice su precio y cuánto tarda en crecer. El trigo es barato y rápido. Ya está seleccionado.' },
    { world: fieldBox, noDim: true, t: 'Siembra', d: 'Toca casillas de tierra arada para sembrar trigo. Puedes arrastrar el dedo para sembrar varias seguidas.', wait: function () { return stat('plant') > TUT.base.plant; }, doTxt: 'Siembra 1 casilla', optional: true },
    { world: function () { return cropBox(false); }, cond: function () { return cropBox(false); }, t: 'Creciendo…', d: 'El trigo tarda 20 segundos. Para el recorrido lo hago crecer al instante. Cuando está dorado y listo, se cosecha.', enter: function () { for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) { var t = S.grid[r][c]; if (t.crop) t.crop.t = CROPS[t.crop.id].t; } } },
    { el: '[data-tool="hand"]', t: 'La Mano', d: 'La Mano sirve para casi todo: cosechar, quitar maleza, atender peligros, apagar fuego y abrir edificios. Tócala.', wait: function () { return U.tool === 'hand'; }, doTxt: 'Toca Mano' },
    { world: function () { return cropBox(true); }, cond: function () { return cropBox(true); }, noDim: true, t: 'Cosecha', d: 'Toca el trigo dorado para cosecharlo (también puedes arrastrar).', wait: function () { return stat('harvest') > TUT.base.harvest; }, doTxt: 'Cosecha', optional: true },
    { el: '#bBarn', t: 'Granero', d: 'Tócalo para ver lo que tienes guardado.', wait: function () { return U.panel === 'barn'; }, doTxt: 'Abre el granero' },
    { el: function () { return document.querySelector('#panel [data-sell]') || $('panel'); }, t: 'Vender', d: 'Desde aquí vendes tus productos al mercado. Pero ojo: el camión de pedidos paga más. Guarda lo que pidan los pedidos.', noDim: true },
    { el: '#bOrders', t: 'Pedidos', d: 'Aquí ves lo que pide el camión. Cuando tienes todo, tocas "Entregar" y ganas monedas y XP.', enter: function () { if (U.panel) closePanel(); }, wait: function () { return U.panel === 'orders'; }, doTxt: 'Abre Pedidos' },
    { el: function () { return document.querySelector('#panel .card') || $('panel'); }, t: 'Los pedidos', d: 'Cada tarjeta muestra lo que necesitas (verde = ya lo tienes) y cuánto pagan. Si un pedido no te conviene, lo descartas y llega otro.' },
    { el: '#bQuest', t: 'Misiones', d: 'Aquí está la historia y las misiones secundarias de los vecinos, con sus premios.', enter: function () { if (U.panel) closePanel(); } },
    { el: '#bUp', t: 'Mejoras', d: 'Mejoras permanentes: compostera, revisión eléctrica, bomba del pozo, granero más grande… Muchas reducen los peligros de incendio.' },
    { el: '#bCal', t: 'Pronóstico Flarelet', d: 'Te dice qué días vienen calor, viento o lluvia y cuándo llega la temporada crítica. ¡Prepárate antes!' },
    { el: '#bAch', t: 'Logros', d: 'Retos especiales para coleccionar.' },
    { el: '#bMenu', t: 'Menú', d: 'Velocidad, sonido, texto grande, modo ligero, guardar y este recorrido para repetirlo.' },
    { world: weedBox, cond: weedBox, t: 'Maleza seca', d: 'Esta maleza es combustible: el fuego se propaga por ella. Tócala con la Mano para limpiarla y ganar XP.', wait: function () { return stat('weeds') > TUT.base.weeds; }, doTxt: 'Limpia la maleza', optional: true, noDim: true },
    { el: '#tGravel', npc: 'tomas', t: 'Cortafuego', d: 'Soy Tomás, de la brigada. Con esta herramienta pones grava: el fuego no puede pasar por ahí. Haz franjas entre el bosque y tus edificios.' },
    { npc: 'tomas', t: 'Peligros y fuego', d: 'Cuando aparezca un aviso sobre un edificio (humo, chispas, fugas), tócalo con la Mano antes de que se prenda. Si hay fuego, tócalo para apagarlo con agua. Te avisaré la primera vez que pase.' },
    { el: '#tBuild', npc: 'lia', t: 'La Tienda', d: 'Soy Lía, de Flarelet. En la Tienda compras edificios de producción y de seguridad. Tócala.', wait: function () { return U.panel === 'shop'; }, doTxt: 'Abre la Tienda' },
    { el: '[data-shop="seg"]', npc: 'lia', t: 'Pestaña Seguridad', d: 'Aquí están los equipos contra incendios. Toca "Seguridad".', wait: function () { return U.panel === 'shop' && U.arg === 'seg'; }, doTxt: 'Toca Seguridad' },
    { el: '[data-buy="tanque"]', npc: 'lia', cond: function () { return S.coins >= BUILDINGS.tanque.cost; }, t: 'Compra un tanque de agua', d: 'Cuesta ' + BUILDINGS.tanque.cost + ' monedas y te da +30 de agua para apagar fuegos. Tócalo.', wait: function () { return U.tool === 'place'; }, doTxt: 'Compra el tanque' },
    { npc: 'lia', cond: function () { return U.tool === 'place'; }, t: 'Colócalo', d: 'Toca una casilla libre de tu terreno (por ejemplo, junto al granero) para colocarlo. Si te equivocas, luego puedes moverlo tocándolo.', wait: function () { return U.tool !== 'place'; }, doTxt: 'Coloca el tanque' },
    { world: boxB('tanque'), cond: function () { return countB('tanque') > 0; }, npc: 'lia', t: '¡Muy bien!', d: 'Ahora tienes más agua. Así funcionan todos los edificios: Tienda → elegir → tocar una casilla libre.' },
    { enter: function () { if (U.panel) closePanel(); }, t: '¡Listo para jugar!', d: 'Sigue la misión principal (arriba a la izquierda). Cada vez que subas de nivel te mostraré lo nuevo que desbloqueaste y, si te alcanza el dinero, te llevo a comprarlo y te explico cómo usarlo. ¡Suerte, guardián!' }
  ];
}
/* ---------- Tutoriales de lo que se desbloquea ---------- */
var BUSE = {
  tanque: 'Sube tu agua máxima en 30. Con más agua puedes apagar más fuegos seguidos.',
  sensor: 'Vigila un radio de 3 casillas: los peligros aparecen marcados apenas empiezan y tienes más tiempo para atenderlos. Ponlo cerca de la casa, el granero y el cobertizo.',
  extintor: 'Si hay fuego a 2 casillas o menos, con un toque se apaga sin gastar agua. Ponlo entre tus edificios.',
  aspersor: 'Apaga solo los fuegos que estén a 2 casillas, usando agua de tu reserva.',
  brigada: 'Los brigadistas atienden un peligro cada 25 segundos y ayudan a combatir el fuego en toda la granja.'
};
function itemTour(p) {
  var npc = p.k === 'b' && BUILDINGS[p.id].cat === 'seg' ? 'lia' : p.k === 'u' && /Prevenci/.test((UPGRADES.filter(function (u) { return u.id === p.id; })[0] || {}).cat || '') ? 'tomas' : 'ramon';
  if (p.k === 'c') {
    var c = CROPS[p.id];
    return [
      { npc: npc, t: '¡Nueva semilla: ' + c.n + '!', d: 'Tarda ' + c.t + ' s en crecer, la semilla cuesta ' + c.seed + ' y se vende a ' + c.sell + ' monedas. Te muestro dónde está.' },
      { el: '#tSeed', npc: npc, t: 'Sembrar', d: 'Toca Sembrar.', wait: function () { return U.tool === 'seed'; }, doTxt: 'Toca Sembrar' },
      { el: '[data-seed="' + p.id + '"]', npc: npc, t: c.n, d: 'Elige ' + c.n + ' y luego toca tierra arada para sembrarla.', wait: function () { return U.seed === p.id; }, doTxt: 'Elige ' + c.n }
    ];
  }
  if (p.k === 'land') {
    return [{ world: signBox, cond: signBox, zoom: 1.4, npc: 'ramon', t: '¡Ya puedes comprar terreno!', d: 'Toca un cartel "EN VENTA" junto a tu granja para comprar esa parcela. Cada compra cuesta un poco más y pide más nivel. Más terreno = más espacio para cultivar y construir.' }];
  }
  if (p.k === 'u') {
    var u = UPGRADES.filter(function (x) { return x.id === p.id; })[0], can = S.coins >= u.cost;
    var st = [{ npc: npc, t: '¡Nueva mejora: ' + u.n + '!', d: u.d + (can ? ' Te alcanza el dinero: vamos a instalarla.' : ' Cuesta ' + u.cost + ' monedas. Te muestro dónde está y te aviso cuando te alcance.') },
      { el: '#bUp', npc: npc, t: 'Mejoras', d: 'Toca Mejoras.', wait: function () { return U.panel === 'up'; }, doTxt: 'Abre Mejoras' },
      { el: '[data-up="' + u.id + '"]', npc: npc, t: u.n, d: can ? 'Toca el botón con el precio para instalarla.' : 'Aquí está. Cuando tengas ' + u.cost + ' monedas, tócala.', wait: can ? function () { return !!S.up[u.id]; } : null, doTxt: 'Instálala', optional: true }];
    if (can) st.push({ npc: npc, enter: function () { if (U.panel) closePanel(); }, t: '¡Instalada!', d: u.d });
    return st;
  }
  var b = BUILDINGS[p.id], can2 = S.coins >= b.cost, base = countB(p.id);
  var s2 = [{ npc: npc, t: '¡Nuevo edificio: ' + b.n + '!', d: b.d + (can2 ? ' Te alcanza el dinero: vamos a comprarlo.' : ' Cuesta ' + b.cost + ' monedas. Te muestro dónde está y te aviso cuando te alcance.') },
    { el: '#tBuild', npc: npc, t: 'Tienda', d: 'Toca la Tienda.', wait: function () { return U.panel === 'shop'; }, doTxt: 'Abre la Tienda' },
    { el: '[data-shop="' + b.cat + '"]', npc: npc, cond: function () { return U.arg !== b.cat; }, t: b.cat === 'seg' ? 'Seguridad' : 'Producción', d: 'Toca esta pestaña.', wait: function () { return U.panel === 'shop' && U.arg === b.cat; }, doTxt: 'Toca la pestaña' },
    { el: can2 ? '[data-buy="' + p.id + '"]' : function () { var e = document.querySelector('[data-buy="' + p.id + '"]'); return e ? e.closest('.card') : null; }, npc: npc, t: b.n, d: can2 ? 'Cuesta ' + b.cost + ' monedas. Toca el precio para comprarlo.' : 'Aquí está. Cuando tengas ' + b.cost + ' monedas, lo compras aquí.', wait: can2 ? function () { return U.tool === 'place'; } : null, doTxt: 'Cómpralo' }];
  if (!can2) { s2.push({ npc: npc, enter: function () { if (U.panel) closePanel(); }, t: 'Te aviso', d: 'Junta monedas cosechando y entregando pedidos. Cuando te alcance, te traigo de nuevo para comprarlo.' }); return s2; }
  s2.push({ npc: npc, cond: function () { return U.tool === 'place'; }, t: 'Colócalo', d: 'Toca un espacio libre en tu terreno' + (b.w > 1 ? ' (ocupa 2×2 casillas)' : '') + '. Los sensores y extintores funcionan mejor cerca de tus edificios.', wait: function () { return countB(p.id) > base || U.tool !== 'place'; }, doTxt: 'Colócalo' });
  if (b.prod) {
    var req = Object.keys(b.prod.in).map(function (i) { return b.prod.in[i] + ' ' + ITEMS[i].n.toLowerCase(); }).join(' + ');
    s2.push({ world: boxB(p.id), cond: function () { return countB(p.id) > base; }, npc: npc, t: 'Cómo se usa', d: 'Tócalo para abrirlo.', wait: function () { return U.panel === 'bld' && U.arg && U.arg.type === p.id; }, doTxt: 'Abre el edificio', optional: true, noDim: true });
    s2.push({ el: '[data-feed]', cond: function () { return U.panel === 'bld'; }, npc: npc, t: 'Producir', d: 'Usa ' + req + ' para hacer ' + ITEMS[b.prod.out].n.toLowerCase() + ' en ' + b.prod.t + ' s. Puedes poner hasta ' + b.prod.slots + ' en cola. Si el botón está gris, te faltan ingredientes en el granero.' });
    s2.push({ npc: npc, enter: function () { if (U.panel) closePanel(); }, t: 'Recoger', d: 'Cuando esté listo verás un ícono encima del edificio: tócalo para recoger. ' + ITEMS[b.prod.out].n + ' se vende a ' + ITEMS[b.prod.out].sell + ' monedas o sirve para pedidos y recetas.' });
  } else s2.push({ world: boxB(p.id), cond: function () { return countB(p.id) > base; }, npc: npc, t: 'Cómo funciona', d: BUSE[p.id] || b.d });
  return s2;
}
function queueUnlocks(lvl) {
  var P = S.tut.pend;
  for (var k in CROPS) if (CROPS[k].lvl === lvl) P.push({ k: 'c', id: k });
  for (k in BUILDINGS) if (BUILDINGS[k].shop && BUILDINGS[k].lvl === lvl) P.push({ k: 'b', id: k });
  UPGRADES.forEach(function (u) { if (u.lvl === lvl) P.push({ k: 'u', id: u.id }); });
  if (lvl === 2) P.push({ k: 'land', id: 'land' });
}
function costOf(p) { return p.k === 'b' ? BUILDINGS[p.id].cost : p.k === 'u' ? (UPGRADES.filter(function (u) { return u.id === p.id; })[0] || {}).cost || 0 : 0; }
var tutCd = 0;
function tutAuto() {
  // lanza tutoriales pendientes cuando no hay nada abierto
  if (!S || !U.started || U.panel || U.tool === 'place' || !S.tut || !S.tut.intro) return;
  tutCd -= 1 / 60; if (tutCd > 0) return;
  // primera vez: peligro y fuego (señalados en el mapa)
  if (!S.tut.seen.hz && hzBox()) { S.tut.seen.hz = 1; tutCd = 2; return startTour('hz', [{ world: hzBox, npc: 'tomas', t: '¡Peligro de incendio!', d: 'Ese aviso sobre el edificio es un peligro. Tócalo con la Mano para atenderlo antes de que se convierta en fuego.', enter: function () { setTool('hand'); }, wait: function () { return !hzBox(); }, doTxt: 'Toca el aviso', noDim: true }]); }
  if (!S.tut.seen.fire && fireBox()) { S.tut.seen.fire = 1; tutCd = 2; return startTour('fire', [{ world: fireBox, npc: 'tomas', t: '¡Fuego!', d: 'Toca el fuego con la Mano para echarle agua. Si se extiende, empieza por los bordes que van hacia tus edificios. El viento lo empuja en la dirección de la flecha.', enter: function () { setTool('hand'); }, wait: function () { return !fireBox(); }, doTxt: 'Apaga el fuego', noDim: true, optional: true }]); }
  var P = S.tut.pend; if (!P.length) return;
  for (var i = 0; i < P.length; i++) {
    var p = P[i], cost = costOf(p);
    if (p.k === 'b' && countB(p.id) > 0 || p.k === 'u' && S.up[p.id]) { P.splice(i, 1); i--; continue; }
    if (!p.told || S.coins >= cost) { P.splice(i, 1); if (S.coins < cost) { p.told = 1; P.push(p); } tutCd = 3; return startTour('it_' + p.k + p.id, itemTour(p)); }
  }
}
function tutOffer() {
  queueModal('<div class="dlg">' + ic(NPCS.ramon.icon, 'pt xl') + '<div><small class="who">' + NPCS.ramon.n + ' · ' + NPCS.ramon.role + '</small><h2>¿Te muestro el rancho?</h2><p>Te enseño en 3 minutos dónde está todo y cómo se juega: arar, sembrar, cosechar, vender, pedidos, tienda, peligros y fuego. Al terminar ganas 50 monedas.</p><div class="row"><button class="go" data-tutyes>Sí, muéstrame todo</button><button class="ghost" data-tutno>Ya sé jugar</button></div></div></div>');
}

/* ================= INICIO ================= */
try { soundOn = localStorage.getItem('rg_sound') !== '0'; } catch (e) { }
applyOpts();
if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) navigator.serviceWorker.register('sw.js').catch(function () { });
initAssets();
showTitle();
emit('ready', { version: 3 });
setTimeout(function () { var h = $('help'); }, 0);
requestAnimationFrame(frame);
window.RG = { get S() { return S; }, cam: cam, wx: wx, wy: wy, toWorld: toWorld, zoomBtn: zoomBtn, get HC() { return HC; }, U: U, startGame: startGame, update: update, render: render, openPanel: openPanel, IMG: IMG, TUT: TUT, toolAt: toolAt, setTool: setTool, soilCount: soilCount, TR: TR, addXp: addXp, introSteps: introSteps, itemTour: itemTour, tipModal: tipModal, dialog: dialog, showCert: showCert, levelUp: levelUp, toast: toast, banner: banner, closePanel: closePanel, render_panel: render_panel, queueUnlocks: queueUnlocks };
})();

/* ===== Modo admin (solo consola F12, no aparece en el juego) ===== */
(function () {
  var inf = null;
  function ok() { if (!RG.S) { console.warn('Primero empieza o carga una partida.'); return false; } return true; }
  function done(m) { try { localStorage.setItem(CFG.SAVE_KEY, JSON.stringify(RG.S)); } catch (e) { } console.log('%c[admin] ' + m, 'color:#2a2'); return m; }
  window.admin = {
    ayuda: function () { console.log('admin.dinero(n)  admin.nivel(n)  admin.xp(n)  admin.agua()  admin.terreno()  admin.mejoras()  admin.granero()  admin.todo()  admin.infinito()  admin.dia(n)'); },
    dinero: function (n) { if (!ok()) return; RG.S.coins += (n || 100000); return done('Monedas: ' + RG.S.coins); },
    nivel: function (n) { if (!ok()) return; RG.S.lvl = n || 30; RG.S.xp = 0; return done('Nivel ' + RG.S.lvl); },
    xp: function (n) { if (!ok()) return; RG.S.xp += (n || 100); return done('XP +' + (n || 100) + ' (sube de nivel con la animación normal)'); },
    agua: function () { if (!ok()) return; RG.S.water = 9999; return done('Agua llena'); },
    terreno: function () { if (!ok()) return; var P = CFG.PARCEL; for (var x = 0; x < CFG.COLS / P; x++) for (var y = 0; y < CFG.ROWS / P; y++) RG.S.land[x + ',' + y] = 1; return done('Todo el terreno comprado'); },
    mejoras: function () { if (!ok()) return; UPGRADES.forEach(function (u) { RG.S.up[u.id] = 1; }); return done('Todas las mejoras instaladas'); },
    granero: function () { if (!ok()) return; for (var k in ITEMS) RG.S.inv[k] = (RG.S.inv[k] || 0) + 20; return done('20 de cada producto al granero'); },
    dia: function (n) { if (!ok()) return; RG.S.day = n || RG.S.day + 1; return done('Día ' + RG.S.day); },
    todo: function () { if (!ok()) return; this.nivel(30); this.dinero(999999); this.agua(); this.terreno(); this.mejoras(); this.granero(); return done('Juego desbloqueado al 100%'); },
    infinito: function () { if (!ok()) return; if (inf) { clearInterval(inf); inf = null; return done('Dinero y agua infinitos: APAGADO'); } inf = setInterval(function () { if (RG.S) { RG.S.coins = Math.max(RG.S.coins, 999999); RG.S.water = Math.max(RG.S.water, 9999); } }, 250); return done('Dinero y agua infinitos: ENCENDIDO (vuelve a llamarlo para apagar)'); }
  };
})();
