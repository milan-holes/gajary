import { tr } from '../i18n';
import type { Gesture } from './Gestures';
import type { Look } from './Humanoid';

/**
 * Who somebody is: how they walk, what they do with their hands, what they talk about and how they take the player. Eight characters, all invented, as are the names:
 * nobody from the village. Any of them can be a man or a woman, so the lines say nothing that would fit only one.
 */
export type Kind = 'chatty' | 'grump' | 'joker' | 'shy' | 'busy' | 'nosy' | 'dandy' | 'easy';
export type Line = readonly [sk: string, en: string];

export interface Character {
  /** Speed of walking, 1 is average. */
  pace: number;
  /** How likely they stop for a chat, 0 … 1. */
  social: number;
  /** Metres from which they look at the player. */
  notices: number;
  /** What they do while they stand about. */
  habits: readonly Gesture[];
  /** How they hold their arms on the way; `null`: they swing. */
  stroll: Gesture | null;
  hello: Gesture;
  /** Reaction to a bump or a fright. */
  cross: Gesture;
  brave: number;
  greets: readonly Line[];
  bumped: readonly Line[];
  /** What they tell whoever talks to them: first this, then that. */
  talks: readonly (readonly [Line, Line, Gesture, Gesture])[];
}

export const CHARACTERS: Record<Kind, Character> = {
  chatty: {
    pace: 0.86, social: 0.95, notices: 8, habits: ['tell', 'akimbo', 'nod', 'call'], stroll: null, hello: 'wave', cross: 'akimbo', brave: 0.3,
    greets: [['No konečne niekto, s kým sa dá porozprávať!', 'At last somebody to talk to!'], ['Počkaj, počkaj, toto ti musím povedať!', 'Wait, wait, I have to tell you this!']],
    bumped: [['Jáj! A keď už stojíš, počúvaj…', 'Ouch! And now that you have stopped, listen…']],
    talks: [
      [['Idem len po rožky. Od rána od ôsmej.', 'I am only off to buy rolls. Since eight this morning.'], ['Ešte nie som ani pri moste, každý ma zastaví!', 'I have not even got to the bridge, everybody stops me!'], 'tell', 'shrug'],
      [['Skrátim ti to: v roku deväťdesiatdva…', 'I will keep it short: back in ninety-two…'], ['…a to je len začiatok. Máš čas do večera?', '…and that is just the beginning. Are you free until tonight?'], 'tell', 'watch'],
      [['Mne nikto nič nepovie.', 'Nobody ever tells me anything.'], ['Všetko sa musím dozvedieť až medzi prvými!', 'I am always only among the first to know!'], 'no', 'tell'],
    ],
  },
  grump: {
    pace: 0.82, social: 0.4, notices: 7, habits: ['crossed', 'no', 'behind', 'finger'], stroll: 'behind', hello: 'nod', cross: 'fist', brave: 0.6,
    greets: [['Čo je dobré na tomto dni?', 'What is good about this day?'], ['Hm.', 'Hm.'], ['Zase niekto.', 'Somebody again.']],
    bumped: [['Oči máš načo?!', 'What have you got eyes for?!'], ['Za mojich čias sa chodilo okolo!', 'In my day people walked around!']],
    talks: [
      [['Za socializmu bol sneh belší.', 'Under socialism the snow was whiter.'], ['A teplejší!', 'And warmer!'], 'finger', 'nod'],
      [['Cesta je rozbitá. Keď ju opravia, budú po nej jazdiť rýchlo.', 'The road is broken. Once they mend it they will drive fast on it.'], ['Tak nech ju radšej neopravujú!', 'So they had better not mend it!'], 'point', 'no'],
      [['Mladí dnes len do mobilu pozerajú.', 'The young only stare at their phones today.'], ['Prosím ťa, ako sa tu zapína baterka?', 'By the way, how do I turn on the torch on this thing?'], 'no', 'text'],
    ],
  },
  joker: {
    pace: 1, social: 0.85, notices: 7, habits: ['laugh', 'size', 'stretch', 'pockets'], stroll: 'pockets', hello: 'hat', cross: 'laugh', brave: 0.4,
    greets: [['Pozor, ide polícia! …Nejde, len skúšam.', 'Look out, police! …No, just testing.'], ['Kam bežíš? Pivo ti neutečie!', 'Where are you running? The beer is not going anywhere!']],
    bumped: [['Gól! Jedna nula pre teba!', 'Goal! One nil to you!'], ['Ešte raz a sme príbuzní!', 'Once more and we are family!']],
    talks: [
      [['Včera na Morave: ryba. Takáto!', 'Yesterday in the Morava: a fish. This big!'], ['Len fotka z nej váži dve kilá!', 'The photo alone weighs two kilos!'], 'size', 'laugh'],
      [['Vieš, prečo u nás kohút kikiríka tak skoro?', 'Do you know why our rooster crows so early?'], ['Lebo keď vstane susedka, už sa k slovu nedostane!', 'Because once the neighbour is up he cannot get a word in!'], 'tell', 'laugh'],
      [['Doktor mi zakázal pivo.', 'The doctor has forbidden me beer.'], ['Tak mám nového doktora. Volá sa Čermák!', 'So I have a new doctor. His name is Čermák!'], 'shrug', 'laugh'],
    ],
  },
  shy: {
    pace: 1.04, social: 0.3, notices: 5, habits: ['aside', 'text', 'scratch'], stroll: 'aside', hello: 'aside', cross: 'aside', brave: 0,
    greets: [['Dobrý…', 'Hello…'], ['Ehm… prepáč…', 'Er… sorry…']],
    bumped: [['Prepáč, to ja…', 'Sorry, my fault…'], ['Jéj… nič sa nestalo…', 'Oh… never mind…']],
    talks: [
      [['Ja? So mnou sa chceš rozprávať?', 'Me? You want to talk to me?'], ['To mi treba povedať deň vopred…', 'You have to tell me a day ahead…'], 'aside', 'scratch'],
      [['Mám pre teba báseň, ale…', 'I have a poem for you, but…'], ['…rýmuje sa mi len Gajary a stodolári.', '…all I can rhyme with Gajary is “hairy”.'], 'aside', 'palm'],
      [['Na zábave vždy tancujem.', 'I always dance at the village party.'], ['So stoličkou. Ale veľmi peknou!', 'With a chair. But a very pretty one!'], 'aside', 'nod'],
    ],
  },
  busy: {
    pace: 1.32, social: 0.25, notices: 5, habits: ['watch', 'call', 'text', 'no'], stroll: 'text', hello: 'nod', cross: 'watch', brave: 0.4,
    greets: [['Nestíham, nestíham!', 'No time, no time!'], ['Rýchlo, mám toho kopec!', 'Quick, I have a pile of things to do!']],
    bumped: [['Teraz mi to hodí tri minúty!', 'That has cost me three minutes!'], ['Pozor, ponáhľam sa!', 'Careful, I am in a hurry!']],
    talks: [
      [['O tretej mám betón, o štvrtej svadbu.', 'Concrete at three, a wedding at four.'], ['Len dúfam, že si to nepopletiem.', 'I only hope I will not mix them up.'], 'watch', 'palm'],
      [['Autobus mi ide o minútu!', 'My bus goes in a minute!'], ['Nevadí, aj tak vždy mešká.', 'Never mind, it is always late anyway.'], 'watch', 'shrug'],
      [['Nemôžem hovoriť, práve telefonujem!', 'I cannot talk, I am on the phone!'], ['Haló? …Nikto tam nie je. Tak hovor!', 'Hello? …Nobody there. Go on then!'], 'call', 'shrug'],
    ],
  },
  nosy: {
    pace: 0.8, social: 0.8, notices: 15, habits: ['akimbo', 'scratch', 'point', 'nod'], stroll: 'behind', hello: 'point', cross: 'finger', brave: 0.3,
    greets: [['A ty si čí?', 'And whose child are you?'], ['A kam ideš? A s kým? A prečo?', 'And where are you going? With whom? And why?']],
    bumped: [['Koho si, že sa takto správaš?!', 'Who brought you up like that?!']],
    talks: [
      [['Ja sa nestarám do cudzích vecí.', 'I never meddle in other people\'s business.'], ['Ale sused prišiel včera o 23:47 a mal iné topánky!', 'But the neighbour came home at 23:47 yesterday, in different shoes!'], 'no', 'point'],
      [['Mám nové záclony. Na okne do ulice.', 'I have new curtains. On the window to the street.'], ['Majú dieru presne vo výške očí. Náhoda!', 'With a hole exactly at eye level. Pure chance!'], 'tell', 'shrug'],
      [['Videli ťa v lese, na ihrisku aj v krčme.', 'You were seen in the woods, at the football ground and in the pub.'], ['Kto? To ti nepoviem. Ja.', 'By whom? I will not say. By me.'], 'point', 'nod'],
    ],
  },
  dandy: {
    pace: 0.94, social: 0.6, notices: 7, habits: ['akimbo', 'pockets', 'stretch', 'call'], stroll: 'pockets', hello: 'hat', cross: 'finger', brave: 0.7,
    greets: [['Vidíš tie topánky? Viedeň!', 'See these shoes? Vienna!'], ['Pozeraj, ako sa chodí po Hlavnej!', 'Watch how one walks along Hlavná!']],
    bumped: [['Pozor na košeľu! Je zo zľavy!', 'Mind the shirt! It was on sale!']],
    talks: [
      [['Moje auto ide stoosemdesiat.', 'My car does a hundred and eighty.'], ['Z kopca. Na odťahovke.', 'Downhill. On the tow truck.'], 'akimbo', 'shrug'],
      [['Cvičím každý deň.', 'I work out every day.'], ['Zdvihnem aj dvadsať kíl! Teda pív.', 'I lift twenty a day! Beers, that is.'], 'stretch', 'laugh'],
      [['Na zábave mám vždy najlepší účes.', 'I always have the best hair at the party.'], ['Aj mama to hovorí.', 'My mum says so too.'], 'hat', 'nod'],
    ],
  },
  easy: {
    pace: 0.72, social: 0.65, notices: 6, habits: ['pockets', 'stretch', 'behind', 'nod'], stroll: 'behind', hello: 'nod', cross: 'shrug', brave: 0.2,
    greets: [['Pohoda, nikam sa neponáhľaj.', 'Easy, no need to hurry.'], ['Servus. Pekne je, čo?', 'Hi there. Nice day, eh?']],
    bumped: [['Nič to. Aj tak tu len stojím.', 'Never mind. I am only standing here anyhow.'], ['Pokoj, veď nehorí.', 'Calm down, nothing is on fire.']],
    talks: [
      [['Dnes sa malo kosiť.', 'Today was going to be for mowing.'], ['Ale tráva povedala, že počká.', 'But the grass said it can wait.'], 'stretch', 'nod'],
      [['Vieš, čo robím najradšej?', 'Do you know what I like doing best?'], ['Nič. A ani to nie každý deň.', 'Nothing. And not even that every day.'], 'pockets', 'shrug'],
      [['Víno musí dýchať. Aj ja musím dýchať.', 'Wine has to breathe. So do I.'], ['Tak si s ním dýcham v pivnici.', 'So I breathe along with it in the cellar.'], 'tell', 'laugh'],
    ],
  },
};

