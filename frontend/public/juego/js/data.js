/* =========================================================
   Flarelet: Rancho Guardián — datos del juego
   Todo lo que se puede balancear vive aquí.
   ========================================================= */
var CFG = {
  COLS: 30, ROWS: 24, PARCEL: 6, ROAD: 12,
  DAY_LEN: 75,            // segundos reales por día
  SEASON_DAYS: 4,         // días por temporada
  START_COINS: 150,
  START_WATER: 40,
  BASE_CAP: 60,           // capacidad inicial del granero
  WATER_PER_TAP: 4,
  SAVE_KEY: 'rancho_guardian_v2'
};

/* ---------- Temporadas (ciclo tipo calendario Flarelet) ---------- */
var SEASONS = [
  { id: 'lluvias', n: 'Temporada de lluvias', short: 'Lluvias', icon: 'season_lluvias', risk: 0.35, spread: 0.6, weed: 1.4, dry: 0.4, grow: 1.25, color: '#3aa0e8',
    tip: 'La vegetación crece rápido. Aprovecha para abrir cortafuegos antes de que se seque.' },
  { id: 'seca', n: 'Temporada seca', short: 'Seca', icon: 'season_seca', risk: 1.0, spread: 1.0, weed: 1.0, dry: 1.2, grow: 1.0, color: '#f2a93b',
    tip: 'La maleza se seca. Límpiala y revisa los peligros a diario.' },
  { id: 'critica', n: 'Temporada crítica', short: 'Crítica', icon: 'season_critica', risk: 1.8, spread: 1.6, weed: 0.8, dry: 2.0, grow: 0.9, color: '#ff4d2e',
    tip: 'Es cuando más incendios detecta Flarelet. No quemes nada y ten agua lista.' },
  { id: 'recuperacion', n: 'Recuperación', short: 'Recuperación', icon: 'season_recuperacion', risk: 0.6, spread: 0.8, weed: 1.1, dry: 0.7, grow: 1.1, color: '#9b7bd6',
    tip: 'Repara lo dañado y prepárate para el próximo ciclo.' }
];

/* ---------- Eventos de un día (aparecen en el pronóstico) ---------- */
var EVENTS = {
  lluvia:     { n: 'Lluvia', icon: 'ev_lluvia', d: 'Apaga incendios, frena la maleza y riega los cultivos.', chance: { lluvias: .5, seca: .05, critica: 0, recuperacion: .25 } },
  calor:      { n: 'Ola de calor', icon: 'ev_calor', d: 'Los peligros aparecen 70% más seguido y la maleza se seca el doble.', chance: { lluvias: 0, seca: .2, critica: .35, recuperacion: .05 } },
  viento:     { n: 'Viento fuerte', icon: 'ev_viento', d: 'El fuego se propaga el doble de rápido en la dirección del viento.', chance: { lluvias: .05, seca: .15, critica: .3, recuperacion: .15 } },
  inspeccion: { n: 'Inspección de bomberos', icon: 'ev_inspeccion', d: 'Si al final del día tu Índice de seguridad es 70 o más, ganas 150 monedas.', chance: {} }
};

/* ---------- Cultivos ---------- */
var CROPS = {
  trigo:     { n: 'Trigo',     seed: 5,  t: 20,  sell: 10,  xp: 1, lvl: 1, color: '#e9c24a' },
  zanahoria: { n: 'Zanahoria', seed: 10, t: 35,  sell: 20,  xp: 2, lvl: 1, color: '#ff8a2b' },
  maiz:      { n: 'Maíz',      seed: 15, t: 50,  sell: 32,  xp: 3, lvl: 2, color: '#ffd23d' },
  tomate:    { n: 'Tomate',    seed: 25, t: 70,  sell: 50,  xp: 4, lvl: 3, color: '#e53935' },
  girasol:   { n: 'Girasol',   seed: 35, t: 90,  sell: 70,  xp: 5, lvl: 5, color: '#ffc400' },
  calabaza:  { n: 'Calabaza',  seed: 50, t: 120, sell: 110, xp: 7, lvl: 6, color: '#ff7a1a' }
};

/* ---------- Productos ---------- */
var ITEMS = {
  trigo: { n: 'Trigo', sell: 10 }, zanahoria: { n: 'Zanahoria', sell: 20 }, maiz: { n: 'Maíz', sell: 32 },
  tomate: { n: 'Tomate', sell: 50 }, girasol: { n: 'Girasol', sell: 70 }, calabaza: { n: 'Calabaza', sell: 110 },
  huevo: { n: 'Huevo', sell: 30 }, leche: { n: 'Leche', sell: 55 }, pan: { n: 'Pan', sell: 140 }, queso: { n: 'Queso', sell: 190 }
};

