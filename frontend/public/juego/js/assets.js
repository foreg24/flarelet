/* =========================================================
   Assets: cada imagen tiene un placeholder dibujado por código.
   Si existe assets/<archivo>.png, se usa esa imagen en su lugar.
   ========================================================= */
var STYLE = '2D casual mobile farm game art, cozy cartoon style, 3/4 top-down view, soft dark-brown outlines, warm saturated colors, soft cel shading, no text';
var TRANSP = ', isolated on a fully transparent background (PNG)';

var ASSETS = [];   // {key,file,w,h,cat,prio,desc,prompt,paint}
function A(key, w, h, cat, prio, desc, prompt, paint) {
  ASSETS.push({ key: key, file: key + '.png', w: w, h: h, cat: cat, prio: prio, desc: desc, prompt: prompt, paint: paint });
}

/* ---------- utilidades de dibujo ---------- */
function rng(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 10000) / 10000; }; }
function hashStr(t) { var h = 2166136261; for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function emo(c, e, x, y, s) { c.save(); c.font = s + 'px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e, x, y); c.restore(); }
var INK = '#3a2218';
function outline(c, w) { c.lineWidth = w || 4; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); }
function speckle(c, w, h, col, n, sz, seed) { var r = rng(seed); c.fillStyle = col; for (var i = 0; i < n; i++) { c.beginPath(); c.ellipse(r() * w, r() * h, sz * (0.5 + r()), sz * 0.6 * (0.5 + r()), r() * 3, 0, 7); c.fill(); } }

function tilePaint(base, dots, dots2, extra) {
  return function (c, w, h, key) {
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    speckle(c, w, h, dots, 26, 6, hashStr(key));
    if (dots2) speckle(c, w, h, dots2, 14, 4, hashStr(key) + 7);
    if (extra) extra(c, w, h);
  };
}
function cropPaint(id, stage) {
  return function (c, w, h) {
    var cr = CROPS[id], col = cr.color;
    var em = { trigo: '🌾', zanahoria: '🥕', maiz: '🌽', tomate: '🍅', girasol: '🌻', calabaza: '🎃' }[id];
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(w / 2, h * .82, w * .32, h * .08, 0, 0, 7); c.fill();
    if (stage === 1) {
      [[.35, .7], [.5, .62], [.65, .72]].forEach(function (p) {
        c.fillStyle = '#5cc04a'; c.beginPath(); c.ellipse(p[0] * w - 6, p[1] * h, 9, 5, -.6, 0, 7); c.fill(); outline(c, 3);
        c.beginPath(); c.ellipse(p[0] * w + 6, p[1] * h, 9, 5, .6, 0, 7); c.fill(); outline(c, 3);
      });
    } else {
      var n = stage === 2 ? 5 : 7, r = rng(hashStr(id) + stage);
      for (var i = 0; i < n; i++) {
        var x = w * (.22 + .56 * i / (n - 1)), top = h * (stage === 2 ? .45 : .3) + r() * 10;
        c.strokeStyle = '#3d8f2f'; c.lineWidth = 5; c.beginPath(); c.moveTo(x, h * .82); c.quadraticCurveTo(x + (r() - .5) * 20, h * .6, x, top); c.stroke();
        c.fillStyle = stage === 2 ? '#6fcf4f' : '#4caf50'; c.beginPath(); c.ellipse(x + 8, top + 18, 10, 5, .7, 0, 7); c.fill();
      }
      if (stage === 3) {
        c.fillStyle = col; c.globalAlpha = .35; c.beginPath(); c.arc(w / 2, h * .42, w * .3, 0, 7); c.fill(); c.globalAlpha = 1;
        emo(c, em, w * .32, h * .38, w * .3); emo(c, em, w * .68, h * .4, w * .3); emo(c, em, w * .5, h * .3, w * .34);
      }
    }
  };
}
function bldPaint(id) {
  return function (c, w, h) {
    var b = BUILDINGS[id] || { roof: '#666', wall: '#ccc', em: '?' };
    var base = h - w * 0.06, footH = w * (b.h || 1) / (b.w || 1);   // alto de la huella
    c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(w / 2, base - 6, w * .48, w * .14, 0, 0, 7); c.fill();
    var small = w <= 140;
    if (small) {
      paintSmall(id, c, w, h, b); return;
    }
    var wx = w * .08, ww = w * .84, wallTop = h * .48, wallBot = base - 4;
    c.fillStyle = b.wall; rr(c, wx, wallTop, ww, wallBot - wallTop, 10); c.fill(); outline(c, 5);
    // tablones
    c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 3;
    for (var y = wallTop + 18; y < wallBot - 6; y += 18) { c.beginPath(); c.moveTo(wx + 6, y); c.lineTo(wx + ww - 6, y); c.stroke(); }
    // techo
    c.fillStyle = b.roof; c.beginPath(); c.moveTo(w * .02, wallTop + 14); c.lineTo(w * .18, h * .14); c.lineTo(w * .82, h * .14); c.lineTo(w * .98, wallTop + 14); c.closePath(); c.fill(); outline(c, 5);
    c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 4; for (var i = 1; i < 6; i++) { c.beginPath(); c.moveTo(w * (.18 + i * .107), h * .15); c.lineTo(w * (.02 + i * .16), wallTop + 12); c.stroke(); }
    // puerta y ventana
    c.fillStyle = '#7a4a2a'; rr(c, w * .42, wallBot - w * .26, w * .16, w * .26, 8); c.fill(); outline(c, 4);
    c.fillStyle = '#bfe8ff'; rr(c, w * .16, wallTop + 22, w * .16, w * .13, 6); c.fill(); outline(c, 4);
    c.fillStyle = '#bfe8ff'; rr(c, w * .68, wallTop + 22, w * .16, w * .13, 6); c.fill(); outline(c, 4);
    // letrero
    c.fillStyle = '#fffdf3'; c.beginPath(); c.arc(w / 2, h * .3, w * .12, 0, 7); c.fill(); outline(c, 4);
    emo(c, b.em, w / 2, h * .305, w * .15);
  };
}
function paintSmall(id, c, w, h, b) {
  var base = h - 10;
  function post(col) { c.fillStyle = col || '#8b5a2b'; rr(c, w * .44, h * .3, w * .12, base - h * .3, 4); c.fill(); outline(c, 3); }
  if (id === 'pozo') {
    c.fillStyle = '#b0b0b0'; c.beginPath(); c.ellipse(w / 2, base - 22, w * .38, w * .2, 0, 0, 7); c.fill(); outline(c, 4);
    c.fillStyle = '#2f8fd8'; c.beginPath(); c.ellipse(w / 2, base - 26, w * .26, w * .12, 0, 0, 7); c.fill();
    c.fillStyle = '#8b5a2b'; c.fillRect(w * .14, h * .3, 8, base - h * .3 - 20); c.fillRect(w * .8, h * .3, 8, base - h * .3 - 20);
    c.fillStyle = b.roof; c.beginPath(); c.moveTo(w * .06, h * .34); c.lineTo(w / 2, h * .12); c.lineTo(w * .94, h * .34); c.closePath(); c.fill(); outline(c, 4);
  } else if (id === 'tanque') {
    c.fillStyle = b.wall; rr(c, w * .18, h * .25, w * .64, base - h * .25, 14); c.fill(); outline(c, 4);
    c.fillStyle = b.roof; c.beginPath(); c.ellipse(w / 2, h * .26, w * .32, w * .1, 0, 0, 7); c.fill(); outline(c, 4);
    c.strokeStyle = 'rgba(0,0,0,.15)'; c.lineWidth = 4; [.5, .7].forEach(function (f) { c.beginPath(); c.moveTo(w * .2, h * f); c.lineTo(w * .8, h * f); c.stroke(); });
    emo(c, '💧', w / 2, h * .58, w * .3);
  } else if (id === 'sensor') {
    post('#9aa7b0');
    c.fillStyle = '#fff'; rr(c, w * .24, h * .2, w * .52, w * .38, 10); c.fill(); outline(c, 4);
    c.fillStyle = b.roof; rr(c, w * .24, h * .2, w * .52, w * .12, 8); c.fill();
    c.fillStyle = '#2ec4b6'; c.beginPath(); c.arc(w * .4, h * .36, 6, 0, 7); c.fill(); c.fillStyle = '#ff4d2e'; c.beginPath(); c.arc(w * .6, h * .36, 6, 0, 7); c.fill();
    c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(w * .7, h * .2); c.lineTo(w * .78, h * .04); c.stroke();
    c.fillStyle = '#ff6a2b'; c.beginPath(); c.arc(w * .78, h * .04 + 4, 5, 0, 7); c.fill();
  } else if (id === 'extintor') {
    post();
    c.fillStyle = b.roof; rr(c, w * .3, h * .3, w * .4, h * .44, 14); c.fill(); outline(c, 4);
    c.fillStyle = '#333'; c.fillRect(w * .42, h * .22, w * .16, 12); c.fillStyle = '#fff'; c.fillRect(w * .34, h * .46, w * .32, 10);
  } else if (id === 'aspersor') {
    post('#c0c0c0');
    c.fillStyle = '#3a9ad9'; c.beginPath(); c.arc(w / 2, h * .28, w * .14, 0, 7); c.fill(); outline(c, 4);
    c.strokeStyle = '#7fd0ff'; c.lineWidth = 4; for (var i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(w / 2, h * .26); c.quadraticCurveTo(w / 2 + i * 18, h * .02, w / 2 + i * 26, h * .2); c.stroke(); }
  } else if (id === 'basurero' || id === 'compostera') {
    var comp = id === 'compostera';
    c.fillStyle = comp ? '#a0703c' : '#7d7d7d'; rr(c, w * .16, h * .34, w * .68, base - h * .34, 8); c.fill(); outline(c, 4);
    c.fillStyle = comp ? '#5aa83a' : '#5a5a5a'; rr(c, w * .12, h * .28, w * .76, w * .14, 6); c.fill(); outline(c, 4);
    emo(c, comp ? '♻️' : '🗑️', w / 2, h * .64, w * .32);
  } else {
    c.fillStyle = b.wall; rr(c, w * .12, h * .3, w * .76, base - h * .3, 10); c.fill(); outline(c, 4); emo(c, b.em, w / 2, h * .6, w * .4);
  }
}
function badge(e, bg, ring) {
  return function (c, w, h) {
    c.fillStyle = bg; c.beginPath(); c.arc(w / 2, h / 2, w * .42, 0, 7); c.fill(); outline(c, Math.max(3, w / 28));
    if (ring) { c.strokeStyle = ring; c.lineWidth = w / 18; c.beginPath(); c.arc(w / 2, h / 2, w * .34, 0, 7); c.stroke(); }
    emo(c, e, w / 2, h / 2 + w * .03, w * .5);
  };
}
function bare(e, sc) { return function (c, w, h) { emo(c, e, w / 2, h / 2 + w * .04, w * (sc || .75)); }; }
function flame(frame) {
  return function (c, w, h) {
    var r = rng(99 + frame * 13);
    var layers = [['#ff3b1f', 1], ['#ff8a1a', .72], ['#ffd23d', .45]];
    layers.forEach(function (L) {
      var s = L[1]; c.fillStyle = L[0]; c.beginPath();
      var bx = w / 2, by = h * .92, ww = w * .42 * s, hh = h * .82 * s;
      c.moveTo(bx - ww, by);
      c.bezierCurveTo(bx - ww * 1.1, by - hh * .5, bx - ww * .3 + (r() - .5) * 20, by - hh * .7, bx + (r() - .5) * 18, by - hh);
      c.bezierCurveTo(bx + ww * .3 + (r() - .5) * 20, by - hh * .65, bx + ww * 1.1, by - hh * .45, bx + ww, by);
      c.closePath(); c.fill();
    });
  };
}
function portrait(e, bg) {
  return function (c, w, h) {
    var g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, bg); g.addColorStop(1, '#fff3d6');
    c.fillStyle = g; rr(c, 6, 6, w - 12, h - 12, 36); c.fill(); outline(c, 8); emo(c, e, w / 2, h * .56, w * .62);
  };
}