const KINDS = Object.keys(CHARACTERS) as Kind[];
const MEN = ['Vinco', 'Štefan', 'Jano', 'Fero', 'Miro', 'Rudo', 'Ivan', 'Tóno', 'Peter', 'Gusto', 'Paľo', 'Ďuro'], WOMEN = ['Božka', 'Zuza', 'Anna', 'Vierka', 'Jolana', 'Katka', 'Milka', 'Hela', 'Janka', 'Terka', 'Betka', 'Oľga'];

export interface Person {
  kind: Kind;
  name: string;
  old: boolean;
  /** Which of the three stories comes next. */
  story: number;
}

const GREY = [0xb8b4ac, 0x8d8a84, 0xd9d6cf];

/** The same number gives the same person again. Old ladies are nosy or chatty rather than in a hurry. */
export function personOf(i: number, look: Look): Person {
  const old = GREY.includes(look.hair) || look.hairStyle === 'scarf', female = look.build === 'f', n = (i * 5 + 3) % KINDS.length;
  let kind = KINDS[n];
  if (old && kind === 'busy') kind = 'grump';
  if (old && kind === 'dandy') kind = female ? 'nosy' : 'easy';
  const names = female ? WOMEN : MEN, name = names[(i * 7 + (female ? 2 : 5)) % names.length];
  return { kind, name: old ? `${female ? 'Teta' : 'Ujo'} ${name}` : name, old, story: i % 3 };
}