/* ---------- Peligros (consejos del prototipo Granja Segura) ---------- */
var HAZARDS = {
  fogon:       { n: 'Brasas sin apagar', icon: 'hz_fogon', fix: 'Apagar brasas',
                 tip: 'Nunca dejes el fogón sin atender y apaga las brasas con agua antes de dormir.' },
  cables:      { n: 'Cable chispeando', icon: 'hz_cables', fix: 'Reparar cable',
                 tip: 'Los cables pelados y los enchufes sobrecargados provocan cortos. Repáralos y no sobrecargues las extensiones.' },
  heno:        { n: 'Heno recalentado', icon: 'hz_heno', fix: 'Ventilar heno',
                 tip: 'El heno húmedo fermenta y se calienta solo hasta prenderse. Ventílalo y aléjalo del calor.' },
  combustible: { n: 'Fuga de combustible', icon: 'hz_combustible', fix: 'Guardar combustible',
                 tip: 'Guarda gasolina y gas cerrados, lejos de la casa y de cualquier fuente de calor.' },
  quema:       { n: 'Quema de basura', icon: 'hz_quema', fix: 'Apagar la quema',
                 tip: 'No quemes basura, menos con viento: la mayoría de incendios rurales empiezan así. Separa, entierra o composta.' }
};
var WEED_TIP = 'La maleza seca es combustible. Mantén una franja limpia alrededor de las construcciones.';
var FIRE_TIP = 'Si el fuego empieza, actúa rápido con agua. Un fuego pequeño se apaga en segundos; uno grande, no.';

/* ---------- Edificios ----------
   w,h: tamaño en casillas. hz: peligros que pueden aparecer.
   prod: receta {in:{item:n}, out:item, t:seg, slots}
   fuel: qué tan fácil arde (0-1)                                   */
var BUILDINGS = {
  casa:       { n: 'Casa', w: 2, h: 2, cost: 0, lvl: 1, shop: false, hz: ['fogon', 'cables'], fuel: .6, roof: '#c94f3d', wall: '#f3e2c3', em: '🏠',
                d: 'Tu hogar. La cocina de leña y la instalación eléctrica requieren cuidado.' },
  granero:    { n: 'Granero', w: 2, h: 2, cost: 0, lvl: 1, shop: false, hz: ['heno'], fuel: 1, roof: '#7a3b2a', wall: '#d64a36', em: '🌾',
                d: 'Guarda tus cosechas. El heno almacenado puede calentarse solo.' },
  cobertizo:  { n: 'Cobertizo del tractor', w: 2, h: 2, cost: 0, lvl: 1, shop: false, hz: ['combustible', 'cables'], fuel: 1, roof: '#4a5a6a', wall: '#9aa7b0', em: '🚜',
                d: 'Aquí se guarda el tractor y el combustible.' },
  basurero:   { n: 'Basurero', w: 1, h: 1, cost: 0, lvl: 1, shop: false, hz: ['quema'], fuel: .7, roof: '#5a5a5a', wall: '#7d7d7d', em: '🗑️',
                d: 'A veces alguien quiere "deshacerse" de la basura quemándola. Mejóralo a compostera.' },
  pozo:       { n: 'Pozo', w: 1, h: 1, cost: 0, lvl: 1, shop: false, hz: [], fuel: 0, roof: '#8b5a2b', wall: '#a7a7a7', em: '🪣',
                d: 'Recarga tu agua poco a poco.' },
  tanque:     { n: 'Tanque de agua', w: 1, h: 1, cost: 100, lvl: 1, shop: true, cat: 'seg', hz: [], fuel: 0, roof: '#2f7fc1', wall: '#5fb0f0', em: '💧',
                d: '+30 de agua máxima. Más agua = más fuegos apagados.' },
  sensor:     { n: 'Sensor Flarelet', w: 1, h: 1, cost: 120, lvl: 2, shop: true, cat: 'seg', hz: [], fuel: 0, roof: '#ff6a2b', wall: '#ffffff', em: '📡',
                d: 'Kit IoT de temperatura, humedad y humo. Detecta peligros en un radio de 3 casillas apenas aparecen y te da 50% más tiempo.' },
  extintor:   { n: 'Punto de extintor', w: 1, h: 1, cost: 60, lvl: 3, shop: true, cat: 'seg', hz: [], fuel: 0, roof: '#e02a2a', wall: '#8b5a2b', em: '🧯',
                d: 'Los fuegos a 2 casillas se apagan de un toque y sin gastar agua.' },
  aspersor:   { n: 'Aspersor', w: 1, h: 1, cost: 350, lvl: 6, shop: true, cat: 'seg', hz: [], fuel: 0, roof: '#3a9ad9', wall: '#c0c0c0', em: '⛲',
                d: 'Apaga solo los fuegos a 2 casillas (usa agua del tanque).' },
  brigada:    { n: 'Estación de brigada', w: 2, h: 2, cost: 1200, lvl: 8, shop: true, cat: 'seg', hz: [], fuel: .3, roof: '#d32f2f', wall: '#f5f5f5', em: '🚒',
                d: 'Brigadistas voluntarios: atienden un peligro cada 25 s y combaten fuegos en toda la granja.' },
  gallinero:  { n: 'Gallinero', w: 2, h: 2, cost: 150, lvl: 2, shop: true, cat: 'prod', hz: ['cables'], fuel: .7, roof: '#b5651d', wall: '#ffe0a3', em: '🐔',
                prod: { in: { trigo: 1 }, out: 'huevo', t: 40, slots: 3 }, animal: 'animal_gallina',
                d: 'Alimenta a las gallinas con trigo y recoge huevos. Ojo con la lámpara calefactora.' },
  establo:    { n: 'Establo', w: 2, h: 2, cost: 400, lvl: 4, shop: true, cat: 'prod', hz: ['heno', 'cables'], fuel: .9, roof: '#6d4c41', wall: '#efebe9', em: '🐄',
                prod: { in: { maiz: 1 }, out: 'leche', t: 60, slots: 3 }, animal: 'animal_vaca',
                d: 'Las vacas comen maíz y dan leche.' },
  panaderia:  { n: 'Panadería', w: 2, h: 2, cost: 600, lvl: 5, shop: true, cat: 'prod', hz: ['fogon', 'cables'], fuel: .6, roof: '#8d6e63', wall: '#ffd8a8', em: '🥖',
                prod: { in: { trigo: 2, huevo: 1 }, out: 'pan', t: 90, slots: 2 },
                d: 'Horno de leña: 2 trigo + 1 huevo = pan.' },
  queseria:   { n: 'Quesería', w: 2, h: 2, cost: 900, lvl: 7, shop: true, cat: 'prod', hz: ['cables'], fuel: .5, roof: '#5c7cfa', wall: '#fff3bf', em: '🧀',
                prod: { in: { leche: 2 }, out: 'queso', t: 100, slots: 2 },
                d: '2 leche = queso. El producto más valioso.' }
};

