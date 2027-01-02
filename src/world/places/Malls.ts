import type { MallPlan, Unit } from './Mall';

/** The shopping centres one can walk through. What is measured, published and invented about them: see Mall.ts and the wiki. Names of shops and people are invented. */
const C = (name: string, paper: string): Unit => ['clothes', name, paper];

export const EUROVEA: MallPlan = {
  id: 'eurovea-mall', sk: 'Eurovea', en: 'Eurovea', b: 1079311826, door: [14852.8, 36317.7], w: 36, storey: 3.45, top: 6.45, colour: 0x1f4f7a, board: 'EUROVEA', seed: 711,
  ramp: { b: 1079311826, at: [14887.1, 36319.8] }, market: 'POTRAVINY U DUNAJA',
  shops: [C('MÓDA NÁBREŽIE', '#26292d'), ['jewels', 'ZLATÝ DUNAJ', '#8a6a2a'], ['beauty', 'VOŇAVKA', '#a8457a'], ['phones', 'MOBILÁREŇ', '#1f5fae'], ['shoes', 'ČIŽMIČKA', '#8a4a2a'], C('LODENICA', '#1f3f6a'),
    ['books', 'PREČÍTANÉ', '#3a5a3f'], ['toys', 'MACKO', '#c8352c'], C('ŠATNÍK', '#6a3a6a'), ['sport', 'DO KOPCA', '#2f7d4a'], C('RIFĽOVKA', '#2f4f8f'), ['shoes', 'OPÄTOK', '#b8342c'], ['beauty', 'MYDLÁREŇ', '#3f8a8a'], ['phones', 'NABÍJAČKA', '#3a3f44']],
  food: { name: 'JEDÁLEŇ S VÝHĽADOM', hello: ['Výhľad na Dunaj je v cene. Preto tá cena.', 'The view of the Danube is included in the price. Hence the price.'], dishes: ['coffee', 'pizza', 'soup', 'wine', 'icecream'] },
  lines: [['Vitajte v Eurovei. Po nábreží vľavo, po zľavách vpravo.', 'Welcome to Eurovea. The embankment is on the left, the sales are on the right.'], ['Prišli sme sa len prejsť. To bolo pred troma taškami.', 'We only came for a walk. That was three bags ago.'],
    ['Z tejto lavičky už štvrtú hodinu pozerám na manželku. Skúša tretie šaty.', 'From this bench I have been watching my wife for four hours. She is trying on her third dress.'], ['Tisíce miest a ja si pamätám len, že bolo sivé.', 'Thousands of spaces, and all I remember is that it was grey.']],
  errands: {
    hall: { r: 1.8, icon: 'photo', sk: 'Odfotiť sa ako influencer', en: 'Take a selfie like an influencer', seconds: 6, pose: 'photo', hp: 5, title: ['TRI LAJKY', 'THREE LIKES'], text: ['Jeden od mamy, jeden od teba a jeden z Gajár.', 'One from your mum, one from yourself and one from Gajary.'] },
    up: { r: 1.8, icon: 'bag', sk: 'Vyskúšať si oblek za tisíc eur', en: 'Try on a suit for a thousand euros', seconds: 7, pose: 'throw', does: 'dress' },
  },
};

