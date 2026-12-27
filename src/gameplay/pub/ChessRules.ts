/** Chess with all its rules. Squares 0 … 63 from a8 to h1. Pieces: 1 pawn, 2 knight, 3 bishop, 4 rook, 5 queen, 6 king; white positive, black negative. */
export interface Position {
  board: Int8Array;
  turn: 1 | -1;
  /** Castling still allowed: 1 white short, 2 white long, 4 black short, 8 black long. */
  castle: number;
  /** Square behind a pawn that has just gone two steps, or -1. */
  passant: number;
  /** Half moves since the last capture or pawn move. */
  quiet: number;
}

/** From, to, and what a pawn becomes on the last rank (2 … 5, otherwise 0). */
export interface Move { from: number; to: number; becomes: number }

const BACK = [4, 2, 3, 5, 6, 3, 2, 4];
export function start(): Position {
  const board = new Int8Array(64);
  for (let i = 0; i < 8; i++) {
    board[i] = -BACK[i];
    board[8 + i] = -1;
    board[48 + i] = 1;
    board[56 + i] = BACK[i];
  }
  return { board, turn: 1, castle: 15, passant: -1, quiet: 0 };
}

const LETTERS = ' pnbrqk';
/** Forsyth-Edwards notation, for tests and for sending a position. */
export function fromFen(fen: string): Position {
  const [rows, turn, castle, passant, quiet] = fen.split(' '), board = new Int8Array(64);
  let at = 0;
  for (const ch of rows) {
    if (ch === '/') continue;
    if (ch >= '1' && ch <= '8') at += +ch;
    else board[at++] = LETTERS.indexOf(ch.toLowerCase()) * (ch === ch.toLowerCase() ? -1 : 1);
  }
  return {
    board, turn: turn === 'w' ? 1 : -1, castle: [...'KQkq'].reduce((n, c, i) => n | (castle.includes(c) ? 1 << i : 0), 0),
    passant: passant === '-' ? -1 : 'abcdefgh'.indexOf(passant[0]) + (8 - +passant[1]) * 8, quiet: +(quiet ?? 0),
  };
}

export const nameOf = (sq: number): string => 'abcdefgh'[sq & 7] + String(8 - (sq >> 3));

const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const DIAGONAL = [[1, 1], [1, -1], [-1, -1], [-1, 1]], STRAIGHT = [[1, 0], [0, 1], [-1, 0], [0, -1]], ALL = [...DIAGONAL, ...STRAIGHT];

/** Does `by` attack this square? */
export function attacked(board: Int8Array, sq: number, by: 1 | -1): boolean {
  const x = sq & 7, y = sq >> 3;
  const at = (dx: number, dy: number) => {
    const u = x + dx, v = y + dy;
    return u < 0 || u > 7 || v < 0 || v > 7 ? 0 : board[v * 8 + u] * by;
  };
  // A white pawn attacks upwards (smaller y), so it stands below
  if (at(-1, by) === 1 || at(1, by) === 1) return true;
  for (const [dx, dy] of KNIGHT) if (at(dx, dy) === 2) return true;
  for (const [dx, dy] of ALL) if (at(dx, dy) === 6) return true;
  for (const [lines, a] of [[DIAGONAL, 3], [STRAIGHT, 4]] as const)
    for (const [dx, dy] of lines)
      for (let k = 1; k < 8; k++) {
        const u = x + dx * k, v = y + dy * k;
        if (u < 0 || u > 7 || v < 0 || v > 7) break;
        const p = board[v * 8 + u] * by;
        if (p === a || p === 5) return true;
        if (p) break;
      }
  return false;
}

export const kingOf = (p: Position, side: 1 | -1): number => p.board.indexOf(6 * side);
export const inCheck = (p: Position): boolean => attacked(p.board, kingOf(p, p.turn), -p.turn as 1 | -1);