/* ---------- MANIFIESTO ---------- */
// Terreno
A('tile_grass', 128, 128, 'Terreno', 'Alta', 'Casilla de pasto verde, debe repetirse sin costuras.', 'Seamless tileable square texture of lush short green grass seen from above, ' + STYLE + ', fills the whole square, no border', tilePaint('#86c94a', '#9bd65a', '#6fb33d'));
A('tile_grass_dry', 128, 128, 'Terreno', 'Media', 'Pasto amarillento/seco (temporadas seca y crítica).', 'Seamless tileable square texture of dry yellowish sun-burnt grass seen from above, ' + STYLE + ', fills the whole square', tilePaint('#c8c25a', '#d8cf6a', '#a9a548'));
A('tile_soil', 128, 128, 'Terreno', 'Alta', 'Tierra arada para sembrar, surcos horizontales.', 'Seamless tileable square texture of plowed brown farm soil with horizontal furrows, top-down, ' + STYLE + ', fills the whole square', tilePaint('#9a6234', '#87532a', null, function (c, w, h) { c.strokeStyle = 'rgba(60,30,10,.35)'; c.lineWidth = 6; for (var y = 18; y < h; y += 28) { c.beginPath(); c.moveTo(6, y); c.lineTo(w - 6, y); c.stroke(); } }));
A('tile_path', 128, 128, 'Terreno', 'Media', 'Camino de tierra clara con piedritas.', 'Seamless tileable square texture of light beige dirt path with small pebbles, top-down, ' + STYLE, tilePaint('#e3c98f', '#d4b97c', '#f0dcaa'));
A('tile_water', 128, 128, 'Terreno', 'Alta', 'Agua de estanque, azul brillante con ondas.', 'Seamless tileable square texture of bright blue pond water with soft white ripples, top-down, ' + STYLE, tilePaint('#3aa6e8', '#5fbaf0', null, function (c, w, h) { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 4; for (var i = 0; i < 4; i++) { var y = 20 + i * 30; c.beginPath(); c.moveTo(14 + (i % 2) * 30, y); c.quadraticCurveTo(34 + (i % 2) * 30, y - 8, 54 + (i % 2) * 30, y); c.stroke(); } }));
A('tile_gravel', 128, 128, 'Terreno', 'Alta', 'Grava gris del cortafuego (no arde).', 'Seamless tileable square texture of grey gravel firebreak strip, small rounded stones, top-down, ' + STYLE, tilePaint('#a9a39a', '#8f897f', '#c8c2b8'));
A('tile_burnt', 128, 128, 'Terreno', 'Alta', 'Suelo quemado con ceniza.', 'Seamless tileable square texture of burnt black ground with grey ash and tiny embers, top-down, ' + STYLE, tilePaint('#3d3330', '#574b45', '#ff7a1a'));
A('tile_forest', 128, 128, 'Terreno', 'Media', 'Borde del mapa: copas de árboles vistas desde arriba.', 'Seamless tileable square texture of dense round tree canopies seen from above, deep green, ' + STYLE, tilePaint('#2f7d32', '#3f9a3f', '#256b28'));

