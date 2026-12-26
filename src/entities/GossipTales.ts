import { tr } from '../i18n';

/** What the old ladies tell whoever sits down with them. All of it is invented: no names, nobody from the village, nothing that happened. */
export type Line = [sk: string, en: string];
export interface Story {
  lines: Line[];
}
export const tell = ([sk, en]: Line): string => tr(sk, en);

export const STORIES: Story[] = [
  { lines: [['Počul si o tom kohútovi? Každé ráno o tretej!', 'Have you heard about that rooster? Every morning at three!'], ['Tak mu sused kúpil budík, že nech vie, koľko je hodín.', 'So the neighbour bought him an alarm clock, to teach him the time.'], ['A teraz kikiríka aj ten budík!', 'And now the alarm clock crows as well!']] },
  { lines: [['Na Morave vraj jeden chytil sumca. Takéhoto!', 'They say someone caught a catfish in the Morava. This big!'], ['Včera mal meter. Dnes ráno už meter a pol.', 'Yesterday it was a metre. This morning a metre and a half.'], ['Do nedele prerastie aj toho rybára!', 'By Sunday it will be bigger than the angler!']] },
  { lines: [['Susedka piekla štrúdľu a nechala ju chladnúť na okne.', 'The neighbour baked a strudel and left it on the window to cool.'], ['Za desať minút bola preč aj s plechom.', 'Ten minutes later it was gone, tin and all.'], ['Plech sa vrátil umytý. Aj s lístočkom: „Nabudúce viac maku.“', 'The tin came back washed. With a note: “More poppy seed next time.”']] },
  { lines: [['Vieš, prečo sa u nás brána nezatvára?', 'Do you know why our gate never shuts?'], ['Lebo dedo ju opravuje už od jari. Deväťdesiateho ôsmeho.', 'Because grandpa has been mending it since spring. The spring of ninety-eight.'], ['Vraj už len dotiahnuť jednu skrutku.', 'Only one more screw to go, he says.']] },
  { lines: [['Aj ja som jazdila na motorke, nemysli si!', 'I used to ride a motorbike too, you know!'], ['Na Jawe, v kroji, na zábavu do vedľajšej dediny.', 'A Jawa, in folk dress, to the dance in the next village.'], ['Sukňu mi vtedy namotalo do reťaze. Domov som tlačila.', 'The skirt got caught in the chain. I pushed it home.']] },
  { lines: [['Pri bunkri v noci vraj niekto svieti baterkou.', 'Somebody is said to be about with a torch by the bunker at night.'], ['Poklad hľadajú! Nemecký!', 'Looking for treasure! German treasure!'], ['A našli len moju motyku, čo som tam nechala na jeseň.', 'And all they found was the hoe I left there in autumn.']] },
  { lines: [['Vnuk mi dal telefón bez gombíkov.', 'My grandson gave me a telephone without buttons.'], ['Chcela som zavolať dcére a objednala som päť pizz.', 'I wanted to ring my daughter and ordered five pizzas.'], ['Ale boli dobré. Zajtra zavolám dcére zase!', 'They were good, though. Tomorrow I will ring my daughter again!']] },
  { lines: [['Za mladi sme tancovali pri spoločenskom dome do rána.', 'When we were young we danced by the community hall until morning.'], ['Môj ma vyzval na polku a tri razy mi stúpil na nohu.', 'Mine asked me for a polka and trod on my foot three times.'], ['Tak som si ho vzala, nech už nestúpa iným.', 'So I married him, to keep the others safe.']] },
  { lines: [['V lete sa u nás na dvore usadili bociany.', 'Storks settled in our yard this summer.'], ['Celá ulica sa hneď pýtala, ktorá to čaká!', 'The whole street wanted to know who was expecting!'], ['Čakala mačka. Šesť mačiatok. Nechceš jedno?', 'It was the cat. Six kittens. Would you like one?']] },
  { lines: [['Kúpili si robota, čo sám kosí trávu.', 'They have bought a robot that mows the grass by itself.'], ['V utorok ušiel dierou v plote.', 'On Tuesday it got out through a hole in the fence.'], ['Teraz máme pokosené všetci, a oni ho hľadajú.', 'Now all of us have a mown lawn, and they are looking for it.']] },
];

/** A rumour as it sounds at the first bench, and what the next ones make of it. */
export type Chain = Line[];
export const CHAINS: Chain[] = [
  [['Na Morave videli sumca veľkého ako čln.', 'They saw a catfish as big as a boat in the Morava.'], ['Čože? Sumec zjedol čln?!', 'What? A catfish ate a boat?!'], ['V Morave je netvor a zjedol celú lodenicu!', 'There is a monster in the Morava and it ate the whole boathouse!'], ['Zajtra Moravu vypustia a netvora dajú do guláša!', 'Tomorrow they will drain the Morava and put the monster in a goulash!']],
  [['Sused si kúpil druhý traktor.', 'The neighbour has bought a second tractor.'], ['Dva traktory? Vraj ich má desať!', 'Two tractors? They say he has ten!'], ['Otvára múzeum traktorov, prídu aj z Japonska!', 'He is opening a tractor museum, people will come from Japan!'], ['Letisko tu budú stavať, kvôli tým Japoncom!', 'They will build an airport here, because of the Japanese!']],
  [['V Matelku budú mať novú polievku.', 'Matelko will have a new soup.'], ['Nového kuchára? Vraj z Talianska!', 'A new cook? From Italy, they say!'], ['Taliani kupujú krčmu a dajú tam bazén!', 'Italians are buying the pub and putting in a pool!'], ['Z Gajar bude more, plavky už predávajú!', 'Gajary will be by the sea, they are selling swimsuits already!']],
  [['Kostolné hodiny idú o minútu dopredu.', 'The church clock is a minute fast.'], ['O hodinu? Preto som prišla skoro na omšu!', 'An hour? So that is why I was early for mass!'], ['Čas sa ruší, píšu to v novinách!', 'Time is being abolished, it is in the papers!'], ['Výborne! Tak mám zase dvadsať!', 'Excellent! Then I am twenty again!']],
  [['Pri bunkri v noci buchol tank.', 'The tank by the bunker went bang last night.'], ['Bola to bomba? A koľko okien?', 'A bomb? And how many windows?'], ['Natáčajú tam film, hľadajú hercov!', 'They are making a film there and need actors!'], ['Hlavnú rolu mám ja! Kde mám dobrú šatku?', 'I have the leading role! Where is my good headscarf?']],
];
