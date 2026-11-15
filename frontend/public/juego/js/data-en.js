// English game data. Loaded after data.js; does nothing unless the language is English
// (Flarelet's saved preference or ?lang=en). Every Spanish text is also registered with the
// translator so saved games that still hold Spanish text show up in English too.
(function () {
  var I = window.__I18N; if (!I || I.lang !== 'en') return;
  function set(o, k, en) { if (o[k] !== undefined && en !== undefined) { I.add(o[k], en); o[k] = en; } }
  function nm(o, en) { I.name(o.n, en); set(o, 'n', en); }

  var S = {
    lluvias: ['Rainy season', 'Rains', 'Vegetation grows fast. Use the time to cut firebreaks before it dries out.'],
    seca: ['Dry season', 'Dry', 'The brush is drying out. Clear it and check for hazards every day.'],
    critica: ['Critical season', 'Critical', 'This is when Flarelet detects the most fires. Burn nothing and keep water ready.'],
    recuperacion: ['Recovery', 'Recovery', 'Repair the damage and get ready for the next cycle.']
  };
  SEASONS.forEach(function (s) { var e = S[s.id]; nm(s, e[0]); set(s, 'short', e[1]); I.name(s.short, e[1]); set(s, 'tip', e[2]); });

  var E = {
    lluvia: ['Rain', 'Puts out fires, slows the brush and waters the crops.'],
    calor: ['Heat wave', 'Hazards appear 70% more often and the brush dries twice as fast.'],
    viento: ['Strong wind', 'Fire spreads twice as fast in the direction of the wind.'],
    inspeccion: ['Fire inspection', 'If your Safety index is 70 or more at the end of the day, you earn 150 coins.']
  };
  for (var k in E) { nm(EVENTS[k], E[k][0]); set(EVENTS[k], 'd', E[k][1]); }

  var IT = { trigo: 'Wheat', zanahoria: 'Carrot', maiz: 'Corn', tomate: 'Tomato', girasol: 'Sunflower', calabaza: 'Pumpkin',
    huevo: 'Egg', leche: 'Milk', pan: 'Bread', queso: 'Cheese' };
  for (k in IT) { if (CROPS[k]) set(CROPS[k], 'n', IT[k]); nm(ITEMS[k], IT[k]); }
  I.name('maíz', 'corn'); I.name('huevos', 'eggs'); I.name('panes', 'loaves of bread');

  var H = {
    fogon: ['Unattended embers', 'Put out embers', 'Never leave the wood stove unattended, and douse the embers with water before bed.'],
    cables: ['Sparking wire', 'Fix the wire', 'Frayed wires and overloaded sockets cause short circuits. Fix them and don\'t overload extension cords.'],
    heno: ['Overheated hay', 'Air out the hay', 'Damp hay ferments and heats up on its own until it catches fire. Air it out and keep it away from heat.'],
    combustible: ['Fuel leak', 'Store the fuel', 'Keep gasoline and gas sealed, away from the house and from any heat source.'],
    quema: ['Trash burning', 'Put out the burning', 'Don\'t burn trash, especially in the wind: most rural fires start that way. Sort it, bury it or compost it.']
  };
  for (k in H) { nm(HAZARDS[k], H[k][0]); set(HAZARDS[k], 'fix', H[k][1]); set(HAZARDS[k], 'tip', H[k][2]); }
  I.add(WEED_TIP, WEED_TIP = 'Dry brush is fuel. Keep a clear strip around your buildings.');
  I.add(FIRE_TIP, FIRE_TIP = 'If a fire starts, act fast with water. A small fire goes out in seconds; a big one doesn\'t.');

  var B = {
    casa: ['House', 'Your home. The wood stove and the wiring need care.'],
    granero: ['Barn', 'Stores your harvest. Stored hay can heat up on its own.'],
    cobertizo: ['Tractor shed', 'This is where the tractor and the fuel are kept.'],
    basurero: ['Trash pile', 'Sometimes someone wants to "get rid of" the trash by burning it. Upgrade it to a compost bin.'],
    pozo: ['Well', 'Refills your water little by little.'],
    tanque: ['Water tank', '+30 max water. More water = more fires put out.'],
    sensor: ['Flarelet sensor', 'IoT kit for temperature, humidity and smoke. Detects hazards within 3 tiles as soon as they appear and gives you 50% more time.'],
    extintor: ['Extinguisher post', 'Fires within 2 tiles go out with one tap, without using water.'],
    aspersor: ['Sprinkler', 'Puts out fires within 2 tiles on its own (uses tank water).'],
    brigada: ['Fire brigade station', 'Volunteer firefighters: they handle one hazard every 25 s and fight fires across the whole farm.'],
    gallinero: ['Chicken coop', 'Feed the hens wheat and collect eggs. Watch out for the heat lamp.'],
    establo: ['Cow barn', 'Cows eat corn and give milk.'],
    panaderia: ['Bakery', 'Wood-fired oven: 2 wheat + 1 egg = bread.'],
    queseria: ['Cheese dairy', '2 milk = cheese. The most valuable product.']
  };
  for (k in B) { nm(BUILDINGS[k], B[k][0]); set(BUILDINGS[k], 'd', B[k][1]); }
  I.name('Compostera', 'Compost bin');

  var U = {
    compost: ['Compost bin', 'Swaps the trash pile for a compost bin: almost no more burning, and crops grow 10% faster.'],
    elec: ['Electrical inspection', 'An electrician checks the whole farm: -60% sparking wires.'],
    pajar: ['Ventilated hayloft', 'Ventilation and well-dried hay: -60% overheated hay.'],
    bodega: ['Safe fuel storage', 'Sealed drums kept away from the house: -70% leaks.'],
    estufa: ['Efficient stove', 'Closed stove with a chimney: -60% dangerous embers.'],
    bomba: ['Well pump', 'Water refills twice as fast.'],
    manguera: ['Reinforced hose', 'Each tap puts out more fire.'],
    pro: ['Flarelet Pro', 'The forecast shows 14 days instead of 6.'],
    sensorv2: ['Flarelet Kit v2', 'Sensors with radius 4 and twice the time to react.'],
    granero2: ['Bigger barn', '+40 storage capacity.'],
    granero3: ['Giant barn', '+60 storage capacity.'],
    riego: ['Drip irrigation', 'Crops grow 20% faster and use less water.']
  };
  UPGRADES.forEach(function (u) { var e = U[u.id]; if (!e) return; nm(u, e[0]); set(u, 'd', e[1]); });
  I.add('Prevención', 'Prevention'); I.add('Equipo', 'Equipment'); I.add('Granja', 'Farm');

  var N = { ramon: ['Grandpa Ramón', 'Ranch owner'], rosa: ['Mrs. Rosa', 'Neighbor'], tomas: ['Tomás', 'Volunteer firefighter'],
    lia: ['Dr. Lía', 'Flarelet scientist'], beto: ['Beto', 'Your nephew'] };
  for (k in N) { set(NPCS[k], 'n', N[k][0]); set(NPCS[k], 'role', N[k][1]); }

  var ST = [
    ['Welcome to the ranch', 'I\'m leaving you the ranch, kid. Start with the basics: sow wheat on the ploughed soil.'],
    ['First harvest', 'When the wheat turns golden, tap it to harvest it.'],
    ['The order truck', 'The co-op truck pays better than the market. Deliver your first order.'],
    ['Brush = fuel', 'I\'m Tomás, from the fire brigade. That dry brush is kindling for a fire. Clear 4 bushes.'],
    ['Watch for hazards', 'When you see smoke or a warning over a building, tap it to deal with it before it catches fire.'],
    ['Happy hens', 'Reach level 2 and build a chicken coop from the shop.'],
    ['Flarelet Kit', 'I\'m Lía, from Flarelet. Install a sensor near your buildings: you\'ll see hazards as soon as they appear.'],
    ['Breakfast for everyone', 'Uncle! Feed the hens wheat and collect 3 eggs.'],
    ['Firebreak strip', 'Use the firebreak tool to lay gravel where you don\'t want fire to pass. Make 6 tiles.'],
    ['Check the forecast', 'Open the Flarelet calendar to see when the critical season arrives.'],
    ['Survive the critical season', 'Get through 4 days of the critical season without losing any building to fire.'],
    ['Dairy cattle', 'Reach level 4 and build a cow barn.'],
    ['A prepared farm', 'Raise the Safety index to 80: sensors, water, firebreaks and no brush.'],
    ['Homemade bread', 'Build the bakery and bake 2 loaves of bread.'],
    ['Flarelet Certified Farm', 'Reach level 8 with a Safety index of 85 or more. You\'ll be an example for the whole region!']
  ];
  STORY.forEach(function (s, i) { if (ST[i]) { set(s, 't', ST[i][0]); set(s, 'd', ST[i][1]); } });

  var SD = [
    ['Grandma\'s soup', 'I need vegetables for my Sunday soup.'],
    ['Town fair', 'Can you help me with something to sell at the fair?'],
    ['Snack time', 'I\'m hungry, uncle!'],
    ['Little farmer', 'Teach me how to sow. Plant lots of things!'],
    ['Seasonal clean-up', 'Before the dry season we need to clear the brush.'],
    ['Training', 'Practice: put out fire on several tiles.'],
    ['Prevention first', 'Deal with hazards before they turn into a fire.'],
    ['Field data', 'I need readings: deal with hazards detected by sensors.'],
    ['Fuel map', 'Extend your firebreaks for the regional study.'],
    ['Lucky streak', 'Harvest a lot to fill the barn.'],
    ['Regular customer', 'Deliver orders to the truck.']
  ];
  SIDE.forEach(function (s, i) { if (SD[i]) { set(s, 't', SD[i][0]); set(s, 'd', SD[i][1]); } });

  var A = {
    firstFire: ['First fire out', 'Put out one burning tile.'], firefighter: ['Honorary firefighter', 'Put out 50 burning tiles.'],
    cleaner: ['Zero brush', 'Clear 50 bushes.'], prevent: ['Better safe than sorry', 'Deal with 25 hazards.'],
    farmer: ['Green thumb', 'Harvest 100 crops.'], trader: ['Co-op partner', 'Deliver 20 orders.'],
    sensors: ['Sensor network', 'Own 4 Flarelet sensors.'], helper: ['Good neighbor', 'Complete 10 side quests.'],
    land: ['Landowner', 'Buy 6 new plots.'], calm: ['Smoke-free season', 'Get through a whole critical season without a single fire.']
  };
  ACHIEVEMENTS.forEach(function (a) { var e = A[a.id]; if (!e) return; set(a, 'n', e[0]); set(a, 'd', e[1]); });
})();