/** One side of a telephone call: that is all the street gets to hear. Invented, like everything they say. */
export const CALLS: Record<'call' | 'text' | 'facetime', readonly (readonly Line[])[]> = {
  call: [
    [['Haló? Haló! …Hovor hlasnejšie, ja ťa počujem!', 'Hello? Hello! …Speak up, I can hear you!'], ['Nie, som na ulici. Celá dedina počúva.', 'No, I am in the street. The whole village is listening.'], ['Dobre, tak ti to poviem potichu… LÚČIM SA!', 'All right, I will say it quietly… GOODBYE!']],
    [['Mama, už som jedol. …Aj včera.', 'Mum, I have eaten. …Yesterday too.'], ['Áno, aj polievku. …Áno, aj šál.', 'Yes, soup too. …Yes, the scarf too.'], ['Dobre, prídem. Koľko tých rezňov?', 'Fine, I will come. How many schnitzels?']],
    [['Už som za rohom! O dve minúty som tam.', 'I am just around the corner! Two minutes.'], ['…Kde som? No… ešte doma.', '…Where am I? Well… still at home.']],
    [['Dobrý deň, volám na ten inzerát, prasiatko.', 'Good day, I am calling about the ad, the piglet.'], ['A na meno počúva? …Karolína?', 'And does it answer to a name? …Karolína?'], ['Tak to ju už nezjeme.', 'Well, then we cannot eat her any more.']],
    [['Nie, nemám záujem o výhodnejší program.', 'No, I do not want a better tariff.'], ['…A o panvice? Aké panvice?', '…And pans? What kind of pans?'], ['Tri v cene dvoch? Počkajte, zapíšem si to!', 'Three for the price of two? Wait, let me write that down!']],
  ],
  text: [
    [['„Kde si?“ …„Tu.“ …Odoslané.', '“Where are you?” …“Here.” …Sent.'], ['Prečo mi dala len palec?!', 'Why did she only send a thumb?!']],
    [['Tristo ľudí v skupine a nikto nevie, kedy idú smeti.', 'Three hundred people in the group and nobody knows when the bins go.'], ['Zase sa hádajú o ohňostroj…', 'They are arguing about fireworks again…']],
    [['Aha, sused predáva kosačku. Moju!', 'Look, the neighbour is selling a mower. Mine!'], ['Píšem mu, že je pokazená.', 'I am telling him it is broken.']],
    [['Aká je predpoveď? …Dvadsať stupňov. V Egypte.', 'What is the forecast? …Twenty degrees. In Egypt.']],
  ],
  facetime: [
    [['Ahoj! Vidíš ma? Ja vidím len tvoje ucho!', 'Hi! Can you see me? I only see your ear!'], ['Otoč to! …Nie seba, telefón!', 'Turn it round! …Not yourself, the phone!'], ['Aha, tu je kostol. Kývni kostolu!', 'Look, here is the church. Wave to the church!']],
    [['Pozri, aké mám počasie! A u vás v Rakúsku?', 'Look at my weather! And over there in Austria?'], ['To isté? Veď je to len cez rieku!', 'The same? Well, it is only across the river!']],
    [['Babi, daj to ďalej od nosa!', 'Gran, hold it further from your nose!'], ['Teraz vidím strop. Pekný strop.', 'Now I see the ceiling. Nice ceiling.'], ['Neplač, veď v nedeľu prídeme!', 'Do not cry, we are coming on Sunday!']],
    [['Servus, sledovatelia! Som na Hlavnej!', 'Hi followers! I am on Hlavná!'], ['Všetci štyria mi dajte srdiečko!', 'All four of you, send me a heart!']],
  ],
};