/** Moves that follow the way the pieces go; the king may still be left in check. */
function reach(p: Position, onlyCaptures: boolean): Move[] {
  const { board, turn } = p, out: Move[] = [];
  const add = (from: number, to: number) => {
    if (Math.abs(board[from]) === 1 && (to < 8 || to > 55)) for (const becomes of [5, 4, 3, 2]) out.push({ from, to, becomes });
    else out.push({ from, to, becomes: 0 });
  };
  for (let from = 0; from < 64; from++) {
    const kind = board[from] * turn;
    if (kind <= 0) continue;
    const x = from & 7, y = from >> 3;
    if (kind === 1) {
      const fwd = from - 8 * turn;
      if (!onlyCaptures || fwd < 8 || fwd > 55) if (!board[fwd]) {
        add(from, fwd);
        if (y === (turn === 1 ? 6 : 1) && !board[fwd - 8 * turn]) add(from, fwd - 8 * turn);
      }
      for (const dx of [-1, 1]) if (x + dx >= 0 && x + dx < 8 && (board[fwd + dx] * turn < 0 || fwd + dx === p.passant)) add(from, fwd + dx);
      continue;
    }
    const slides = kind >= 3 && kind <= 5;
    for (const [dx, dy] of kind === 2 ? KNIGHT : kind === 3 ? DIAGONAL : kind === 4 ? STRAIGHT : ALL)
      for (let k = 1; k < (slides ? 8 : 2); k++) {
        const u = x + dx * k, v = y + dy * k;
        if (u < 0 || u > 7 || v < 0 || v > 7) break;
        const to = v * 8 + u, there = board[to] * turn;
        if (there > 0) break;
        if (there < 0 || !onlyCaptures) add(from, to);
        if (there) break;
      }
    if (kind === 6 && !onlyCaptures) {
      const foe = -turn as 1 | -1, home = turn === 1 ? 60 : 4, [short, long] = turn === 1 ? [1, 2] : [4, 8];
      if (from !== home || !(p.castle & (short | long)) || attacked(board, home, foe)) continue;
      if (p.castle & short && !board[home + 1] && !board[home + 2] && !attacked(board, home + 1, foe)) add(home, home + 2);
      if (p.castle & long && !board[home - 1] && !board[home - 2] && !board[home - 3] && !attacked(board, home - 1, foe)) add(home, home - 2);
    }
  }
  return out;
}

/** Castling rights lost when something leaves or arrives on a corner or the king's square. */
const RIGHTS: Record<number, number> = { 60: 3, 63: 1, 56: 2, 4: 12, 7: 4, 0: 8 };

export function play(p: Position, m: Move): Position {
  const board = p.board.slice(), piece = board[m.from], kind = Math.abs(piece), taken = board[m.to];
  board[m.from] = 0;
  board[m.to] = m.becomes ? m.becomes * p.turn : piece;
  if (kind === 1 && m.to === p.passant) board[m.to + 8 * p.turn] = 0;
  if (kind === 6 && Math.abs(m.to - m.from) === 2) {
    const short = m.to > m.from, corner = short ? m.to + 1 : m.to - 2;
    board[short ? m.to - 1 : m.to + 1] = board[corner];
    board[corner] = 0;
  }
  return {
    board, turn: -p.turn as 1 | -1, castle: p.castle & ~((RIGHTS[m.from] ?? 0) | (RIGHTS[m.to] ?? 0)),
    passant: kind === 1 && Math.abs(m.to - m.from) === 16 ? (m.to + m.from) / 2 : -1, quiet: kind === 1 || taken ? 0 : p.quiet + 1,
  };
}

const safe = (p: Position, after: Position): boolean => !attacked(after.board, kingOf(after, p.turn), after.turn);

/** Every move the rules allow. */
export const moves = (p: Position): Move[] => reach(p, false).filter((m) => safe(p, play(p, m)));

/** Same position with the same possibilities: three times is a draw. */
export const keyOf = (p: Position): string => `${p.board.join('')}${p.turn}${p.castle}${p.passant}`;

export type Ending = 'mate' | 'stalemate' | 'repetition' | 'fifty' | 'material';

/** Neither side could ever mate: bare kings, or one bishop or knight more. */
function hopeless(board: Int8Array): boolean {
  let light = 0;
  for (const p of board) {
    const k = Math.abs(p);
    if (k === 1 || k > 3 && k < 6) return false;
    if (k === 2 || k === 3) light++;
  }
  return light < 2;
}

/** How it has ended, or `null`. `history`: keys of all positions so far, this one included. */
export function ending(p: Position, history: string[]): Ending | null {
  if (!moves(p).length) return inCheck(p) ? 'mate' : 'stalemate';
  if (hopeless(p.board)) return 'material';
  if (p.quiet >= 100) return 'fifty';
  const key = keyOf(p);
  return history.filter((k) => k === key).length >= 3 ? 'repetition' : null;
}