/* ---------- Mejoras ---------- */
var UPGRADES = [
  { id: 'compost',   cat: 'Prevención', n: 'Compostera', cost: 150, lvl: 2, icon: 'bld_compostera', d: 'Cambia el basurero por una compostera: casi no habrá quemas y los cultivos crecen 10% más rápido.' },
  { id: 'elec',      cat: 'Prevención', n: 'Revisión eléctrica', cost: 200, lvl: 2, icon: 'hz_cables', d: 'Un electricista revisa toda la granja: -60% de cables chispeando.' },
  { id: 'pajar',     cat: 'Prevención', n: 'Pajar ventilado', cost: 250, lvl: 3, icon: 'hz_heno', d: 'Ventilación y heno bien seco: -60% de heno recalentado.' },
  { id: 'bodega',    cat: 'Prevención', n: 'Bodega de combustible segura', cost: 300, lvl: 3, icon: 'hz_combustible', d: 'Bidones cerrados y separados de la casa: -70% de fugas.' },
  { id: 'estufa',    cat: 'Prevención', n: 'Estufa ahorradora', cost: 250, lvl: 4, icon: 'hz_fogon', d: 'Estufa cerrada con chimenea: -60% de brasas peligrosas.' },
  { id: 'bomba',     cat: 'Equipo', n: 'Bomba del pozo', cost: 200, lvl: 2, icon: 'bld_pozo', d: 'El agua se recarga el doble de rápido.' },
  { id: 'manguera',  cat: 'Equipo', n: 'Manguera reforzada', cost: 300, lvl: 3, icon: 'ui_water', d: 'Cada toque apaga más fuego.' },
  { id: 'pro',       cat: 'Equipo', n: 'Flarelet Pro', cost: 150, lvl: 3, icon: 'ui_calendar', d: 'El pronóstico muestra 14 días en lugar de 6.' },
  { id: 'sensorv2',  cat: 'Equipo', n: 'Kit Flarelet v2', cost: 500, lvl: 5, icon: 'bld_sensor', d: 'Sensores con radio 4 y el doble de tiempo para reaccionar.' },
  { id: 'granero2',  cat: 'Granja', n: 'Granero ampliado', cost: 150, lvl: 2, icon: 'bld_granero', d: '+40 de capacidad de almacenamiento.' },
  { id: 'granero3',  cat: 'Granja', n: 'Granero gigante', cost: 450, lvl: 5, icon: 'bld_granero', req: 'granero2', d: '+60 de capacidad de almacenamiento.' },
  { id: 'riego',     cat: 'Granja', n: 'Riego por goteo', cost: 350, lvl: 4, icon: 'tile_soil', d: 'Los cultivos crecen 20% más rápido y usan menos agua.' }
];

