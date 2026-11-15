// English for Rancho Guardián. The game is written in Spanish; when Flarelet is set to English
// (same site, so it reads Flarelet's saved language) or the URL has ?lang=en, this file swaps every
// visible text in place: page text, buttons, aria labels, toasts, the tour, and canvas labels.
// js/data-en.js swaps the game data (crops, buildings, quests...) the same way.
(function () {
  var lang = 'es';
  try { lang = (JSON.parse(localStorage.getItem('flarelet-prefs') || '{}').lang) || 'es'; } catch (e) { }
  var q = new URLSearchParams(location.search).get('lang');
  if (q) lang = q;
  lang = String(lang).slice(0, 2).toLowerCase();
  window.__t = function (s) { return s; };
  window.__I18N = { lang: lang, add: function () { }, name: function () { } };
  if (lang !== 'en') return;
  document.documentElement.lang = 'en';

  // "Spanish => English". {#} is any number, {@} is the name of a crop, product, building, hazard,
  // upgrade, season or event. Numbers and names are filled back in the same order.
  var DICT = `
OK => OK
Hoy => Today
c/u => each
Bajo => Low
Moderado => Moderate
Alto => High
Extremo => Extreme
Riesgo bajo según el pronóstico Flarelet. => Low risk according to the Flarelet forecast.
Riesgo moderado según el pronóstico Flarelet. => Moderate risk according to the Flarelet forecast.
Riesgo alto según el pronóstico Flarelet. => High risk according to the Flarelet forecast.
Riesgo extremo según el pronóstico Flarelet. => Extreme risk according to the Flarelet forecast.
Humo => Smoke
Menú => Menu
Agua => Water
Agua: => Water:
Todo => All
Arar => Plow
Mano => Hand
Radio => Radius
Mover => Move
Libre => Empty
Panel => Panel
Estado => Status
Cerrar => Close
Logros => Achievements
Vender => Sell
Tienda => Shop
Sembrar => Sow
¡Jugar! => Play!
Pedidos => Orders
¡Listo! => Ready!
¡Vamos! => Let's go!
Recoger => Collect
Tu casa => Your house
¡Fuego! => Fire!
El pozo => The well
Monedas => Coins
Mejoras => Upgrades
Siembra => Sowing
Humedad => Humidity
Cosecha => Harvest
La Mano => The Hand
Cómpralo => Buy it
Cancelar => Cancel
Tu nivel => Your level
Colócalo => Place it
semillas => seeds
Te aviso => I'll let you know
Cosechas => Harvests
Producir => Produce
Producir: => Produce:
Entregar => Deliver
Entrega => Deliver
¡Genial! => Great!
cosechar => harvest
Misiones => Quests
construir => build
Continuar => Continue
Velocidad => Speed
Descartar => Discard
Seguridad => Safety
Producción => Production
La Tienda => The Shop
Toca Mano => Tap Hand
Jugar así => Play like this
Toca Arar => Tap Plow
Instálala => Install it
Alejar (-) => Zoom out (-)
Acercar (+) => Zoom in (+)
Elige {@} => Pick {@}
Elige {@} y luego toca tierra arada para sembrarla. => Pick {@}, then tap plowed soil to sow it.
{@} ×{#} => {@} ×{#}
Tócalo para abrirlo. => Tap it to open it.
Haz crecer tu rancho y protégelo del fuego con la ayuda de los sensores Flarelet. => Grow your ranch and protect it from fire with the help of Flarelet sensors.
Guarda el tractor y el combustible. Ojo con las fugas. => It stores the tractor and the fuel. Watch out for leaks.
Los residuos orgánicos se convierten en abono en lugar de quemarse. => Organic waste turns into compost instead of being burned.
Cortafuego => Firebreak
El granero => The barn
Arar ({#}) => Plow ({#})
Creciendo… => Growing…
Tienes {#} => You have {#}
Pronóstico => Forecast
Temporadas => Seasons
Sonido: Sí => Sound: On
Sonido: No => Sound: Off
Cómo jugar => How to play
Vender {#} => Sell {#}
¡Muy bien! => Well done!
Tienda (B) => Shop (B)
Capacidad: => Capacity:
Mano ({#}) => Hand ({#})
Temperatura => Temperature
Cómo se usa => How to use it
Maleza seca => Dry brush
¡Instalada! => Installed!
Instalada => Installed
{#} monedas => {#} coins
{#} moneda => {#} coin
Pedidos (P) => Orders (P)
¡Nivel {#}! => Level {#}!
Nivel {#} => Level {#}
Nv {#} => Lv {#}
Día {#} => Day {#}
Día {#} · {@} => Day {#} · {@}
{@}: => {@}:
EN VENTA => FOR SALE
Ya sé jugar => I already know how to play
¡Entendido! => Got it!
El basurero => The trash pile
La compostera => The compost bin
Recoger {#} => Collect {#}
Los pedidos => The orders
Abre Pedidos => Open Orders
Estadísticas => Stats
Toca Sembrar => Tap Sow
Toca Sembrar. => Tap Sow.
Abre Mejoras => Open Upgrades
Toca Mejoras. => Tap Upgrades.
Misiones (Q) => Quests (Q)
Guardar ahora => Save now
Misión actual => Current quest
Sembrar ({#}) => Sow ({#})
Con la mejora => With the upgrade
Nueva partida => New game
Cómo funciona => How it works
Abre la Tienda => Open the Shop
Seguir jugando => Keep playing
Toca Seguridad => Tap Safety
Desbloqueaste: => You unlocked:
Demoler (+{#}) => Demolish (+{#})
Terrenos tuyos => Your plots
Nivel requerido => Required level
verás {#} días. => you'll see {#} days.
Comprar por {#} => Buy for {#}
Toca la pestaña => Tap the tab
Velocidad: {#}× => Speed: {#}×
Día y temporada => Day and season
Toca la Tienda. => Tap the Shop.
Reparar por {#} => Repair for {#}
Abre el granero => Open the barn
Ara una casilla => Plow a tile
Limpia la maleza => Clear the brush
Coloca el tanque => Place the tank
Herramienta Arar => Plow tool
Lecturas en vivo => Live readings
Abre el edificio => Open the building
Compra el tanque => Buy the tank
Recorrido guiado => Guided tour
Peligros y fuego => Hazards and fire
Texto grande: Sí => Large text: On
Texto grande: No => Large text: Off
Menos movimiento: Sí => Reduced motion: On
Menos movimiento: No => Reduced motion: Off
Modo ligero (celulares lentos): Sí => Lite mode (slow phones): On
Modo ligero (celulares lentos): No => Lite mode (slow phones): Off
Vibrar con alertas: Sí => Vibrate on alerts: On
Vibrar con alertas: No => Vibrate on alerts: Off
Misión principal => Main quest
Gira tu teléfono => Turn your phone
Rancho Guardián se juega mejor en horizontal. => Rancho Guardián plays best in landscape.
Elige la semilla => Pick the seed
Volver al inicio => Back to the title screen
Cortafuego ({#}) => Firebreak ({#})
Casillas apagadas => Tiles put out
Precio en monedas => Price in coins
. Recarga: {#}/s. => . Refill: {#}/s.
Lista de imágenes => Image list
Lista de imágenes (assets) => Image list (assets)
Terrenos en venta => Plots for sale
Pantalla completa => Fullscreen
Malezas limpiadas => Brush cleared
Sensores Flarelet => Flarelet sensors
Sí, nueva partida => Yes, new game
Pestaña Seguridad => Safety tab
¿Empezar de cero? => Start over?
Se borrará tu progreso actual. => Your current progress will be erased.
¿Empezar una partida nueva? Se borrará el progreso guardado. => Start a new game? Your saved progress will be erased.
Toca esta pestaña. => Tap this tab.
Pedidos entregados => Orders delivered
Peligros atendidos => Hazards handled
Arar ({#} monedas) => Plow ({#} coins)
Cortafuego ({#} monedas) => Firebreak ({#} coins)
Sí, muéstrame todo => Yes, show me everything
Edificios perdidos => Buildings lost
¡Listo para jugar! => Ready to play!
Moverte por el mapa => Moving around the map
Pronóstico Flarelet => Flarelet forecast
Índice de seguridad => Safety index
Índice de seguridad contra incendios => Fire safety index
Siembra {#} casilla => Sow {#} tile
Siembra {#} casillas => Sow {#} tiles
Nivel y experiencia => Level and experience
Terreno por comprar => Land for sale
El camión de pedidos => The order truck
Velocidad del tiempo => Time speed
Sigue así, granjero. => Keep it up, farmer.
Misiones secundarias => Side quests
Dirección del viento => Wind direction
¡Peligro de incendio! => Fire hazard!
Historia · {#} de {#} => Story · {#} of {#}
{#} de {#} => {#} of {#}
¡Nueva semilla: {@}! => New seed: {@}!
¡Nuevo edificio: {@}! => New building: {@}!
¡Nueva mejora: {@}! => New upgrade: {@}!
¿Te muestro el rancho? => Shall I show you around the ranch?
Agua para apagar fuego => Water for fighting fires
{#} / {#} · Premio: {#} => {#} / {#} · Reward: {#}
Riesgos de este edificio => Hazards in this building
Ara {#} casilla de pasto => Plow {#} grass tile
Ara {#} casillas de pasto => Plow {#} grass tiles
Compra un tanque de agua => Buy a water tank
El cobertizo del tractor => The tractor shed
Pedidos de la cooperativa => Co-op orders
¡Ya puedes comprar terreno! => You can buy land now!
¡Bienvenido a Rancho Guardián! => Welcome to Rancho Guardián!
Retos especiales para coleccionar. => Special challenges to collect.
Llega a nivel {#} para comprarlo. => Reach level {#} to buy it.
Convierte pasto en tierra de cultivo. => Turns grass into farmland.
Este pronóstico imita el calendario de => This forecast mirrors the calendar at
, que usa datos reales de incendios de NASA FIRMS. => , which uses real fire data from NASA FIRMS.
Tócalo para ver lo que tienes guardado. => Tap it to see what you have stored.
Toca el botón con el precio para instalarla. => Tap the price button to install it.
Aquí está. => Here it is.
Cuando tengas {#} monedas, tócala. => When you have {#} coins, tap it.
Cuando tengas {#} monedas, lo compras aquí. => When you have {#} coins, you buy it here.
Cuesta {#} monedas. => It costs {#} coins.
Toca el precio para comprarlo. => Tap the price to buy it.
. Vender aquí paga el precio base; los pedidos pagan más. => . Selling here pays the base price; orders pay more.
Avanza la historia para que los vecinos te pidan ayuda. => Move the story forward and the neighbors will ask you for help.
Día {#} · Nivel {#} · Índice {#} · {#} peligros atendidos => Day {#} · Level {#} · Index {#} · {#} hazards handled
Elige una semilla y toca o arrastra sobre la tierra arada. => Pick a seed and tap or drag over the plowed soil.
Aquí están los equipos contra incendios. Toca "Seguridad". => Here is the firefighting equipment. Tap "Safety".
Primero compra un terreno que esté al lado de tu granja. => First buy a plot that is next to your farm.
Sin sensor: solo verás los peligros cuando ya salga humo. => No sensor: you'll only see hazards once they're already smoking.
La grava no arde. Rodea tus edificios para frenar el fuego. => Gravel doesn't burn. Surround your buildings to stop the fire.
Toca el trigo dorado para cosecharlo (también puedes arrastrar). => Tap the golden wheat to harvest it (you can also drag).
Cuesta {#} monedas y te da +{#} de agua para apagar fuegos. Tócalo. => It costs {#} coins and gives you +{#} water for fighting fires. Tap it.
Te alcanza el dinero: vamos a instalarla. => You have enough money: let's install it.
Te alcanza el dinero: vamos a comprarlo. => You have enough money: let's buy it.
Te muestro dónde está. => I'll show you where it is.
Te muestro dónde está y te aviso cuando te alcance. => I'll show you where it is and let you know when you can afford it.
Acelera el tiempo a {#}× o {#}× cuando esperas que crezcan los cultivos. => Speed time up to {#}× or {#}× while you wait for crops to grow.
Ahora toca Sembrar. Abajo aparecen las semillas que tienes desbloqueadas. => Now tap Sow. The seeds you've unlocked appear below.
Apaga solo los fuegos que estén a {#} casillas, usando agua de tu reserva. => Puts out fires within {#} tiles on its own, using water from your supply.
Atajos: {#}-{#} herramientas, B tienda, Q misiones, P pedidos, Esc cerrar. => Shortcuts: {#}-{#} tools, B shop, Q quests, P orders, Esc close.
Sube tu agua máxima en {#}. Con más agua puedes apagar más fuegos seguidos. => Raises your max water by {#}. With more water you can put out more fires in a row.
Flarelet: Rancho Guardián · proyecto para NASA Space Apps {#}. Datos reales en => Flarelet: Rancho Guardián · a NASA Space Apps {#} project. Real data at
Recarga tu agua. Con la mejora "Bomba del pozo" se recarga el doble de rápido. => Refills your water. With the "Well pump" upgrade it refills twice as fast.
Aquí está la historia y las misiones secundarias de los vecinos, con sus premios. => Here are the story and the neighbors' side quests, with their rewards.
El camión paga más que el mercado. => The truck pays more than the market.
Con Índice de seguridad {#}+ ganas {#}% extra. => With a Safety index of {#}+ you earn {#}% extra.
Bono por granja segura: +{#}% => Safe farm bonus: +{#}%
Toca una casilla de pasto verde de tu terreno, junto a la tierra café, para ararla. => Tap a green grass tile on your land, next to the brown soil, to plow it.
Velocidad, sonido, texto grande, modo ligero, guardar y este recorrido para repetirlo. => Speed, sound, large text, lite mode, saving, and this tour so you can repeat it.
Primero hay que preparar la tierra. Toca el botón Arar (cuesta {#} monedas por casilla). => First you need to prepare the soil. Tap the Plow button (it costs {#} coins per tile).
Aquí se guarda lo que cosechas. Tiene un límite de espacio que puedes ampliar con mejoras. => This is where your harvest is stored. It has a space limit that you can expand with upgrades.
Aquí ves lo que pide el camión. Cuando tienes todo, tocas "Entregar" y ganas monedas y XP. => Here you see what the truck wants. When you have everything, tap "Deliver" to earn coins and XP.
Soy Lía, de Flarelet. En la Tienda compras edificios de producción y de seguridad. Tócala. => I'm Lía, from Flarelet. In the Shop you buy production and safety buildings. Tap it.
Tarda {#} s en crecer, la semilla cuesta {#} y se vende a {#} monedas. => It takes {#} s to grow, the seed costs {#} and it sells for {#} coins.
Ahora tienes más agua. Así funcionan todos los edificios: Tienda → elegir → tocar una casilla libre. => Now you have more water. Every building works like this: Shop → pick → tap an empty tile.
Junta monedas cosechando y entregando pedidos. Cuando te alcance, te traigo de nuevo para comprarlo. => Earn coins by harvesting and delivering orders. When you can afford it, I'll bring you back here to buy it.
Los brigadistas atienden un peligro cada {#} segundos y ayudan a combatir el fuego en toda la granja. => The firefighters handle one hazard every {#} seconds and help fight fire across the whole farm.
Te dice qué días vienen calor, viento o lluvia y cuándo llega la temporada crítica. ¡Prepárate antes! => It tells you which days bring heat, wind or rain, and when the critical season arrives. Get ready ahead of time!
Toca un espacio libre en tu terreno. Los sensores y extintores funcionan mejor cerca de tus edificios. => Tap an empty spot on your land. Sensors and extinguishers work best near your buildings.
Toca un espacio libre en tu terreno (ocupa {#}×{#} casillas). Los sensores y extintores funcionan mejor cerca de tus edificios. => Tap an empty spot on your land (it takes {#}×{#} tiles). Sensors and extinguishers work best near your buildings.
Si hay fuego a {#} casillas o menos, con un toque se apaga sin gastar agua. Ponlo entre tus edificios. => If there's fire {#} tiles away or closer, one tap puts it out without using water. Put it between your buildings.
La cocina de leña y los cables pueden causar incendios. Si ves un aviso encima, tócalo para atenderlo. => The wood stove and the wiring can start fires. If you see a warning above it, tap it to deal with it.
Aquí ves tu misión actual de la historia. Cuando la completes, brilla: tócala para reclamar el premio. => Here's your current story quest. When you complete it, it glows: tap it to claim the reward.
Esta maleza es combustible: el fuego se propaga por ella. Tócala con la Mano para limpiarla y ganar XP. => This brush is fuel: fire spreads through it. Tap it with the Hand to clear it and earn XP.
Lluvias → Seca → Crítica → Recuperación. Revisa el pronóstico y prepárate antes de la temporada crítica. => Rains → Dry → Critical → Recovery. Check the forecast and get ready before the critical season.
Cada semilla dice su precio y cuánto tarda en crecer. El trigo es barato y rápido. Ya está seleccionado. => Each seed shows its price and how long it takes to grow. Wheat is cheap and fast. It's already selected.
Toca casillas de tierra arada para sembrar trigo. Puedes arrastrar el dedo para sembrar varias seguidas. => Tap plowed soil tiles to sow wheat. You can drag your finger to sow several in a row.
Cosecha, limpia maleza, atiende peligros, apaga fuego y abre edificios. Puedes arrastrar para cosechar varias. => Harvests, clears brush, handles hazards, puts out fire and opens buildings. You can drag to harvest several.
Arrastra con el mouse para moverte (o usa las flechas / WASD) y usa la rueda o los botones + y − para el zoom. => Drag with the mouse to move around (or use the arrows / WASD) and use the wheel or the + and − buttons to zoom.
Arrastra con un dedo para moverte por el mapa y pellizca con dos dedos (o usa + y −) para acercar o alejar. => Drag with one finger to move around the map and pinch with two fingers (or use + and −) to zoom in or out.
La Mano sirve para casi todo: cosechar, quitar maleza, atender peligros, apagar fuego y abrir edificios. Tócala. => The Hand does almost everything: harvest, clear brush, handle hazards, put out fire and open buildings. Tap it.
Sin sensor, los peligros solo se ven cuando ya echan humo. Con sensor te avisan al instante y tienes más tiempo. => Without a sensor, hazards only show once they're already smoking. With a sensor you're warned right away and have more time.
El trigo tarda {#} segundos. Para el recorrido lo hago crecer al instante. Cuando está dorado y listo, se cosecha. => Wheat takes {#} seconds. For the tour I'll make it grow instantly. When it's golden and ready, you harvest it.
Desde aquí vendes tus productos al mercado. Pero ojo: el camión de pedidos paga más. Guarda lo que pidan los pedidos. => From here you sell your products at the market. But careful: the order truck pays more. Keep what the orders ask for.
Sube con sensores, agua, cortafuegos y mejoras de prevención. Baja con maleza, peligros y fuego. Con {#}+ ganas bonos. => It goes up with sensors, water, firebreaks and prevention upgrades. It goes down with brush, hazards and fire. At {#}+ you earn bonuses.
Con monedas aras, siembras, construyes, compras mejoras y terreno. Las ganas vendiendo tu cosecha y entregando pedidos. => Coins let you plow, sow, build, and buy upgrades and land. You earn them by selling your harvest and delivering orders.
Mantuviste tu rancho productivo y seguro frente al fuego. Ahora tu granja es ejemplo de prevención para toda la región. => You kept your ranch productive and safe from fire. Now your farm is a model of prevention for the whole region.
Este edificio se quemó. => This building burned down.
Mejoras permanentes: compostera, revisión eléctrica, bomba del pozo, granero más grande… Muchas reducen los peligros de incendio. => Permanent upgrades: compost bin, electrical inspection, well pump, bigger barn… Many of them reduce fire hazards.
Sirve para apagar fuegos: con la Mano tocas el fuego y gastas agua. El pozo la recarga poco a poco y los tanques aumentan el máximo. => It's for putting out fires: tap the fire with the Hand and it uses water. The well refills it little by little and tanks raise the maximum.
Usa {#} {@} para hacer {@} en {#} s. => Uses {#} {@} to make {@} in {#} s.
Usa {#} {@} + {#} {@} para hacer {@} en {#} s. => Uses {#} {@} + {#} {@} to make {@} in {#} s.
Puedes poner hasta {#} en cola. => You can queue up to {#}.
Si el botón está gris, te faltan ingredientes en el granero. => If the button is gray, you're missing ingredients in the barn.
Cada tarjeta muestra lo que necesitas (verde = ya lo tienes) y cuánto pagan. Si un pedido no te conviene, lo descartas y llega otro. => Each card shows what you need (green = you already have it) and how much it pays. If an order isn't worth it, discard it and another one arrives.
Cuando esté listo verás un ícono encima del edificio: tócalo para recoger. => When it's ready you'll see an icon above the building: tap it to collect.
{@} se vende a {#} monedas o sirve para pedidos y recetas. => {@} sells for {#} coins or can be used for orders and recipes.
Toca una casilla libre de tu terreno (por ejemplo, junto al granero) para colocarlo. Si te equivocas, luego puedes moverlo tocándolo. => Tap an empty tile on your land (for example, next to the barn) to place it. If you make a mistake, you can move it later by tapping it.
Soy Tomás, de la brigada. Con esta herramienta pones grava: el fuego no puede pasar por ahí. Haz franjas entre el bosque y tus edificios. => I'm Tomás, from the fire brigade. This tool lays gravel: fire can't get across it. Make strips between the woods and your buildings.
A veces alguien quiere quemar la basura: ¡es una de las causas más comunes de incendios! Con la mejora Compostera casi desaparece ese peligro. => Sometimes someone wants to burn the trash: it's one of the most common causes of fires! With the Compost bin upgrade that hazard almost disappears.
Un terreno nuevo de {#}×{#} casillas para sembrar y construir. Más terreno también es más pasto que vigilar: limpia la maleza y abre cortafuegos. => A new {#}×{#}-tile plot to farm and build on. More land also means more grass to watch: clear the brush and cut firebreaks.
Un terreno nuevo de => A new plot of
casillas para sembrar y construir. Más terreno también es más pasto que vigilar: limpia la maleza y abre cortafuegos. => tiles to farm and build on. More land also means more grass to watch: clear the brush and cut firebreaks.
Ganas experiencia (XP) cosechando, cumpliendo misiones y protegiendo la granja. Cada nivel desbloquea cultivos, edificios, mejoras y terrenos nuevos. => You earn experience (XP) by harvesting, completing quests and protecting the farm. Each level unlocks new crops, buildings, upgrades and land.
Se estaciona en el camino. Cuando tiene una moneda encima es porque puedes entregar un pedido: tócalo. Al entregar, se va y vuelve con un pedido nuevo. => It parks on the road. When it has a coin above it, you can deliver an order: tap it. After you deliver, it leaves and comes back with a new order.
El pasto oscuro con árboles todavía no es tuyo. Los carteles muestran el nivel y las monedas que necesitas para comprar esa parcela y agrandar tu granja. => The dark grass with trees isn't yours yet. The signs show the level and coins you need to buy that plot and grow your farm.
Te enseño en {#} minutos dónde está todo y cómo se juega: arar, sembrar, cosechar, vender, pedidos, tienda, peligros y fuego. Al terminar ganas {#} monedas. => In {#} minutes I'll show you where everything is and how to play: plowing, sowing, harvesting, selling, orders, the shop, hazards and fire. You earn {#} coins at the end.
Mide qué tan preparada está tu granja contra incendios: sensores, agua, cortafuegos, poca maleza y mejoras lo suben. Con {#} o más los pedidos pagan {#}% extra. => It measures how ready your farm is against fire: sensors, water, firebreaks, little brush and upgrades raise it. At {#} or more, orders pay {#}% extra.
Vigila un radio de {#} casillas: los peligros aparecen marcados apenas empiezan y tienes más tiempo para atenderlos. Ponlo cerca de la casa, el granero y el cobertizo. => It watches a {#}-tile radius: hazards are marked as soon as they start and you get more time to deal with them. Put it near the house, the barn and the shed.
Toca un cartel "EN VENTA" junto a tu granja para comprar esa parcela. Cada compra cuesta un poco más y pide más nivel. Más terreno = más espacio para cultivar y construir. => Tap a "FOR SALE" sign next to your farm to buy that plot. Each purchase costs a bit more and needs a higher level. More land = more room to farm and build.
Mapa de tu rancho. Toca para cosechar o atender peligros, arrastra para mover la cámara, pellizca o usa + y − para el zoom. En PC también puedes mover la cámara con las flechas o WASD. => Map of your ranch. Tap to harvest or handle hazards, drag to move the camera, pinch or use + and − to zoom. On PC you can also move the camera with the arrows or WASD.
Soy Ramón. Te voy a mostrar todo lo que hay en la pantalla y cómo se juega. El tiempo se detiene mientras te explico. Puedes saltar el recorrido cuando quieras y repetirlo desde el Menú. => I'm Ramón. I'll show you everything on the screen and how to play. Time stops while I explain. You can skip the tour whenever you like and repeat it from the Menu.
Cada día dura poco más de un minuto. Las temporadas cambian: en la seca y la crítica hay muchos más incendios. La flecha indica hacia dónde sopla el viento: el fuego se extiende hacia allá. => Each day lasts a little over a minute. The seasons change: there are many more fires in the dry and critical seasons. The arrow shows where the wind is blowing: fire spreads that way.
Cuando aparezca un aviso sobre un edificio (humo, chispas, fugas), tócalo con la Mano antes de que se prenda. Si hay fuego, tócalo para apagarlo con agua. Te avisaré la primera vez que pase. => When a warning appears over a building (smoke, sparks, leaks), tap it with the Hand before it catches fire. If there's fire, tap it to put it out with water. I'll let you know the first time it happens.
Sigue la misión principal (arriba a la izquierda). Cada vez que subas de nivel te mostraré lo nuevo que desbloqueaste y, si te alcanza el dinero, te llevo a comprarlo y te explico cómo usarlo. ¡Suerte, guardián! => Follow the main quest (top left). Every time you level up I'll show you what you unlocked and, if you can afford it, take you to buy it and explain how to use it. Good luck, guardian!
Ese aviso sobre el edificio es un peligro. Tócalo con la Mano para atenderlo antes de que se convierta en fuego. => That warning over the building is a hazard. Tap it with the Hand to deal with it before it turns into fire.
Toca el aviso => Tap the warning
Toca el fuego con la Mano para echarle agua. Si se extiende, empieza por los bordes que van hacia tus edificios. El viento lo empuja en la dirección de la flecha. => Tap the fire with the Hand to pour water on it. If it spreads, start with the edges heading toward your buildings. The wind pushes it in the direction of the arrow.
Apaga el fuego => Put out the fire
Hazlo para continuar => Do it to continue
Saltar paso => Skip step
Siguiente => Next
Saltar recorrido => Skip tour
Primero empieza o carga una partida. => Start or load a game first.
¡Llegó el camión con un pedido nuevo! => The truck arrived with a new order!
¡La maleza seca se prendió! => The dry brush caught fire!
Sensor Flarelet: => Flarelet sensor:
{#} °C, humedad {#}%. {@} en {@}. => {#} °C, humidity {#}%. {@} at the {@}.
¡Incendio en {@}! => Fire at the {@}!
{@} sin atender. ¡Usa agua! => Not handled in time: {@}. Use water!
Perdiste: {@}. => Lost: {@}.
Tócalo para repararlo. => Tap it to repair it.
Inspección aprobada. => Inspection passed.
+{#} monedas por tener la granja preparada. => +{#} coins for having a prepared farm.
Inspección: tu Índice era {#}. Necesitas {#}. ¡La próxima! => Inspection: your Index was {#}. You need {#}. Next time!
¡Misión completada! => Quest complete!
Logro: => Achievement:
Te faltan productos para esta misión. => You're missing products for this quest.
La brigada atendió: {@}. => The brigade handled: {@}.
¡Sin agua! Espera que el pozo recargue o construye tanques. => Out of water! Wait for the well to refill or build tanks.
¡Granero lleno! Vende o entrega pedidos. => Barn full! Sell or deliver orders.
¡Granero lleno! => Barn full!
No te alcanzan las monedas. => You don't have enough coins.
Toca una casilla libre para colocar: {@}. (Esc para cancelar) => Tap an empty tile to place: {@}. (Esc to cancel)
Toca dónde quieres mover {@}. => Tap where you want to move the {@}.
Pedido entregado: +{#} monedas => Order delivered: +{#} coins
Pedido entregado: +{#} monedas (incluye bono de seguridad) => Order delivered: +{#} coins (includes safety bonus)
¡Terreno comprado! => Land purchased!
Tu granja creció. => Your farm grew.
Mejora instalada: => Upgrade installed:
{@} reparado. => {@} repaired.
Partida guardada. => Game saved.
¡Bienvenido de vuelta! => Welcome back!
¡Recorrido completado! => Tour complete!
+{#} monedas y +{#} XP => +{#} coins and +{#} XP
Nuevo pedido en camino… => New order on the way…
¡Reclamar! => Claim!
Reclamar => Claim
¡Toca para reclamar! => Tap to claim!
Granja Certificada => Certified Farm
Granja Certificada Flarelet => Flarelet Certified Farm
¡Granja Certificada Flarelet! => Flarelet Certified Farm!
¡Historia completa! => Story complete!
Sigue mejorando tu rancho => Keep improving your ranch
Tu granja está certificada. ¡Eres ejemplo para toda la región! => Your farm is certified. You're an example for the whole region!
Completaste la historia. => You completed the story.
Pronto llegarán nuevos encargos… => New requests will arrive soon…
Requiere anterior => Requires previous
El granero está vacío. ¡A cosechar! => The barn is empty. Time to harvest!
En iPhone: toca Compartir → "Agregar a pantalla de inicio" para jugar en pantalla completa. => On iPhone: tap Share → "Add to Home Screen" to play in full screen.
Este edificio está vigilado por un sensor Flarelet. => This building is watched by a Flarelet sensor.
Descargar CSV => Download CSV
Recargar => Reload
Volver => Back
Copiar prompt => Copy prompt
¡Copiado! => Copied!
Agua llena => Water full
Todo el terreno comprado => All land purchased
Todas las mejoras instaladas => All upgrades installed
Juego desbloqueado al 100% => Game 100% unlocked
`;
  // Patterns for text that carries free-form parts (quest titles, region names).
  var PATTERNS = [
    [/^Datos reales de Flarelet(.*)$/, 'Real data from Flarelet$1'],
    [/^Nueva misión de (.+)$/, 'New quest from $1'],
    [/^Misión lista: (.+)$/, 'Quest ready: $1'],
    [/^(.+) — reclama tu premio\.$/, '$1 — claim your reward.'],
    [/^(.+) reparado\.$/, '$1 repaired.']
  ];

  var EX = {}, NAMES = {}, nameRe = null;
  function norm(s) { return String(s).replace(/\s+/g, ' ').trim(); }
  function add(es, en) { es = norm(es); if (es && en != null && (es !== en || es.indexOf('{@}') >= 0)) EX[es] = String(en); }
  DICT.split('\n').forEach(function (l) { var i = l.indexOf(' => '); if (i > 0) add(l.slice(0, i), l.slice(i + 4)); });
  function name(es, en) { if (!es || !en) return; NAMES[norm(es).toLowerCase()] = en; NAMES[norm(en).toLowerCase()] = en; nameRe = null; }

  var NUM = /\d+(?:[.,]\d+)*/g;
  function fillNum(t, nums) { var i = 0; return t.replace(/\{#\}/g, function () { var n = nums[i++]; return n === undefined ? '' : /^\d{1,3}(\.\d{3})+$/.test(n) ? n.replace(/\./g, ',') : n; }); }
  function namesRe() {
    if (nameRe) return nameRe;
    var ks = Object.keys(NAMES).sort(function (a, b) { return b.length - a.length; }).map(function (k) { return k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
    nameRe = ks.length ? new RegExp('(^|[^\\p{L}])(' + ks.join('|') + ')(?![\\p{L}])', 'giu') : /$^/;
    return nameRe;
  }
  function one(k) {
    if (EX[k] !== undefined) return EX[k];
    var nums = k.match(NUM) || [], t = k.replace(NUM, '{#}');
    if (nums.length && EX[t] !== undefined) return fillNum(EX[t], nums);
    var found = [];
    var tn = k.replace(namesRe(), function (m, pre, nm) {
      var en = NAMES[nm.toLowerCase()];
      if (nm.toLowerCase() !== en.toLowerCase() && nm.charAt(0) === nm.charAt(0).toLowerCase()) en = en.toLowerCase();
      if (nm.toLowerCase() === en.toLowerCase()) en = nm;
      found.push(en); return pre + '{@}';
    });
    if (found.length) {
      var nums2 = tn.match(NUM) || [], t2 = tn.replace(NUM, '{#}');
      if (EX[t2] !== undefined) { var j = 0; return fillNum(EX[t2], nums2).replace(/\{@\}/g, function () { return found[j++] || ''; }); }
    }
    for (var p = 0; p < PATTERNS.length; p++) if (PATTERNS[p][0].test(k)) return k.replace(PATTERNS[p][0], PATTERNS[p][1]);
    return null;
  }
  function lead(k) {   // keeps leading icons/symbols such as ⚠ 🔒 ✔ 📡
    var r = one(k); if (r != null) return r;
    var m = k.match(/^([^\p{L}\p{N}¡¿"+(,.:]+)(.+)$/u);
    if (m) { r = one(m[2]); if (r != null) return m[1] + r; }
    return null;
  }
  function tr(s) {
    var k = norm(s);
    if (!k || !/[\p{L}]/u.test(k)) return null;
    var r = lead(k);
    if (r == null) {   // long texts built from several sentences: translate each one
      var parts = k.split(/(?<=[.!?…])\s+(?=[¡¿"+\p{Lu}\d⚠])/u);
      if (parts.length > 1) {
        var hit = false;
        parts = parts.map(function (p) { var x = lead(p); if (x != null) { hit = true; return x; } return p; });
        if (hit) r = parts.join(' ');
      }
    }
    if (r == null) {
      var dots = k.split(' · ');
      if (dots.length > 1) {
        var hit2 = false;
        dots = dots.map(function (p) { var x = lead(p); if (x != null) { hit2 = true; return x; } return p; });
        if (hit2) r = dots.join(' · ');
      }
    }
    if (r == null || r === k) return null;
    var a = s.match(/^\s*/)[0], b = s.match(/\s*$/)[0];
    return a + r + b;
  }
  window.__I18N = { lang: lang, add: add, name: name, tr: tr };
  window.__t = function (s) { return tr(s) || s; };

  var done = new WeakMap(), ATTR = ['aria-label', 'title', 'placeholder', 'alt'];
  function text(n) { if (done.get(n) === n.data) return; var o = tr(n.data); if (o && o !== n.data) n.data = o; done.set(n, n.data); }
  function attrs(el) { for (var i = 0; i < ATTR.length; i++) { var v = el.getAttribute(ATTR[i]); if (v) { var o = tr(v); if (o && o !== v) el.setAttribute(ATTR[i], o); } } }
  function walk(root) {
    if (root.nodeType === 3) { text(root); return; }
    if (root.nodeType !== 1) return;
    if (root.tagName === 'SCRIPT' || root.tagName === 'STYLE') return;
    attrs(root);
    var els = root.querySelectorAll('[aria-label],[title],[placeholder],[alt]');
    for (var i = 0; i < els.length; i++) attrs(els[i]);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: function (n) { var p = n.parentNode; return p && (p.tagName === 'SCRIPT' || p.tagName === 'STYLE') ? 2 : 1; } });
    for (var n = w.nextNode(); n; n = w.nextNode()) text(n);
  }
  function start() {
    walk(document.body);
    new MutationObserver(function (list) {
      list.forEach(function (m) {
        if (m.type === 'characterData') text(m.target);
        else if (m.type === 'attributes') attrs(m.target);
        else m.addedNodes.forEach(walk);
      });
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  var _c = window.confirm; window.confirm = function (s) { return _c.call(window, window.__t(String(s))); };
})();