// Cultivos
Object.keys(CROPS).forEach(function (id) {
  var nm = CROPS[id].n, en = { trigo: 'wheat', zanahoria: 'carrot', maiz: 'corn', tomate: 'tomato', girasol: 'sunflower', calabaza: 'pumpkin' }[id];
  A('crop_' + id + '_1', 128, 128, 'Cultivos', 'Media', nm + ': brote recién sembrado.', 'Tiny ' + en + ' seedlings sprouting from a small soil mound, ' + STYLE + TRANSP, cropPaint(id, 1));
  A('crop_' + id + '_2', 128, 128, 'Cultivos', 'Media', nm + ': planta creciendo.', 'Half-grown ' + en + ' plant, green leaves, ' + STYLE + TRANSP, cropPaint(id, 2));
  A('crop_' + id + '_3', 128, 128, 'Cultivos', 'Alta', nm + ': lista para cosechar.', 'Fully grown ripe ' + en + ' plant ready to harvest, ' + STYLE + TRANSP, cropPaint(id, 3));
});
A('weed_green', 128, 128, 'Cultivos', 'Alta', 'Maleza verde (recién aparecida).', 'Small clump of wild green weeds and tall grass, ' + STYLE + TRANSP, function (c, w, h) { weedPaint(c, w, h, '#5aa83a', '#3d8f2f'); });
A('weed_dry', 128, 128, 'Cultivos', 'Alta', 'Maleza seca amarilla/café (peligrosa).', 'Clump of dry yellow-brown dead weeds and straw, flammable looking, ' + STYLE + TRANSP, function (c, w, h) { weedPaint(c, w, h, '#d6b04a', '#9a7a2a'); });
function weedPaint(c, w, h, a, b) {
  var r = rng(5); c.fillStyle = 'rgba(0,0,0,.15)'; c.beginPath(); c.ellipse(w / 2, h * .8, w * .32, h * .08, 0, 0, 7); c.fill();
  for (var i = 0; i < 14; i++) { var x = w * (.2 + r() * .6); c.strokeStyle = i % 2 ? a : b; c.lineWidth = 5; c.beginPath(); c.moveTo(x, h * .82); c.quadraticCurveTo(x + (r() - .5) * 40, h * .5, x + (r() - .5) * 30, h * (.25 + r() * .25)); c.stroke(); }
}

