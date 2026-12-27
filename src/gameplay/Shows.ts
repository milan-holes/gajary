/** What is on television. The stations and the names of the shows are real; every word and every figure in them is made up here, and nobody is a portrait of anybody. */
export type Picture = 'studio' | 'weather' | 'farm' | 'yard' | 'tractor' | 'kitchen' | 'court' | 'letter' | 'party' | 'street' | 'field';
export interface Figure { woman?: boolean; hair: string; top: string; hat?: string; beard?: boolean }
export interface Shot { on: Picture; who?: Figure[]; /** Which of them speaks. */ says?: number; said: string; en: string }
export interface Show { title: string; en: string; shots: Shot[] }
export interface Station { id: string; name: string; colour: string; shows: Show[] }

const FARMER: Figure = { hair: '#5a4030', top: '#3f6b3a', hat: '#6b4a2a', beard: true };
const EVA: Figure = { woman: true, hair: '#c98a42', top: '#c8443a' }, ZUZA: Figure = { woman: true, hair: '#2b1d18', top: '#3b6ea8' };
const HOST: Figure = { woman: true, hair: '#8a5a2c', top: '#7a4a8a' }, ANCHOR: Figure = { hair: '#2a2320', top: '#26334a' }, LADY: Figure = { woman: true, hair: '#e0c080', top: '#1f3d5c' };
const MOTHER: Figure = { woman: true, hair: '#b9b4ab', top: '#8a3a5a' }, SON: Figure = { hair: '#7a5030', top: '#d8d6cc' }, JUDGE: Figure = { woman: true, hair: '#4a3a2a', top: '#15161a' };
const NEIGHBOUR: Figure = { hair: '#8a8378', top: '#4f6a8a', hat: '#2f3438' }, GRANNY: Figure = { woman: true, hair: '#e8e4da', top: '#5a4a6a' }, SINGER: Figure = { woman: true, hair: '#6b3a22', top: '#c82829' };

