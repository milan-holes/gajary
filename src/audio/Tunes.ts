/** Two invented tunes for the radio, played by recorded instruments. No real song and no recording of one. */
export interface Hit { what: 'piano' | 'guitar' | 'bass' | 'kick' | 'snare' | 'hat'; midi: number; volume: number; seconds: number }

/** Chords as steps above the root note, one a bar. */
const MAJOR = [0, 4, 7], MINOR = [0, 3, 7];
/** Polka in G for Rádio Záhorie: G C G D, G C D G. */
const POLKA: [number, number[]][] = [[55, MAJOR], [60, MAJOR], [55, MAJOR], [62, MAJOR], [55, MAJOR], [60, MAJOR], [62, MAJOR], [55, MAJOR]];
const POLKA_LEAD = [[74, 0, 71, 74, 79, 0, 74, 0], [76, 0, 72, 76, 79, 76, 72, 0], [74, 71, 74, 79, 83, 0, 79, 0], [81, 0, 78, 74, 78, 0, 74, 0],
  [79, 0, 79, 78, 79, 0, 83, 0], [84, 0, 79, 76, 72, 0, 76, 0], [78, 0, 81, 78, 74, 0, 72, 0], [71, 0, 74, 0, 79, 0, 0, 0]];
/** Slow beat in A minor for Bratislava Beats: Am F C G. */
const BEAT: [number, number[]][] = [[57, MINOR], [53, MAJOR], [60, MAJOR], [55, MAJOR]];
const BEAT_LEAD = [[76, 0, 0, 72, 0, 74, 76, 0], [77, 0, 76, 0, 72, 0, 0, 69], [79, 0, 0, 76, 0, 74, 72, 0], [74, 0, 71, 0, 0, 67, 71, 74]];

/** Into the range of a bass guitar. */
const low = (midi: number): number => 29 + ((midi - 29) % 12);

export const TEMPO = [0, 112, 96];

/** What sounds on eighth `step` of a station. The second time round the lead rests, so that it does not drone on. */
export function eighth(station: number, step: number): Hit[] {
  const at = step % 8, bar = Math.floor(step / 8), out: Hit[] = [];
  if (station === 1) {
    const [root, chord] = POLKA[bar % 8];
    if (at % 4 === 0) out.push({ what: 'bass', midi: low(root + (at ? 7 : 0)), volume: 0.5, seconds: 0.4 });
    if (at % 4 === 2) for (const c of chord) out.push({ what: 'guitar', midi: root + c, volume: 0.16, seconds: 0.2 });
    if (at % 4 === 0) out.push({ what: 'kick', midi: 0, volume: 0.22, seconds: 1 });
    if (at % 4 === 2) out.push({ what: 'hat', midi: 0, volume: 0.12, seconds: 1 });
    const lead = POLKA_LEAD[bar % 8][at];
    if (lead && Math.floor(bar / 8) % 3 !== 2) out.push({ what: 'piano', midi: lead, volume: 0.3, seconds: 0.45 }, { what: 'piano', midi: lead - 4, volume: 0.1, seconds: 0.35 });
    return out;
  }
  const [root, chord] = BEAT[bar % 4];
  if ([0, 3, 6].includes(at)) out.push({ what: 'bass', midi: low(root), volume: 0.55, seconds: 0.5 });
  if (at === 0) for (const c of chord) out.push({ what: 'piano', midi: root + c, volume: 0.2, seconds: 1.8 });
  if ([1, 2, 4, 5, 7].includes(at)) out.push({ what: 'guitar', midi: root + chord[(at + bar) % 3] + 12, volume: 0.13, seconds: 0.6 });
  if (at === 0 || at === 5) out.push({ what: 'kick', midi: 0, volume: 0.4, seconds: 1 });
  if (at === 2 || at === 6) out.push({ what: 'snare', midi: 0, volume: 0.3, seconds: 1 });
  out.push({ what: 'hat', midi: 0, volume: at % 2 ? 0.07 : 0.12, seconds: 1 });
  const lead = BEAT_LEAD[bar % 4][at];
  if (lead && Math.floor(bar / 4) % 2 === 1) out.push({ what: 'piano', midi: lead, volume: 0.24, seconds: 0.7 });
  return out;
}