// Edificios
['casa', 'granero', 'cobertizo', 'gallinero', 'establo', 'panaderia', 'queseria', 'brigada'].forEach(function (id) {
  var en = { casa: 'cozy farmhouse with a wood-burning chimney', granero: 'classic red barn with hay', cobertizo: 'tractor shed with a small red tractor and fuel cans', gallinero: 'wooden chicken coop with hens', establo: 'cow stable with black and white cows', panaderia: 'small rustic bakery with a wood-fired oven', queseria: 'small cheese dairy workshop', brigada: 'small volunteer fire brigade station with a red fire truck' }[id];
  A('bld_' + id, 256, 320, 'Edificios', id === 'brigada' || id === 'queseria' ? 'Media' : 'Alta', BUILDINGS[id].n + ' (2×2 casillas). La base del dibujo ocupa el cuadrado inferior; el techo puede sobresalir arriba.', en.charAt(0).toUpperCase() + en.slice(1) + ', single building, footprint fills the bottom of the image, roof extends upward, ' + STYLE + TRANSP, bldPaint(id));
});
['pozo', 'tanque', 'sensor', 'extintor', 'aspersor', 'basurero', 'compostera'].forEach(function (id) {
  var en = { pozo: 'small stone water well with wooden roof and bucket', tanque: 'blue plastic water storage tank on a small base', sensor: 'small IoT weather sensor on a metal pole, white box with orange top, little antenna and solar panel', extintor: 'red fire extinguisher hanging on a wooden post with a sign', aspersor: 'garden water sprinkler on a pipe spraying water', basurero: 'grey metal trash bin with lid, a bit messy', compostera: 'wooden compost bin with green recycle symbol and leaves' }[id];
  var nm = id === 'compostera' ? 'Compostera' : BUILDINGS[id].n;
  A('bld_' + id, 128, 160, 'Edificios', id === 'compostera' || id === 'aspersor' ? 'Media' : 'Alta', nm + ' (1×1 casilla).', en.charAt(0).toUpperCase() + en.slice(1) + ', ' + STYLE + TRANSP, bldPaint(id));
});
A('ruin_2x2', 256, 320, 'Edificios', 'Media', 'Ruinas quemadas de un edificio grande (se dibuja encima del edificio perdido).', 'Burnt down ruined wooden building, charred beams, ash pile, thin smoke, ' + STYLE + TRANSP, function (c, w, h) { ruinPaint(c, w, h); });
A('ruin_1x1', 128, 160, 'Edificios', 'Baja', 'Ruinas pequeñas quemadas.', 'Small pile of charred wood and ash with thin smoke, ' + STYLE + TRANSP, function (c, w, h) { ruinPaint(c, w, h); });
function ruinPaint(c, w, h) {
  var r = rng(3); c.fillStyle = '#2b2422'; c.beginPath(); c.ellipse(w / 2, h * .82, w * .44, w * .16, 0, 0, 7); c.fill();
  for (var i = 0; i < 7; i++) { c.save(); c.translate(w * (.2 + r() * .6), h * (.62 + r() * .2)); c.rotate((r() - .5) * 1.6); c.fillStyle = i % 2 ? '#1c1715' : '#4a3a33'; rr(c, -w * .18, -6, w * .36, 12, 4); c.fill(); outline(c, 3); c.restore(); }
  c.fillStyle = 'rgba(120,120,120,.45)'; [[.4, .4, .14], [.55, .28, .1], [.5, .16, .07]].forEach(function (p) { c.beginPath(); c.arc(w * p[0], h * p[1], w * p[2], 0, 7); c.fill(); });
}
A('truck', 256, 160, 'Edificios', 'Media', 'Camión de la cooperativa que recoge pedidos (de perfil, mirando a la derecha).', 'Cute small farm delivery pickup truck, side view facing right, crates in the back, ' + STYLE + TRANSP, function (c, w, h) {
  c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(w / 2, h * .9, w * .44, h * .07, 0, 0, 7); c.fill();
  c.fillStyle = '#2ec4b6'; rr(c, w * .06, h * .4, w * .62, h * .36, 10); c.fill(); outline(c, 5);
  c.fillStyle = '#2ec4b6'; rr(c, w * .62, h * .22, w * .3, h * .54, 14); c.fill(); outline(c, 5);
  c.fillStyle = '#bfe8ff'; rr(c, w * .7, h * .3, w * .16, h * .18, 6); c.fill(); outline(c, 4);
  c.fillStyle = '#c98a4a'; rr(c, w * .12, h * .24, w * .2, h * .18, 4); c.fill(); outline(c, 4); rr(c, w * .36, h * .24, w * .2, h * .18, 4); c.fill(); outline(c, 4);
  [w * .22, w * .76].forEach(function (x) { c.fillStyle = '#333'; c.beginPath(); c.arc(x, h * .8, h * .12, 0, 7); c.fill(); outline(c, 4); c.fillStyle = '#ccc'; c.beginPath(); c.arc(x, h * .8, h * .05, 0, 7); c.fill(); });
});
A('animal_gallina', 96, 96, 'Animales', 'Baja', 'Gallina que camina frente al gallinero (mirando a la derecha).', 'Cute plump hen, side view facing right, ' + STYLE + TRANSP, bare('🐔', .8));
A('animal_vaca', 96, 96, 'Animales', 'Baja', 'Vaca pequeña que camina frente al establo (mirando a la derecha).', 'Cute chubby black and white cow, side view facing right, ' + STYLE + TRANSP, bare('🐄', .8));

