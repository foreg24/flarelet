// English for Rancho Guardián when Flarelet is set to English (same site, so it reads Flarelet's language
// preference), or with ?lang=en. The game is written in Spanish; this swaps the visible text in place.
(function () {
  var lang = 'es';
  try { lang = (JSON.parse(localStorage.getItem('flarelet-prefs') || '{}').lang) || 'es'; } catch (e) { }
  var q = new URLSearchParams(location.search).get('lang');
  if (q) lang = q;
  window.__t = function (s) { return s; };
  if (lang !== 'en') return;
  document.documentElement.lang = 'en';

  var EXACT = {
    'Haz crecer tu rancho y protégelo del fuego con la ayuda de los sensores Flarelet.': 'Grow your ranch and protect it from fire with the help of Flarelet sensors.',
    '¡Jugar!': 'Play!', 'Cómo jugar': 'How to play', 'Continuar': 'Continue',
    'Bienvenido al rancho': 'Welcome to the ranch', 'Lluvias': 'Rains', 'Temporada seca': 'Dry season', 'Seca': 'Dry',
    'Crítica': 'Critical', 'Temporada crítica': 'Critical season', 'Recuperación': 'Recovery',
    'Pedidos': 'Orders', 'Misiones': 'Quests', 'Mejoras': 'Upgrades', 'Pronóstico': 'Forecast', 'Logros': 'Achievements', 'Menú': 'Menu',
    'Mano': 'Hand', 'cosechar': 'harvest', 'Arar': 'Plough', 'Sembrar': 'Sow', 'semillas': 'seeds', 'Cortafuego': 'Firebreak',
    'Tienda': 'Shop', 'construir': 'build',
    'Gira tu teléfono': 'Turn your phone', 'Rancho Guardián se juega mejor en horizontal.': 'Rancho Guardián plays best in landscape.', 'Jugar así': 'Play like this',
    'Abuelo Ramón · Dueño del rancho': 'Grandpa Ramón · Ranch owner', '¿Te muestro el rancho?': 'Shall I show you around the ranch?',
    'Te enseño en 3 minutos dónde está todo y cómo se juega: arar, sembrar, cosechar, vender, pedidos, tienda, peligros y fuego. Al terminar ganas 50 monedas.':
      'In 3 minutes I\'ll show you where everything is and how to play: ploughing, sowing, harvesting, selling, orders, the shop, hazards and fire. You earn 50 coins at the end.',
    'Sí, muéstrame todo': 'Yes, show me everything', 'Ya sé jugar': 'I already know how to play',
    'La vegetación crece rápido. Aprovecha para abrir cortafuegos antes de que se seque.': 'Vegetation grows fast. Use the time to cut firebreaks before it dries out.',
    'Trigo': 'Wheat', 'Zanahoria': 'Carrot', 'Maíz': 'Corn', 'Tomate': 'Tomato', 'Girasol': 'Sunflower', 'Calabaza': 'Pumpkin',
    'EN VENTA': 'FOR SALE', 'Seguir jugando': 'Keep playing', 'Cerrar': 'Close', 'Nueva partida': 'New game'
  };
  var CROPS = { 'Trigo': 'Wheat', 'Zanahoria': 'Carrot', 'Maíz': 'Corn', 'Tomate': 'Tomato', 'Girasol': 'Sunflower', 'Calabaza': 'Pumpkin' };
  var PATTERNS = [
    [/^Día (\d+) · Temporada de lluvias$/, 'Day $1 · Rainy season'],
    [/^Día (\d+) · Temporada seca$/, 'Day $1 · Dry season'],
    [/^Día (\d+) · Temporada crítica$/, 'Day $1 · Critical season'],
    [/^Día (\d+) · Recuperación$/, 'Day $1 · Recovery'],
    [/^Día (\d+)$/, 'Day $1'],
    [/^(\d+) monedas?$/, '$1 coins'],
    [/^Nv (\d+)$/, 'Lv $1'],
    [/^Nivel (\d+)$/, 'Level $1'],
    [/^¡Nivel (\d+)!$/, 'Level $1!'],
    [/^(Trigo|Zanahoria|Maíz|Tomate|Girasol|Calabaza) · (\d+)s$/, function (m, c, s) { return CROPS[c] + ' · ' + s + 's'; }]
  ];
  function tr(s) {
    var k = s.replace(/\s+/g, ' ').trim();
    if (!k) return null;
    if (EXACT[k] !== undefined) return s.replace(k, EXACT[k]);
    for (var i = 0; i < PATTERNS.length; i++) if (PATTERNS[i][0].test(k)) return s.replace(k, k.replace(PATTERNS[i][0], PATTERNS[i][1]));
    return null;
  }
  window.__t = function (s) { return tr(s) || s; };   // canvas labels drawn by the game
  var done = new WeakMap();
  function text(n) { if (done.get(n) === n.data) return; var o = tr(n.data); if (o && o !== n.data) n.data = o; done.set(n, n.data); }
  function walk(root) {
    if (root.nodeType === 3) { text(root); return; }
    if (root.nodeType !== 1) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (var n = w.nextNode(); n; n = w.nextNode()) text(n);
  }
  function start() {
    walk(document.body);
    new MutationObserver(function (list) {
      list.forEach(function (m) { if (m.type === 'characterData') text(m.target); else m.addedNodes.forEach(walk); });
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