var COSTS = { plow: 2, gravel: 8, weedXp: 1 };

/* ---------- Personajes ---------- */
var NPCS = {
  ramon: { n: 'Abuelo Ramón', role: 'Dueño del rancho', icon: 'npc_ramon' },
  rosa:  { n: 'Doña Rosa', role: 'Vecina', icon: 'npc_rosa' },
  tomas: { n: 'Tomás', role: 'Bombero voluntario', icon: 'npc_tomas' },
  lia:   { n: 'Dra. Lía', role: 'Científica de Flarelet', icon: 'npc_lia' },
  beto:  { n: 'Beto', role: 'Tu sobrino', icon: 'npc_beto' }
};

/* ---------- Historia principal ----------
   goal: {k: contador, n: cantidad}. Contadores en S.stats, o especiales:
   level, index, has:<edificio>, gravel, critSurvived                     */
var STORY = [
  { npc: 'ramon', t: 'Bienvenido al rancho', d: 'Te dejo el rancho, muchacho. Empieza por lo básico: siembra trigo en la tierra arada.', goal: { k: 'plant_trigo', n: 3 }, r: { c: 30, xp: 10 } },
  { npc: 'ramon', t: 'Primera cosecha', d: 'Cuando el trigo esté dorado, tócalo para cosecharlo.', goal: { k: 'harvest', n: 3 }, r: { c: 30, xp: 10 } },
  { npc: 'ramon', t: 'El camión de pedidos', d: 'El camión de la cooperativa compra mejor que el mercado. Entrega tu primer pedido.', goal: { k: 'orders', n: 1 }, r: { c: 50, xp: 15 } },
  { npc: 'tomas', t: 'Maleza = combustible', d: 'Soy Tomás, de la brigada. Esa maleza seca es leña para el fuego. Limpia 4 matorrales.', goal: { k: 'weeds', n: 4 }, r: { c: 40, xp: 15 } },
  { npc: 'tomas', t: 'Ojo con los peligros', d: 'Cuando veas humo o un aviso sobre un edificio, tócalo para atenderlo antes de que se prenda.', goal: { k: 'hazards', n: 1 }, r: { c: 50, xp: 20 } },
  { npc: 'ramon', t: 'Gallinas felices', d: 'Llega a nivel 2 y construye un gallinero en la tienda.', goal: { k: 'has:gallinero', n: 1 }, r: { c: 60, xp: 20 } },
  { npc: 'lia', t: 'Kit Flarelet', d: 'Soy Lía, de Flarelet. Instala un sensor cerca de tus edificios: verás los peligros apenas aparezcan.', goal: { k: 'has:sensor', n: 1 }, r: { c: 80, xp: 25 } },
  { npc: 'beto', t: 'Desayuno para todos', d: '¡Tío! Dale trigo a las gallinas y junta 3 huevos.', goal: { k: 'make_huevo', n: 3 }, r: { c: 60, xp: 25 } },
  { npc: 'tomas', t: 'Franja cortafuego', d: 'Con la herramienta de cortafuego pon grava donde no quieras que pase el fuego. Haz 6 casillas.', goal: { k: 'gravel', n: 6 }, r: { c: 80, xp: 30 } },
  { npc: 'lia', t: 'Revisa el pronóstico', d: 'Abre el calendario Flarelet para ver cuándo llega la temporada crítica.', goal: { k: 'forecast', n: 1 }, r: { c: 40, xp: 15 } },
  { npc: 'lia', t: 'Sobrevive a la temporada crítica', d: 'Pasa 4 días de temporada crítica sin perder ningún edificio por el fuego.', goal: { k: 'critSurvived', n: 4 }, r: { c: 250, xp: 60 } },
  { npc: 'ramon', t: 'Ganado lechero', d: 'Llega a nivel 4 y construye un establo.', goal: { k: 'has:establo', n: 1 }, r: { c: 150, xp: 40 } },
  { npc: 'tomas', t: 'Granja preparada', d: 'Sube el Índice de seguridad a 80: sensores, agua, cortafuegos y nada de maleza.', goal: { k: 'index', n: 80 }, r: { c: 200, xp: 50 } },
  { npc: 'beto', t: 'Pan casero', d: 'Construye la panadería y hornea 2 panes.', goal: { k: 'make_pan', n: 2 }, r: { c: 250, xp: 60 } },
  { npc: 'lia', t: 'Granja Certificada Flarelet', d: 'Llega a nivel 8 con un Índice de seguridad de 85 o más. ¡Serás ejemplo para la región!', goal: { k: 'certify', n: 1 }, r: { c: 1000, xp: 200 } }
];