export const STATIONS: Station[] = [
  {
    id: 'rtvs', name: 'RTVS', colour: '#c8102e', shows: [
      { title: 'SPRÁVY RTVS', en: 'RTVS NEWS', shots: [
        { on: 'studio', who: [ANCHOR], says: 0, said: 'Dobrý večer. Najprv správy zo Záhoria.', en: 'Good evening. First the news from Záhorie.' },
        { on: 'street', who: [ANCHOR], says: 0, said: 'V Gajaroch opäť niekto jazdil na cudzom traktore.', en: 'In Gajary somebody has again been driving a borrowed tractor.' },
        { on: 'field', said: 'Kukurice je tento rok dosť, hovoria roľníci.', en: 'There is plenty of maize this year, farmers say.' },
      ] },
      { title: 'POČASIE', en: 'WEATHER', shots: [{ on: 'weather', who: [LADY], says: 0, said: '', en: '' }] },
      { title: 'POŠTA PRE TEBA', en: 'POST FOR YOU', shots: [
        { on: 'letter', who: [HOST, GRANNY], says: 0, said: 'Pani Mária, niekto vám po rokoch napísal list.', en: 'Mrs Mária, somebody has written to you after all these years.' },
        { on: 'letter', who: [HOST, GRANNY], says: 1, said: 'Ježiš Mária… to je Jožo zo susednej dediny!', en: 'Good heavens… it is Jožo from the next village!' },
        { on: 'party', who: [GRANNY, NEIGHBOUR], says: 1, said: 'Priniesol som ti späť tú lopatu, Mária.', en: 'I have brought your shovel back, Mária.' },
      ] },
      { title: 'FARMÁRSKA REVUE', en: 'FARMERS’ REVUE', shots: [
        { on: 'tractor', who: [FARMER], says: 0, said: 'Najprv orať, potom siať. Opačne to nejde.', en: 'First plough, then sow. It does not work the other way.' },
        { on: 'field', said: 'Bez dažďa nič nenarastie ani na Záhorí.', en: 'Without rain nothing grows, not even in Záhorie.' },
      ] },
    ],
  },
  {
    id: 'markiza', name: 'MARKÍZA', colour: '#1f6fc4', shows: [
      { title: 'TELEVÍZNE NOVINY', en: 'TV NEWS', shots: [
        { on: 'studio', who: [LADY, ANCHOR], says: 0, said: 'Dráma pri krčme: niekto zaspal rovno na lavičke!', en: 'Drama by the pub: somebody fell asleep right on a bench!' },
        { on: 'street', who: [NEIGHBOUR], says: 0, said: 'Ja som nič nevidel, ja som len venčil psa.', en: 'I saw nothing, I was only walking the dog.' },
        { on: 'studio', who: [LADY, ANCHOR], says: 1, said: 'A teraz šport: ŠK Gajary opäť trénuje.', en: 'And now sport: ŠK Gajary is training again.' },
      ] },
      { title: 'FARMÁR HĽADÁ ŽENU', en: 'FARMER WANTS A WIFE', shots: [
        { on: 'farm', who: [FARMER], says: 0, said: 'Mám sedem kráv, dva traktory a voľné srdce.', en: 'I have seven cows, two tractors and a free heart.' },
        { on: 'yard', who: [FARMER, EVA, ZUZA], says: 0, said: 'Vitajte na dvore! Čižmy máte?', en: 'Welcome to my yard! Did you bring boots?' },
        { on: 'yard', who: [FARMER, EVA, ZUZA], says: 1, said: 'Mám… na podpätku.', en: 'I did… with heels.' },
        { on: 'tractor', who: [ZUZA], says: 0, said: 'Ukáž, tú spojku ti nastavím.', en: 'Let me see, I will adjust that clutch for you.' },
        { on: 'farm', who: [FARMER], says: 0, said: 'Zuza opravila traktor. Asi som sa zaľúbil.', en: 'Zuza has fixed the tractor. I think I am in love.' },
        { on: 'kitchen', who: [EVA, FARMER], says: 0, said: 'Knedle sa mi rozvarili. Ale snažila som sa!', en: 'My dumplings fell apart. But I tried!' },
        { on: 'yard', who: [FARMER, EVA, ZUZA], says: 2, said: 'Koho si vyberie? Uvidíte po reklame!', en: 'Whom will he choose? See you after the break!' },
      ] },
      { title: 'ZÁMENA MANŽELIEK', en: 'WIFE SWAP', shots: [
        { on: 'kitchen', who: [MOTHER, NEIGHBOUR], says: 0, said: 'U nás sa po obede umýva riad.', en: 'In our home we wash up after lunch.' },
        { on: 'kitchen', who: [MOTHER, NEIGHBOUR], says: 1, said: 'U nás tiež. Lenže minulý týždeň.', en: 'So do we. Only that was last week.' },
      ] },
    ],
  },
  {
    id: 'joj', name: 'JOJ', colour: '#e2541b', shows: [
      { title: 'NOVINY TV JOJ', en: 'TV JOJ NEWS', shots: [
        { on: 'studio', who: [HOST], says: 0, said: 'Ukradnutý tank našli zaparkovaný pred obchodom.', en: 'The stolen tank has been found parked in front of a shop.' },
        { on: 'street', who: [GRANNY], says: 0, said: 'A ešte aj cez priechod išiel!', en: 'And it even used the zebra crossing!' },
      ] },
      { title: 'MAMA, OŽEŇ MA!', en: 'MUM, FIND ME A WIFE!', shots: [
        { on: 'party', who: [SON, MOTHER], says: 1, said: 'Môj Ferko je šikovný. Len raňajky mu robím ja.', en: 'My Ferko is a clever boy. It is just that I make his breakfast.' },
        { on: 'party', who: [SON, MOTHER, EVA], says: 2, said: 'A koľko má Ferko rokov?', en: 'And how old is Ferko?' },
        { on: 'party', who: [SON, MOTHER], says: 0, said: 'Štyridsaťtri. Ale mama hovorí, že vyzerám mladšie.', en: 'Forty-three. But mum says I look younger.' },
      ] },
      { title: 'SÚDNA SIEŇ', en: 'COURTROOM', shots: [
        { on: 'court', who: [NEIGHBOUR, JUDGE], says: 1, said: 'Prečo ste susedovi pokosili trávnik?', en: 'Why did you mow your neighbour’s lawn?' },
        { on: 'court', who: [NEIGHBOUR, JUDGE], says: 0, said: 'Lebo on mi o šiestej ráno pustil cirkulár!', en: 'Because he started his circular saw at six in the morning!' },
      ] },
      { title: 'HITY ZÁHORIA', en: 'HITS OF ZÁHORIE', shots: [
        { on: 'party', who: [SINGER, FARMER], says: 0, said: '♪ Na Záhorí dobre je, keď sa víno poleje ♪', en: '♪ Life is good in Záhorie when the wine is flowing free ♪' },
      ] },
    ],
  },
];

/** Seconds one picture stays, and the title before each show. */
export const SHOT = 5.5, TITLE = 2.6;

/** Length of a show in seconds. */
export const long = (s: Show): number => TITLE + s.shots.length * SHOT;

/** What a station shows `t` seconds after its programme began: it goes round for ever, whether anybody watches or not. */
export function onAir(station: Station, t: number): { show: Show; shot: number; at: number } {
  let left = t % station.shows.reduce((sum, s) => sum + long(s), 0);
  for (const show of station.shows) {
    if (left < long(show)) return left < TITLE ? { show, shot: -1, at: left } : { show, shot: Math.floor((left - TITLE) / SHOT), at: (left - TITLE) % SHOT };
    left -= long(show);
  }
  return { show: station.shows[0], shot: -1, at: 0 };
}