export const NIVY: MallPlan = {
  id: 'nivy-mall', sk: 'Nivy Centrum', en: 'Nivy Centrum', b: 710000829898609, door: [15057.2, 35661.9], w: 36, storey: 4.45, top: 8.7, colour: 0x3f7d3a, board: 'NIVY', seed: 721,
  ramp: { b: 770000829898609, at: [15114.6, 35670.7] }, market: 'TRŽNICA NIVY',
  shops: [['shoes', 'DO AUTOBUSU', '#2f4f6a'], C('KONFEKCIA', '#7a3a4a'), ['books', 'CESTOVNÝ PORIADOK', '#1f3f6a'], ['phones', 'SIGNÁL', '#1f5fae'], ['beauty', 'PENA', '#3f8a8a'], ['toys', 'AUTÍČKO', '#e07a2c'],
    C('POSLEDNÝ SPOJ', '#26292d'), ['sport', 'BEH PO STRECHE', '#3f9f5a'], ['jewels', 'CINGRLÁTKO', '#6a4a8a'], C('PONOŽKA', '#b8342c'), ['shoes', 'PODPÄTOK', '#8a4a2a'], ['books', 'ZÁLOŽKA', '#3a5a3f'], ['beauty', 'KREMÍK', '#a8457a'], C('VELKÁ VEĽKOSŤ', '#3a3f44')],
  food: { name: 'POSLEDNÁ VEČERA PRED ODCHODOM', hello: ['Jete tu, alebo vám o dve minúty odchádza?', 'Eating here, or does yours leave in two minutes?'], dishes: ['sausage', 'soup', 'coffee', 'beer', 'schnitzel'] },
  lines: [['Autobusy sú dole, obchody tu, tráva na streche. Áno, na streche.', 'Buses are downstairs, shops are here, the grass is on the roof. Yes, on the roof.'], ['Autobus mi ide o šiestej. Ráno.', 'My bus leaves at six. In the morning.'],
    ['Na streche behajú. Ja bežím len na autobus.', 'People go running on the roof. I only run for the bus.'], ['Hľadám nástupište štyridsať. Toto je zas len garáž.', 'I am looking for platform forty. This is just the car park again.']],
  errands: {
    hall: { r: 1.8, icon: 'bus', sk: 'Zaspať pri čakaní na autobus', en: 'Nod off waiting for the bus', seconds: 8, pose: 'sit', hp: 20, title: ['UŠIEL TI', 'YOU MISSED IT'], text: ['Ďalší ide o hodinu. Aspoň si sa vyspal.', 'The next one goes in an hour. At least you had some sleep.'] },
    up: { r: 1.8, icon: 'climb', sk: 'Rozcvičiť sa na behanie po streche', en: 'Warm up for a run on the roof', strokes: 8, pose: 'press', hp: 20, title: ['ROZCVIČENÝ', 'WARMED UP'], text: ['Dráha na streche má 550 metrov. Stačilo sa na ňu pozrieť.', 'The track on the roof is 550 metres long. Looking at it was enough.'] },
  },
};

export const AUPARK: MallPlan = {
  id: 'aupark-mall', sk: 'Aupark', en: 'Aupark', b: 8000004227, door: [13677, 37158.6], w: 28, thick: 0.98, storey: 4.45, top: 8.7, colour: 0xb8342c, board: 'AUPARK', seed: 731,
  ramp: { b: 8000004227, at: [13657.2, 37152.6] }, market: 'POTRAVINY SAD',
  shops: [C('PANELÁK', '#26292d'), ['toys', 'LOPTIČKA', '#e07a2c'], ['jewels', 'PRSTIENOK', '#6a4a8a'], ['phones', 'ČIERNA SKRINKA', '#3a3f44'], ['beauty', 'PARFUMERKA', '#a8457a'], C('KABÁTIK', '#2f4f6a'),
    ['books', 'KNIHOMOĽ', '#3a5a3f'], ['sport', 'PODRAŽKA', '#2f7d4a'], ['shoes', 'LAKOVKA', '#8a4a2a'], C('SVADOBNÝ HOSŤ', '#7a3a4a'), ['toys', 'STAVEBNICA', '#1f5fae'], ['beauty', 'KULMA', '#3f8a8a'], C('SOBOTA', '#b8342c'), ['phones', 'OBAL', '#1f3f6a']],
  food: { name: 'POPCORN A SPOL.', hello: ['Pukance malé, stredné a hypotéka.', 'Popcorn small, medium or on a mortgage.'], dishes: ['hotdog', 'pizza', 'kofola', 'icecream', 'coffee'] },
  lines: [['Vitajte v Auparku. Sad Janka Kráľa je vonku a je zadarmo.', 'Welcome to Aupark. Janko Kráľ park is outside and it is free.'], ['Sadni si. Muži tu čakajú od dvetisíc jedna.', 'Have a seat. Husbands have been waiting here since two thousand and one.'],
    ['Film bol výborný. Aspoň tie reklamy, čo som videla.', 'The film was excellent. At least the adverts I saw.'], ['Keby som si pamätal písmeno! Začínalo sa to na P. Ako Petržalka.', 'If only I remembered the letter! It began with P. Like Petržalka.']],
  errands: {
    hall: { r: 1.8, icon: 'ride', sk: 'Odviezť sa na detskom autíčku', en: 'Ride the coin-operated car', price: 1, seconds: 8, pose: 'sit', hp: 5, title: ['BRM!', 'VROOM!'], text: ['Za tebou stojí rad detí a jeden otecko.', 'There is a queue of children behind you, and one dad.'] },
    up: { r: 1.8, icon: 'play', sk: 'Ísť do kina', en: 'Go to the cinema', price: 9, seconds: 12, pose: 'sit', hp: 25, title: ['KONIEC', 'THE END'], text: ['Dvadsaťpäť minút reklám a potom aj kúsok filmu.', 'Twenty-five minutes of adverts, and then even a bit of film.'] },
  },
};