/** What two of them say to each other in the street, in turn, and what the speaker does with the hands. */
export const CHATS: readonly (readonly (readonly [Line, Gesture])[])[] = [
  [[['Už vieš? Zdražela múka.', 'Have you heard? Flour has gone up.'], 'tell'], [['Tak budeme piecť menšie koláče.', 'Then we will bake smaller cakes.'], 'shrug'], [['Alebo väčšie, a predáme ich Moravákom!', 'Or bigger ones, and sell them to the Moravians!'], 'laugh']],
  [[['Zase mi zdochol traktor.', 'My tractor has died again.'], 'palm'], [['Kopni doň, to pomáha.', 'Kick it, that helps.'], 'tell'], [['Skúšané. Teraz krívame obaja.', 'Tried that. Now we both limp.'], 'no']],
  [[['Bude pršať, bolí ma koleno.', 'It is going to rain, my knee hurts.'], 'point'], [['Minule ťa bolelo a bolo sucho!', 'Last time it hurt and it stayed dry!'], 'finger'], [['To bolo to druhé koleno.', 'That was the other knee.'], 'shrug']],
  [[['Aký bol guláš v nedeľu?', 'How was the goulash on Sunday?'], 'tell'], [['Výborný. Ešte v stredu bol výborný.', 'Excellent. On Wednesday it was still excellent.'], 'nod'], [['Dnes je piatok…', 'Today is Friday…'], 'scratch'], [['Preto stojím.', 'That is why I am standing.'], 'palm']],
  [[['Chytil sumca. Takéhoto!', 'He caught a catfish. This big!'], 'size'], [['Minule bol menší.', 'Last time it was smaller.'], 'no'], [['Rastie, keď sa o ňom hovorí.', 'It grows when one talks about it.'], 'laugh']],
  [[['Kto mi obral čerešne?', 'Who has picked my cherries?'], 'akimbo'], [['Škorce! Veľké, na bicykli.', 'Starlings! Big ones, on a bicycle.'], 'point'], [['Ja im dám škorce!', 'I will give them starlings!'], 'fist']],
  [[['Ideš v nedeľu na futbal?', 'Going to the football on Sunday?'], 'tell'], [['Idem. Niekto musí poradiť rozhodcovi.', 'I am. Somebody has to advise the referee.'], 'nod'], [['Minule ho to aj rozplakalo!', 'Last time it made him cry!'], 'laugh']],
  [[['Nová susedka vešia prádlo v nedeľu!', 'The new neighbour hangs out her washing on a Sunday!'], 'finger'], [['A čo mala na šnúre?', 'And what was on the line?'], 'scratch'], [['Ja sa nepozerám. Šesť uterákov a modré ponožky.', 'I do not look. Six towels and blue socks.'], 'no']],
];

