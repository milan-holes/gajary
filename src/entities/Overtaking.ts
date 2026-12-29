/** Overtaking for cars, riders and the bus: when there is room and time for it. Nothing here draws, so the tests can play it. */
export interface Mover { x: number; z: number; yaw: number; speed: number; spec: { width: number; length: number; bike?: unknown } }

/** What drivers keep to on a clear street, m/s. The limit in the village is 50 km/h, 13.9 m/s; a tractor does 25. How fast who drives is a guess. */
const USUAL: Record<string, number> = {
  tractor: 6.8, van: 10.6, felicia: 10.2, fabia: 11.6, golf: 12.8, octavia: 12.4, suv: 12, sport: 13.6, police: 12.2, taxi: 13, ambulance: 14, jawa: 12.4, babetta: 8.4, bicycle: 4.7, scooter: 6,
};

/** Everybody has a speed of their own: that of the kind of vehicle, and up to a sixth more or less by who drives it. */
export function paceOf(kind: string, id: number, cruise?: number): number {
  const who = Math.sin(id * 78.233) * 43758.5453;
  return (USUAL[kind] ?? cruise ?? 11.5) * (0.84 + 0.32 * (who - Math.floor(who)));
}

/** How far the middle of one has to be from the other: more beside somebody on two wheels. */
export const apart = (a: Mover, b: Mover): number => (a.spec.width + b.spec.width) / 2 + (a.spec.bike && b.spec.bike ? 0.35 : b.spec.bike ? 0.85 : 0.5);

export interface Need { speed: number; seconds: number; metres: number }
/** How long it takes to get from `gap` metres behind the other one to well in front of them; `null` if it is not worth it. */
export function effort(v: Mover, o: Mover, gap: number, pace: number): Need | null {
  const speed = Math.min(pace * 1.2, Math.max(pace, o.speed + 3.5)), faster = speed - o.speed;
  if (pace - o.speed < 1.2 || faster < 1.8) return null;
  const seconds = (Math.max(0, gap) + v.spec.length + o.spec.length + 4) / faster;
  return seconds > 9 ? null : { speed, seconds, metres: speed * seconds };
}

/** Is the way free for so long, `left` metres beside where the vehicle is now? Counts who comes towards it, who overtakes from behind, and people on foot. */
export function wayFree(v: Mover, past: Mover, need: Need, left: number, others: Iterable<Mover>, people: Iterable<{ x: number; z: number }>): boolean {
  const s = Math.sin(v.yaw), c = Math.cos(v.yaw);
  for (const o of others) {
    if (o === v || o === past) continue;
    const dx = o.x - v.x, dz = o.z - v.z, on = dx * s + dz * c, side = dx * c - dz * s, along = Math.cos(o.yaw - v.yaw) * o.speed;
    // Far ahead the street may bend a little
    if (Math.abs(side - left) > (v.spec.width + o.spec.width) / 2 + 0.45 + Math.max(0, on) * 0.02) continue;
    const reach = (v.spec.length + o.spec.length) / 2;
    if (on >= -reach ? on - reach - 8 < need.metres - Math.min(0, along) * need.seconds - Math.max(0, along) * need.seconds : on > -28 && along > v.speed + 1) return false;
  }
  for (const p of people) {
    const dx = p.x - v.x, dz = p.z - v.z, on = dx * s + dz * c, side = dx * c - dz * s;
    if (on > -2 && on < need.metres + 6 && Math.abs(side - left) < v.spec.width / 2 + 0.9) return false;
  }
  return true;
}

/** Does the street go on without a bend for so many metres? `gone`: metres since the point `seg`. */
export function straight(pts: [number, number][], seg: number, dir: number, gone: number, metres: number): boolean {
  let left = metres + Math.max(0, gone), first: number | null = null;
  for (let i = seg; left > 0; i += dir) {
    const a = pts[i], b = pts[i + dir];
    if (!a || !b) return false;
    const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
    first ??= yaw;
    if (Math.cos(yaw - first) < 0.955) return false;
    left -= Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return true;
}