export const GALERIA: MallPlan = {
  id: 'galeria-mall', sk: 'Galéria Petržalka', en: 'Galéria Petržalka', b: 1124490918, door: [12801.9, 39822.6], w: 36, storey: 4.45, top: 8.7, colour: 0x6a3a7a, board: 'GALÉRIA', seed: 741,
  ramp: { b: 1124490918, at: [12773.5, 39794.6] }, market: 'NÁKUP POD PANELÁKOM',
  shops: [C('TEPLÁKY', '#3a3f44'), ['shoes', 'PAPUČKA', '#8a4a2a'], ['beauty', 'DROGÉRKA', '#3f8a8a'], ['toys', 'KOCKA', '#f0a020'], ['phones', 'SERVIS DISPLEJOV', '#1f5fae'], ['books', 'ZOŠIT A PERO', '#1f3f6a'],
    C('DRUHÁ ŠANCA', '#2f7d4a'), ['sport', 'PINGPONG', '#b8342c'], ['jewels', 'RETIAZKA', '#8a6a2a'], C('BUNDA', '#26292d'), ['shoes', 'GUMÁK', '#3a5a3f'], ['beauty', 'NECHTY DO HODINY', '#a8457a'], ['toys', 'PLYŠ', '#e07a2c'], C('SVETRÍK', '#7a3a4a')],
  food: { name: 'BUFET U SUSEDY', hello: ['Langoš s cesnakom? Do výťahu potom nechoďte.', 'A lángos with garlic? Do not take the lift afterwards.'], dishes: ['beer', 'hotdog', 'cheese', 'kofola', 'coffee'] },
  lines: [['V galérii nevisí ani jeden obraz. Nepýtajte sa, prosím.', 'There is not a single picture in this gallery. Please do not ask.'], ['Ja som tu v teplákoch doma. Bývam oproti.', 'In my tracksuit I am at home here. I live across the road.'],
    ['Bežte, bežte, rožky majú len do desiatej!', 'Hurry up, the rolls are only there until ten!'], ['Pred domom miesto nie je, tak parkujem tu. Od apríla.', 'There is no space in front of the house, so I park here. Since April.']],
  errands: {
    hall: { r: 1.8, icon: 'talk', sk: 'Ohovárať susedov na lavičke', en: 'Gossip about the neighbours on the bench', seconds: 7, pose: 'sit', hp: 10, title: ['VŠETKO VIEŠ', 'NOW YOU KNOW IT ALL'], text: ['Ten zo štvrtého má nové auto a starú hypotéku.', 'The one from the fourth floor has a new car and an old mortgage.'] },
    up: { r: 1.8, icon: 'bag', sk: 'Bojovať o posledný kus v zľave', en: 'Fight for the last one on sale', strokes: 9, pose: 'press', earn: 14, title: ['JE TVOJ!', 'IT IS YOURS!'], text: ['Číslo nesedí, farba tiež nie, ale bolo to o štrnásť eur lacnejšie.', 'Wrong size, wrong colour, but fourteen euros cheaper.'] },
  },
};

