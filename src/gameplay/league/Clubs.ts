export interface Club {
  name: string;
  /** For the scoreboard. */
  short: string;
  /** Shirt, trim, shorts. */
  kit: [top: number, trim: number, bottoms: number];
  /** 0 … 1, by the points and goals in `TABLE`. */
  strength: number;
}

/**
 * The clubs of MEVA Sport VII. liga seniori (S7V) of ObFZ Bratislava-vidiek in the season 2026/2027, from Futbalnet (seen 2026-12-29). Names are real; colours are a guess, chosen
 * so that nobody can be mistaken for our blue and red. No players, trainers or referees of theirs are named anywhere. Ours comes first.
 */
export const CLUBS: Club[] = [
  { name: 'ŠK Gajary', short: 'Gajary', kit: [0x1c45b4, 0xd0242b, 0x1c45b4], strength: 0.72 },
  { name: 'ŠK Záhorák Plavecký Mikuláš', short: 'Plavecký Mikuláš', kit: [0x2f8f46, 0xf2f2ee, 0xf2f2ee], strength: 0.58 },
  { name: 'FK Studienka', short: 'Studienka', kit: [0xf0d22e, 0x1b1b1d, 0x1b1b1d], strength: 0.47 },
  { name: 'FK CINEMAX Doľany', short: 'Doľany', kit: [0xf2f2ee, 0x1b1b1d, 0x1b1b1d], strength: 0.46 },
  { name: 'FKM Stupava', short: 'Stupava', kit: [0xe97a1f, 0x1b1b1d, 0x1b1b1d], strength: 0.55 },
  { name: 'FC Suchohrad', short: 'Suchohrad', kit: [0x1b1b1d, 0xf0d22e, 0x1b1b1d], strength: 0.36 },
  { name: 'Obecný futbalový klub OFC 014 Vinosady', short: 'Vinosady', kit: [0x7a2350, 0xf2f2ee, 0xf2f2ee], strength: 0.3 },
];