const WORTH = [0, 100, 320, 330, 500, 900, 0];
/** Bonus of a square for white, by piece: pawns forward, knights in the middle, the king behind its pawns. */
function placed(kind: number, x: number, y: number, late: boolean): number {
  const mid = 3.5 - Math.max(Math.abs(x - 3.5), Math.abs(y - 3.5)), up = 7 - y;
  if (kind === 1) return (up - 1) * (late ? 12 : 4) + (x > 1 && x < 6 ? (up === 3 ? 22 : up === 2 ? 8 : 0) : 0);
  if (kind === 2) return mid * 14 - 22;
  if (kind === 3) return mid * 7 - (y === 7 ? 12 : 0);
  if (kind === 4) return y === 1 ? 20 : x === 3 || x === 4 ? 6 : 0;
  if (kind === 5) return mid * 3;
  return late ? mid * 12 : (y === 7 ? 0 : -30 * (7 - y)) + (x === 6 || x === 2 ? 28 : x === 4 || x === 3 ? -6 : 8);
}

/** Hundredths of a pawn, seen by whoever is to move. */
export function judge(p: Position): number {
  let heavy = 0, sum = 0;
  for (const q of p.board) if (Math.abs(q) > 1 && Math.abs(q) < 6) heavy += WORTH[Math.abs(q)];
  const late = heavy < 2600;
  for (let sq = 0; sq < 64; sq++) {
    const q = p.board[sq], k = Math.abs(q);
    if (!q) continue;
    const y = sq >> 3;
    sum += Math.sign(q) * (WORTH[k] + placed(k, sq & 7, q > 0 ? y : 7 - y, late));
  }
  return sum * p.turn;
}

const MATE = 100000;
const gain = (p: Position, m: Move): number => {
  const taken = Math.abs(p.board[m.to]);
  return (taken ? WORTH[taken] * 10 - WORTH[Math.abs(p.board[m.from])] : 0) + m.becomes * 100;
};

class Stop extends Error {}

function search(p: Position, depth: number, alpha: number, beta: number, ply: number, until: () => boolean): number {
  if (until()) throw new Stop();
  const calm = depth <= 0;
  if (calm) {
    // Not in the middle of an exchange: first see where the captures lead
    const now = judge(p);
    if (now >= beta || depth < -5) return now;
    alpha = Math.max(alpha, now);
  }
  const list = reach(p, calm).sort((a, b) => gain(p, b) - gain(p, a));
  let best = calm ? alpha : -Infinity, any = false;
  for (const m of list) {
    const after = play(p, m);
    if (!safe(p, after)) continue;
    any = true;
    best = Math.max(best, -search(after, depth - 1, -beta, -alpha, ply + 1, until));
    alpha = Math.max(alpha, best);
    if (alpha >= beta) break;
  }
  if (!any && !calm) return inCheck(p) ? ply - MATE : 0;
  return best;
}

export const LEVELS = [
  { sk: 'Začiatočník', en: 'Beginner', depth: 1, slip: 0.35, ms: 200 },
  { sk: 'Štamgast', en: 'Regular', depth: 2, slip: 0.08, ms: 400 },
  { sk: 'Majster krčmy', en: 'Master of the pub', depth: 4, slip: 0, ms: 900 },
] as const;

/** The move of the other side of the table. `slip`: how often they do not look properly. */
export function choose(p: Position, level: number, random: () => number, now: () => number = () => performance.now(), history: string[] = []): Move | null {
  const { depth, slip, ms } = LEVELS[level];
  let list = moves(p);
  if (!list.length) return null;
  if (random() < slip) return list[Math.floor(random() * list.length)];
  const end = now() + ms;
  let best = list[0];
  try {
    for (let d = 1; d <= depth; d++) {
      const rated = list.map((m) => ({ m, v: -Infinity }));
      let alpha = -Infinity;
      for (const r of rated) {
        const after = play(p, r.m), seen = history.filter((k) => k === keyOf(after)).length;
        // Not round in circles when it stands well
        r.v = -search(after, d - 1, -Infinity, -alpha + 12, 1, () => d > 1 && now() > end) - seen * 40 + random() * 8;
        alpha = Math.max(alpha, r.v);
      }
      rated.sort((a, b) => b.v - a.v);
      list = rated.map((r) => r.m);
      best = list[0];
    }
  } catch (e) {
    if (!(e instanceof Stop)) throw e;
  }
  return best;
}