export const VIVO: MallPlan = {
  id: 'vivo-mall', sk: 'Vivo! (bývalý Polus)', en: 'Vivo! (the former Polus)', b: 10000005215164, door: [16033, 33241], w: 36, shift: 10, storey: 4.45, top: 8.7, colour: 0xd0487a, board: 'VIVO!', seed: 751,
  ramp: { b: 10000005215164, at: [16028.6, 33225] }, market: 'POTRAVINY KUCHAJDA',
  shops: [C('POLUSOVKA', '#1f4f7a'), ['phones', 'TEHLA 3310', '#3a3f44'], ['shoes', 'BOTASKA', '#b8342c'], ['books', 'ANTIKVARIÁT', '#8a5a2a'], C('ROK 2000', '#6a3a6a'), ['beauty', 'PRALEN', '#3f8a8a'],
    ['toys', 'JOJO', '#e07a2c'], C('KOŽUŠTEK', '#7a3a4a'), ['sport', 'KORČUĽA', '#1f5fae'], ['jewels', 'NÁUŠNICA', '#8a6a2a'], C('DŽÍNY A SPOL.', '#2f4f8f'), ['shoes', 'KRAMFLEK', '#8a4a2a'], ['phones', 'KREDIT', '#2f7d4a'], ['beauty', 'FÉN', '#a8457a']],
  food: { name: 'JEDÁLEŇ POLUS', hello: ['Volá sa to už inak, ale rezeň je ten istý. Doslova.', 'It has a new name, but the schnitzel is the same one. Literally.'], dishes: ['schnitzel', 'soup', 'beer', 'kofola', 'coffee'] },
  lines: [['Pre vás Vivo. Pre Bratislavu navždy Polus.', 'To you it is Vivo. To Bratislava it is Polus forever.'], ['Prvé rande som mala tu, pri fontáne. Fontána je preč. On tiež.', 'I had my first date here, by the fountain. The fountain is gone. So is he.'],
    ['V dvetisícom tu bolo prvé multikino na Slovensku. Ja si pamätám hlavne nachos.', 'In two thousand the first multiplex in Slovakia was here. What I remember is the nachos.'], ['Parkoval som ešte v Poluse. Teraz neviem, či to platí.', 'I parked when it was still Polus. Now I wonder whether that counts.']],
  errands: {
    hall: { r: 1.8, icon: 'heart', sk: 'Spomínať na rande v Poluse', en: 'Remember a date at Polus', seconds: 7, pose: 'sit', hp: 12, title: ['ACH, MLADOSŤ', 'OH, TO BE YOUNG'], text: ['Nachos, dve kofoly a posledná električka. Viac nebolo treba.', 'Nachos, two Kofolas and the last tram. Nobody needed more.'] },
    up: { r: 1.8, icon: 'flag', sk: 'Roznášať letáky pri schodoch', en: 'Hand out leaflets by the stairs', strokes: 8, pose: 'throw', earn: 16, title: ['LETÁKY PREČ', 'LEAFLETS GONE'], text: ['Kôš pri dverách je plný. Na počte sa to nepozná.', 'The bin by the door is full. Nobody counts that.'] },
  },
};

export const BORY: MallPlan = {
  id: 'bory-mall', sk: 'Bory Mall', en: 'Bory Mall', b: 19000008504516, door: [8224, 29054], w: 36, storey: 4.45, top: 8.7, colour: 0x2f6a5a, board: 'BORY MALL', seed: 761,
  ramp: { b: 19000008504516, at: [8215.6, 29038.9] }, market: 'POTRAVINY U STAVBÁROV',
  shops: [C('ŠIRÁ ULICA', '#26292d'), ['sport', 'STAN A KARIMATKA', '#2f7d4a'], ['toys', 'BAGRÍK', '#f0a020'], ['shoes', 'TURISTKA', '#8a4a2a'], ['phones', 'WIFI ZADARMO', '#1f5fae'], ['beauty', 'ŠAMPÓN', '#3f8a8a'],
    C('NEDEĽA', '#7a3a4a'), ['books', 'NÁVOD NA STAVBU', '#1f3f6a'], ['toys', 'KOČÍK', '#a8457a'], C('OVERAL', '#3a3f44'), ['jewels', 'HODINKY U BORA', '#8a6a2a'], ['shoes', 'KOMPAS', '#3a5a3f'], ['sport', 'KOLOBEŽKA', '#b8342c'], C('ZÁCLONA', '#6a3a6a')],
  food: { name: 'DETI, NEBEHAJTE', hello: ['Ihrisko je vedľa. Tíško tiež, ale vypredané.', 'The playground is next door. So is silence, but it is sold out.'], dishes: ['pizza', 'soup', 'icecream', 'coffee', 'beer'] },
  lines: [['Parkovisko máme väčšie ako Lamač. Zapamätajte si číslo.', 'Our car park is bigger than Lamač. Remember your number.'], ['Kúpili sme byt oproti. Ešte nestojí, ale nakupovať už chodíme.', 'We have bought a flat across the road. It is not built yet, but we already shop here.'],
    ['Tri deti, dva vozíky, jeden muž. Niečo som tu musela stratiť.', 'Three children, two trolleys, one husband. I must have lost something here.'], ['Od diaľnice sem päť minút. Odtiaľto k autu dvadsať.', 'Five minutes from the motorway to here. Twenty from here to the car.']],
  errands: {
    hall: { r: 1.8, icon: 'people', sk: 'Strážiť deti pri fontánke', en: 'Mind the children by the fountain', seconds: 9, pose: 'stand', earn: 10, title: ['VŠETKY SEDIA', 'ALL PRESENT'], text: ['Vrátil si o jedno viac, než si dostal. Nikto sa nesťažuje.', 'You gave back one more than you got. Nobody is complaining.'] },
    up: { r: 1.8, icon: 'moon', sk: 'Vyskúšať masážne kreslo', en: 'Try the massage chair', price: 2, seconds: 9, pose: 'sit', hp: 25, title: ['AKO NOVÝ', 'GOOD AS NEW'], text: ['Kreslo ti vytriaslo z vrecka tie dve eurá aj drobné.', 'The chair shook the two euros out of your pocket, and the change too.'] },
  },
};