// Peligros y fuego
A('hz_fogon', 128, 128, 'Peligros', 'Alta', 'Ícono: brasas del fogón sin apagar.', 'Game alert icon: glowing embers in a wood stove, round orange badge, ' + STYLE + TRANSP, badge('🪵', '#ffb547', '#ff4d2e'));
A('hz_cables', 128, 128, 'Peligros', 'Alta', 'Ícono: cable pelado echando chispas.', 'Game alert icon: frayed electric cable with sparks, round yellow badge, ' + STYLE + TRANSP, badge('⚡', '#ffe14d', '#ff4d2e'));
A('hz_heno', 128, 128, 'Peligros', 'Alta', 'Ícono: paca de heno caliente con termómetro.', 'Game alert icon: hay bale with a red thermometer and heat waves, round badge, ' + STYLE + TRANSP, badge('🌡️', '#ffd27a', '#ff4d2e'));
A('hz_combustible', 128, 128, 'Peligros', 'Alta', 'Ícono: bidón de gasolina goteando.', 'Game alert icon: red fuel jerrycan leaking drops, round badge, ' + STYLE + TRANSP, badge('⛽', '#ffc9b8', '#ff4d2e'));
A('hz_quema', 128, 128, 'Peligros', 'Alta', 'Ícono: basura quemándose.', 'Game alert icon: small pile of trash burning with smoke, round badge, ' + STYLE + TRANSP, badge('🗑️', '#d9d9d9', '#ff4d2e'));
A('fire_1', 128, 160, 'Peligros', 'Alta', 'Llama, cuadro 1 de 3 (se animan alternando).', 'Cartoon fire flame, frame 1 of a 3-frame flicker loop, orange red and yellow layers, ' + STYLE + TRANSP, flame(1));
A('fire_2', 128, 160, 'Peligros', 'Media', 'Llama, cuadro 2 de 3.', 'Cartoon fire flame, frame 2 of a 3-frame flicker loop, slightly leaning, ' + STYLE + TRANSP, flame(2));
A('fire_3', 128, 160, 'Peligros', 'Media', 'Llama, cuadro 3 de 3.', 'Cartoon fire flame, frame 3 of a 3-frame flicker loop, taller tip, ' + STYLE + TRANSP, flame(3));
A('smoke', 128, 128, 'Peligros', 'Media', 'Nube de humo gris suave (aviso de peligro oculto).', 'Soft grey cartoon smoke puff cloud, ' + STYLE + TRANSP, function (c, w, h) { c.fillStyle = 'rgba(110,110,110,.75)'; [[.35, .6, .22], [.6, .55, .25], [.5, .35, .2]].forEach(function (p) { c.beginPath(); c.arc(w * p[0], h * p[1], w * p[2], 0, 7); c.fill(); }); });