export const MANNERS = {
  /** To somebody who has hit them before. */
  grudge: (): Line => one([['Ty? Mňa ešte bolí brada!', 'You? My chin still hurts!'], ['S tebou sa nerozprávam.', 'I am not talking to you.'], ['Ruky do vreciek, aby som ich videl!', 'Hands in your pockets, where I can see them!']]),
  /** After jumping out of the way of a car. */
  car: (): Line => one([['Kto ti dal vodičák?! Vyhral sa v tombole?!', 'Who gave you that licence?! In a raffle?!'], ['Toto je dedina, nie Monako!', 'This is a village, not Monaco!'], ['Značku mám zapísanú!', 'I have written down your number plate!'], ['Pozor na môj nákup!', 'Mind my shopping!']]),
  rain: (): Line => one([['A bielizeň mám vonku!', 'And my washing is outside!'], ['Jasné, auto je čerstvo umyté!', 'Of course, the car has just been washed!'], ['Aspoň nemusím polievať.', 'At least I need not water the garden.']]),
  bye: (): Line => one([['No nič, idem, polievka vrie!', 'Well, I am off, the soup is boiling!'], ['Tak servus!', 'See you!'], ['Pozdrav doma!', 'Greetings to the family!']]),
};

export const one = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
export const say = ([sk, en]: Line): string => tr(sk, en);
