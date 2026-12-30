/** Burina, the tall weeds, without any drawing. All numbers are invented. */

/** Days from bare ground to full height, and the height from which cutting is paid. */
export const GROWS = 4, TALL = 0.95;
/** Euros for each clump, for a place done, and the share of clumps that counts as done. */
export const PER_CLUMP = 1, PLACE_BONUS = 40, DONE = 0.93;
/** What is left of a clump after the cutter. */
export const STUBBLE = 0.1;
/** Metres from the player to the head of the cutter and to the end of the line, how wide the line cuts at a time and how far it is swung to both sides (radians). */
export const HEAD = { ahead: 1.35, far: 2, wide: 0.36, sweep: 0.62 };

/** Clumps the line gets through in a second, and how many it can take in one go. Without it a place would be done in five seconds. */
export const POWER = { rate: 5.5, most: 3 };

/** Height 0 … 1 on day `today` of what was cut on day `cut`; never cut is full height. A calendar turned back does not shrink anything. */
export const height = (today: number, cut: number | undefined): number => (cut === undefined || cut > today ? 1 : Math.max(STUBBLE, Math.min(1, (today - cut) / GROWS)));

/** The day each place was cut on, by number, as the settings keep it: `place.day`, parted by commas. */
export function readMown(text: string, places: number): Map<number, number> {
  const out = new Map<number, number>();
  for (const t of text.split(',')) {
    const [p, d] = t.split('.'), place = Number(p), day = Number(d);
    if (p && d && Number.isInteger(place) && place >= 0 && place < places && Number.isInteger(day)) out.set(place, day);
  }
  return out;
}
export const writeMown = (mown: ReadonlyMap<number, number>): string => [...mown].map(([p, d]) => `${p}.${d}`).join(',');

/** Does the line reach a clump at this moment of the sweep? `yaw` of the player, `swing` -1 … 1. What one stands on is flat as well. */
export function cuts(me: { x: number; z: number }, yaw: number, swing: number, at: { x: number; z: number }): boolean {
  const dx = at.x - me.x, dz = at.z - me.z, d = Math.hypot(dx, dz), off = Math.atan2(dx, dz) - yaw - swing * HEAD.sweep;
  return d < 0.5 || (d < HEAD.far && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < HEAD.wide);
}

/** What turns up in the grass now and then: euros won or lost, and words for it. */
export const FINDS: readonly { euros: number; sk: string; en: string }[] = [
  { euros: 10, sk: 'V žihľave ležala desaťeurovka. Žihľava pálila, desiatka hreje.', en: 'There was a ten-euro note in the nettles. The nettles stung, the tenner warms.' },
  { euros: 5, sk: 'Fľaše od piva! Zálohované. Niekto tu mal piknik.', en: 'Beer bottles! With a deposit. Somebody has had a picnic here.' },
  { euros: 0, sk: 'Sadrový trpaslík. Bez hlavy. Radšej kosíš ďalej.', en: 'A garden gnome. Without a head. You had better keep mowing.' },
  { euros: 0, sk: 'Kvak! Žaba ťa vynadala a odskákala.', en: 'Ribbit! A frog has told you off and hopped away.' },
  { euros: -5, sk: 'Struna trafila kameň, kameň trafil vedro. Vedro stálo päť eur.', en: 'The line hit a stone, the stone hit a bucket. The bucket cost five euros.' },
  { euros: 20, sk: 'Hrdzavá pokladnička z krčmy. Aj s obsahom. Nikto sa nehlási.', en: 'A rusty money box from a pub. With contents. Nobody claims it.' },
];