// Productos
var ITEM_EM = { trigo: '🌾', zanahoria: '🥕', maiz: '🌽', tomate: '🍅', girasol: '🌻', calabaza: '🎃', huevo: '🥚', leche: '🥛', pan: '🍞', queso: '🧀' };
var ITEM_EN = { trigo: 'bundle of golden wheat', zanahoria: 'two orange carrots', maiz: 'yellow corn cob', tomate: 'shiny red tomato', girasol: 'big sunflower head', calabaza: 'orange pumpkin', huevo: 'brown chicken egg', leche: 'glass milk bottle', pan: 'loaf of rustic bread', queso: 'wedge of yellow cheese' };
Object.keys(ITEMS).forEach(function (id) {
  A('item_' + id, 128, 128, 'Productos', 'Alta', 'Ícono de inventario: ' + ITEMS[id].n + '.', 'Game inventory icon of a ' + ITEM_EN[id] + ', centered, ' + STYLE + TRANSP, bare(ITEM_EM[id], .72));
});

// Interfaz
var UI = [['ui_coin', '🪙', 'Moneda', 'shiny gold coin with a small leaf emblem'], ['ui_xp', '⭐', 'Estrella de experiencia', 'glossy yellow star'], ['ui_water', '💧', 'Gota de agua', 'glossy blue water drop'],
  ['ui_shield', '🛡️', 'Escudo del Índice de seguridad', 'green shield with a small flame crossed out'], ['ui_calendar', '📅', 'Calendario Flarelet', 'calendar page with a small orange flame'],
  ['ui_quest', '📜', 'Misiones', 'scroll of paper with a red ribbon'], ['ui_truck', '🚚', 'Pedidos', 'small delivery truck'], ['ui_barn', '📦', 'Granero / inventario', 'wooden crate full of vegetables'],
  ['ui_upgrade', '⬆️', 'Mejoras', 'wrench and hammer crossed with an up arrow'], ['ui_trophy', '🏆', 'Logros', 'golden trophy'], ['ui_menu', '⚙️', 'Menú', 'wooden gear'],
  ['tool_hand', '✋', 'Herramienta: mano (cosechar, atender)', 'cartoon gloved hand pointing'], ['tool_plow', '⛏️', 'Herramienta: arar', 'garden hoe'],
  ['tool_seed', '🌱', 'Herramienta: sembrar', 'small seed bag with a sprout'], ['tool_gravel', '🪨', 'Herramienta: cortafuego', 'shovel with grey gravel'], ['tool_build', '🔨', 'Herramienta: construir / tienda', 'hammer and wooden plank']];