/* ---------- Misiones secundarias (plantillas) ----------
   type 'deliver': entrega items. type 'count': contador desde que aceptas. */
var SIDE = [
  { npc: 'rosa',  type: 'deliver', t: 'Sopa de la abuela', d: 'Necesito verduras para mi sopa del domingo.', items: ['zanahoria', 'tomate', 'maiz'], lvl: 1 },
  { npc: 'rosa',  type: 'deliver', t: 'Kermés del pueblo', d: '¿Me ayudas con algo para vender en la kermés?', items: ['huevo', 'pan', 'girasol'], lvl: 2 },
  { npc: 'beto',  type: 'deliver', t: 'Merienda', d: '¡Tengo hambre, tío!', items: ['zanahoria', 'huevo', 'leche', 'queso'], lvl: 1 },
  { npc: 'beto',  type: 'count',   t: 'Pequeño granjero', d: 'Enséñame a sembrar. ¡Siembra muchas cosas!', k: 'plant', base: 8, lvl: 1 },
  { npc: 'tomas', type: 'count',   t: 'Limpieza de temporada', d: 'Antes de la seca hay que limpiar maleza.', k: 'weeds', base: 6, lvl: 1 },
  { npc: 'tomas', type: 'count',   t: 'Entrenamiento', d: 'Practica: apaga fuego en varias casillas.', k: 'firesOut', base: 3, lvl: 1 },
  { npc: 'tomas', type: 'count',   t: 'Prevención primero', d: 'Atiende peligros antes de que se conviertan en incendio.', k: 'hazards', base: 3, lvl: 1 },
  { npc: 'lia',   type: 'count',   t: 'Datos de campo', d: 'Necesito lecturas: atiende peligros detectados por sensores.', k: 'sensorHz', base: 2, lvl: 3 },
  { npc: 'lia',   type: 'count',   t: 'Mapa de combustible', d: 'Amplía tus cortafuegos para el estudio de la región.', k: 'gravel', base: 4, lvl: 2 },
  { npc: 'ramon', type: 'count',   t: 'Buena racha', d: 'Cosecha mucho para llenar el granero.', k: 'harvest', base: 12, lvl: 1 },
  { npc: 'ramon', type: 'count',   t: 'Cliente frecuente', d: 'Entrega pedidos al camión.', k: 'orders', base: 3, lvl: 1 }
];

/* ---------- Logros ---------- */
var ACHIEVEMENTS = [
  { id: 'firstFire', n: 'Primer fuego apagado', d: 'Apaga una casilla en llamas.', k: 'firesOut', n2: 1 },
  { id: 'firefighter', n: 'Bombero honorario', d: 'Apaga 50 casillas en llamas.', k: 'firesOut', n2: 50 },
  { id: 'cleaner', n: 'Cero maleza', d: 'Limpia 50 matorrales.', k: 'weeds', n2: 50 },
  { id: 'prevent', n: 'Más vale prevenir', d: 'Atiende 25 peligros.', k: 'hazards', n2: 25 },
  { id: 'farmer', n: 'Manos de tierra', d: 'Cosecha 100 cultivos.', k: 'harvest', n2: 100 },
  { id: 'trader', n: 'Socio de la cooperativa', d: 'Entrega 20 pedidos.', k: 'orders', n2: 20 },
  { id: 'sensors', n: 'Red de sensores', d: 'Ten 4 sensores Flarelet.', k: 'has:sensor', n2: 4 },
  { id: 'helper', n: 'Buen vecino', d: 'Completa 10 misiones secundarias.', k: 'sides', n2: 10 },
  { id: 'land', n: 'Terrateniente', d: 'Compra 6 terrenos nuevos.', k: 'land', n2: 6 },
  { id: 'calm', n: 'Temporada sin humo', d: 'Pasa una temporada crítica completa sin ningún fuego.', k: 'cleanCrit', n2: 1 }
];

function xpNeed(l) { return 40 + l * l * 30; }