export const AVION: MallPlan = {
  id: 'avion-mall', sk: 'Avion Shopping Park', en: 'Avion Shopping Park', b: 8000004975, door: [18861, 33437.5], w: 36, storey: 4.45, top: 8.7, colour: 0x1f5fae, board: 'AVION', seed: 771,
  ramp: { b: 8000004975, at: [18835.1, 33446.8] }, market: 'POTRAVINY LIETADLO',
  shops: [C('LETUŠKA', '#1f3f6a'), ['phones', 'REŽIM LIETADLO', '#3a3f44'], ['toys', 'VRTUĽKA', '#e07a2c'], ['shoes', 'NA CESTU', '#8a4a2a'], ['beauty', 'DO STO MILILITROV', '#a8457a'], ['books', 'K MORU', '#3a5a3f'],
    C('PLAVKY V ZIME', '#3f8a8a'), ['sport', 'KUFOR A BATOH', '#2f7d4a'], ['jewels', 'DUTY PAID', '#8a6a2a'], C('SAKO', '#26292d'), ['shoes', 'SANDÁL S PONOŽKOU', '#b8342c'], ['toys', 'PAPIERÁK', '#6a3a6a'], C('VÝPREDAJ', '#7a3a4a'), ['phones', 'NABITÉ', '#1f5fae']],
  food: { name: 'JEDLO ZA LETU', hello: ['Kura, alebo cestoviny? Ako v lietadle, len sa to netrasie.', 'Chicken or pasta? Like on a plane, only nothing shakes.'], dishes: ['schnitzel', 'pizza', 'wine', 'coffee', 'kofola'] },
  lines: [['Vitajte na palube. Východy sú dva a oba vedú cez výpredaj.', 'Welcome on board. There are two exits and both lead through the sale.'], ['Lietadlo mi letí o dve hodiny. Stíham ešte topánky.', 'My plane leaves in two hours. There is still time for shoes.'],
    ['Muž šiel do obchodu s nábytkom oproti. Dúfam, že má vodu.', 'My husband went to the furniture shop across the road. I hope he has water.'], ['Zaparkované mám lepšie ako lietadlo. Len neviem kde.', 'I have parked better than an aeroplane. I just do not know where.']],
  errands: {
    hall: { r: 1.8, icon: 'eye', sk: 'Hádať, kam letí lietadlo nad strechou', en: 'Guess where the plane overhead is going', seconds: 6, pose: 'photo', hp: 8, title: ['BURGAS!', 'BURGAS!'], text: ['Nevieš to isto, ale Burgas je vždy dobrý tip.', 'You cannot be sure, but Burgas is always a good guess.'] },
    up: { r: 1.8, icon: 'bag', sk: 'Zbaliť sa na dovolenku za minútu', en: 'Pack for a holiday in a minute', strokes: 9, pose: 'press', earn: 15, title: ['ZBALENÉ', 'PACKED'], text: ['Plavky, opaľovací krém a dvanásť rezňov.', 'Swimming trunks, sun cream and twelve schnitzels.'] },
  },
};