UI.forEach(function (u) { A(u[0], 128, 128, 'Interfaz', u[0].indexOf('tool') === 0 || ['ui_coin', 'ui_water', 'ui_shield', 'ui_xp'].indexOf(u[0]) >= 0 ? 'Alta' : 'Media', 'Ícono: ' + u[2] + '.', 'Game UI icon of a ' + u[3] + ', bold and readable at small size, ' + STYLE + TRANSP, bare(u[1], .7)); });
SEASONS.forEach(function (s) {
  var en = { lluvias: 'rain cloud with drops', seca: 'bright hot sun', critica: 'flame inside a red warning circle', recuperacion: 'small green sprout among orange autumn leaves' }[s.id];
  A(s.icon, 128, 128, 'Interfaz', 'Media', 'Ícono de temporada: ' + s.n + '.', 'Game UI season icon: ' + en + ', ' + STYLE + TRANSP, badge({ lluvias: '🌧️', seca: '☀️', critica: '🔥', recuperacion: '🌱' }[s.id], s.color));
});
Object.keys(EVENTS).forEach(function (k) {
  var en = { lluvia: 'umbrella with rain', calor: 'thermometer with heat waves', viento: 'swirling wind gust with leaves', inspeccion: 'firefighter clipboard with a checkmark' }[k];
  A(EVENTS[k].icon, 128, 128, 'Interfaz', 'Media', 'Ícono de evento: ' + EVENTS[k].n + '.', 'Game UI event icon: ' + en + ', ' + STYLE + TRANSP, bare({ lluvia: '☔', calor: '🌡️', viento: '🌬️', inspeccion: '📋' }[k], .7));
});

// Personajes
var NPC_EN = { ramon: 'friendly old farmer grandpa with white mustache and straw hat', rosa: 'kind elderly neighbor lady with an apron and grey bun', tomas: 'young volunteer firefighter with yellow helmet and smile', lia: 'young latina scientist with glasses, orange Flarelet jacket and a tablet', beto: 'cheerful 10-year-old boy with a cap and freckles' };
Object.keys(NPCS).forEach(function (k) {
  A(NPCS[k].icon, 256, 256, 'Personajes', 'Alta', 'Retrato de ' + NPCS[k].n + ' (' + NPCS[k].role + '), busto mirando al frente.', 'Character portrait bust of a ' + NPC_EN[k] + ', facing viewer, expressive, ' + STYLE + ', soft rounded square background in pastel color', portrait({ ramon: '👴', rosa: '👵', tomas: '🧑‍🚒', lia: '👩‍🔬', beto: '👦' }[k], { ramon: '#ffd27a', rosa: '#ffb3c7', tomas: '#ff8a7a', lia: '#ffb27a', beto: '#9fe0ff' }[k]));
});


// Decoración del borde de la isla
[['deco_tree', '🌳', 'Árbol de manzanas', 'round apple tree with red apples'], ['deco_tree2', '🌳', 'Árbol de naranjas', 'round orange fruit tree'], ['deco_tree3', '🌸', 'Árbol de flores rosadas', 'pink blossom tree'],
 ['deco_pine', '🌲', 'Pino', 'cute green pine tree'], ['deco_bush', '🌿', 'Arbusto con frutos', 'round berry bush'], ['deco_rock', '🪨', 'Roca', 'grey rock with moss'], ['deco_stump', '🪵', 'Tocón', 'tree stump with grass']].forEach(function (d) {
  A(d[0], 128, 160, 'Decoración', 'Media', d[2] + ' (decoración del borde de la isla).', 'Single ' + d[3] + ', ' + STYLE + TRANSP, bare(d[1], .8));
});

