import { askServer } from '../../online/server';

/** The real table, as it was when this was written and as it is now. */
export interface Standing { name: string; played: number; won: number; drawn: number; lost: number; scored: number; against: number; points: number }

const row = (name: string, played: number, won: number, drawn: number, lost: number, scored: number, against: number, points: number): Standing => ({ name, played, won, drawn, lost, scored, against, points });

/** From Futbalnet on 2026-12-29, after the autumn half. Stupava has three points less than its results give: a penalty of the league. */
export const SNAPSHOT: Standing[] = [
  row('ŠK Gajary', 10, 9, 1, 0, 48, 13, 28), row('ŠK Záhorák Plavecký Mikuláš', 10, 5, 3, 2, 17, 13, 18), row('FK Studienka', 11, 4, 1, 6, 23, 27, 13), row('FK CINEMAX Doľany', 9, 4, 1, 4, 17, 26, 13),
  row('FKM Stupava', 9, 5, 0, 4, 38, 28, 12), row('FC Suchohrad', 9, 2, 0, 7, 14, 22, 6), row('Obecný futbalový klub OFC 014 Vinosady', 10, 2, 0, 8, 18, 46, 6),
];

const count = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && Math.abs(v) < 1000;
/** What our server answers, if it makes sense. */
export function readAnswer(d: unknown): { rows: Standing[]; at: string } | null {
  const { rows, at } = (d ?? {}) as { rows?: unknown; at?: unknown };
  if (!Array.isArray(rows) || rows.length < 4 || rows.length > 24 || typeof at !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(at)) return null;
  const ok = (rows as Standing[]).every((r) => typeof r?.name === 'string' && r.name.length < 90 && [r.played, r.won, r.drawn, r.lost, r.scored, r.against, r.points].every(count));
  return ok ? { rows: rows as Standing[], at } : null;
}

/** Asks our own server, which asks Futbalnet; the page itself does not let browsers of other sites in. */
class Standings {
  public table = { league: 'MEVA Sport VII. liga (S7V)', season: '2026/2027', rows: SNAPSHOT };
  public at = '2026-12-29';
  public live = false;
  private asked = -Infinity;

  /** `true` if there is something new to show. Asks once in ten minutes at most. */
  public async refresh(now = Date.now(), ask: typeof fetch = fetch): Promise<boolean> {
    if (now - this.asked < 600_000) return false;
    this.asked = now;
    const got = readAnswer(await askServer('/api/league', ask).then((r) => r?.json() as Promise<unknown>).catch(() => null));
    if (!got) return false;
    this.table = { ...this.table, rows: got.rows };
    this.at = got.at;
    this.live = true;
    return true;
  }
}
export const standings = new Standings();