// Pantallas
A('logo', 1024, 512, 'Pantallas', 'Alta', 'Logo del juego "Rancho Guardián" (con "Flarelet" pequeño arriba). Tú puedes incluir el texto en esta imagen.', 'Playful game logo text "Rancho Guardián" with a small "Flarelet" label above, wooden sign style with a cute flame and green leaf, ' + 'cozy cartoon style, bold rounded letters' + TRANSP, function (c, w, h) {
  c.fillStyle = '#c98a4a'; rr(c, w * .06, h * .2, w * .88, h * .6, 40); c.fill(); outline(c, 12);
  c.font = '400 ' + (h * .2) + 'px "Lilita One","Arial Black",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineWidth = 16; c.strokeStyle = INK; c.strokeText('Rancho Guardián', w / 2, h * .54); c.fillStyle = '#fff6d8'; c.fillText('Rancho Guardián', w / 2, h * .54);
  c.font = '400 ' + (h * .09) + 'px "Lilita One","Arial Black",sans-serif'; c.lineWidth = 10; c.strokeText('FLARELET', w / 2, h * .32); c.fillStyle = '#ff8a2b'; c.fillText('FLARELET', w / 2, h * .32);
  emo(c, '🔥', w * .1, h * .22, h * .22); emo(c, '🌱', w * .9, h * .78, h * .22);
});
A('title_bg', 1920, 1080, 'Pantallas', 'Media', 'Fondo de la pantalla de inicio: granja panorámica al atardecer, colinas, sin texto.', 'Wide panoramic illustration of a cozy farm valley at golden hour, red barn, fields, hills and forest, sky with soft clouds, ' + STYLE + ', no characters, no text, 16:9', function (c, w, h) {
  var g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffd9a0'); g.addColorStop(.55, '#ffb47a'); g.addColorStop(.56, '#8fd14f'); g.addColorStop(1, '#5fa83a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = '#7cc23f'; c.beginPath(); c.moveTo(0, h * .6); for (var x = 0; x <= w; x += 40) c.lineTo(x, h * .56 + Math.sin(x / 180) * 40); c.lineTo(w, h); c.lineTo(0, h); c.fill();
  c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(w * .78, h * .28, 90, 0, 7); c.fill();
});

/* ---------- Isla flotante (opcionales: si no existen se dibujan por código) ---------- */
(function () {
  var none = function (c, w, h) { c.fillStyle = 'rgba(160,200,230,.35)'; c.fillRect(0, 0, w, h); };
  A('bg_cielo', 1920, 1080, 'Isla flotante', 'Alta', 'Fondo: cielo, sol arriba a la derecha, montañas lejanas, valle con río y nubes abajo. Centro vacío.', 'Wide background landscape for a floating-island farm game: bright blue sky, sun top-right, distant blue mountains, green valley with a winding river, soft clouds at the bottom, empty center, no island, no text', none);
  A('acantilado_roca', 1024, 512, 'Isla flotante', 'Alta', 'Textura de pared de roca café en bloques, de frente, repetible de lado a lado. Llena todo el cuadro.', 'Seamless horizontally tileable texture of a brown rocky cliff wall made of chunky rock blocks, front view, fills the whole frame, no sky', none);
  A('acantilado_musgo', 1024, 160, 'Isla flotante', 'Alta', 'Franja de musgo/pasto colgante con enredaderas, flores blancas y amarillas y piedritas. Arriba recta, abajo irregular. Repetible de lado a lado.', 'Seamless horizontally tileable strip of mossy grass overhang with hanging vines, tiny white and yellow flowers and small stones, straight top edge, irregular hanging bottom edge' + TRANSP, none);
  A('cascada', 160, 512, 'Isla flotante', 'Media', 'Cascada vertical azul clara con espuma blanca, repetible de arriba a abajo.', 'Seamless vertically tileable waterfall stream, light blue water with white foam streaks' + TRANSP, none);
  A('nube', 512, 256, 'Isla flotante', 'Media', 'Nube blanca esponjosa.', 'Fluffy white cartoon cloud' + TRANSP, none);
  A('esquina_izq', 600, 450, 'Isla flotante', 'Baja', 'Arbustos, flores rosadas y blancas y rocas para la esquina inferior izquierda.', 'Foreground corner decoration: leafy bushes, pink and white flowers and grey rocks, composed for the bottom-left corner' + TRANSP, none);
  A('esquina_der', 600, 450, 'Isla flotante', 'Baja', 'Arbustos, flores rosadas y blancas y rocas para la esquina inferior derecha.', 'Foreground corner decoration: leafy bushes, pink and white flowers and grey rocks, composed for the bottom-right corner' + TRANSP, none);
})();
A('islita_1', 360, 480, 'Isla flotante', 'Baja', 'Islita flotante grande con pino (decoración a los lados).', 'Small floating island with a pine tree, grass top, brown rocky bottom pointing down' + TRANSP, function (c, w, h) { c.fillStyle = 'rgba(160,200,230,.35)'; c.fillRect(0, 0, w, h); });
A('islita_2', 300, 400, 'Isla flotante', 'Baja', 'Islita flotante pequeña con pino.', 'Tiny floating island with a pine tree' + TRANSP, function (c, w, h) { c.fillStyle = 'rgba(160,200,230,.35)'; c.fillRect(0, 0, w, h); });
