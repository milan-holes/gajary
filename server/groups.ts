import { randomInt } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GROUPS, type Group } from '../src/online/protocol.ts';

/** As it is stored: numbers of players only, longest member first. Messages are never stored. */
export interface GroupRecord { id: number; name: string; owner: number; members: number[] }

/** Groups of players, in `groups.json`. A group without members is gone. */
export class Groups {
  private readonly list = new Map<number, GroupRecord>();
  private readonly file: string;
  private readonly name: (id: number) => string | null;
  private timer: NodeJS.Timeout | null = null;

  /** `name`: what a player is called, `null` once they are forgotten. */
  constructor(dir: string, name: (id: number) => string | null) {
    this.name = name;
    this.file = path.join(dir, 'groups.json');
    if (!fs.existsSync(this.file)) return;
    for (const g of JSON.parse(fs.readFileSync(this.file, 'utf8')) as GroupRecord[]) {
      this.list.set(g.id, g);
      for (const id of [...g.members]) if (name(id) === null) this.leave(g.id, id);
    }
  }

  of(id: number): GroupRecord | null {
    return this.list.get(id) ?? null;
  }

  mine(player: number): GroupRecord[] {
    return [...this.list.values()].filter((g) => g.members.includes(player));
  }

  /** With names, for the player's browser. */
  shown(player: number): Group[] {
    return this.mine(player).map((g) => ({ ...g, members: g.members.map((id) => ({ id, name: this.name(id) ?? '?' })) }));
  }

  make(owner: number, name: string): GroupRecord | null {
    if (this.mine(owner).length >= GROUPS.each) return null;
    let id: number;
    do id = randomInt(1000, 1_000_000_000); while (this.list.has(id));
    const g = { id, name, owner, members: [owner] };
    this.list.set(id, g);
    this.save();
    return g;
  }

  join(id: number, player: number): 'gone' | 'crowded' | 'enough' | null {
    const g = this.list.get(id);
    if (!g) return 'gone';
    if (g.members.includes(player)) return null;
    if (g.members.length >= GROUPS.members) return 'crowded';
    if (this.mine(player).length >= GROUPS.each) return 'enough';
    g.members.push(player);
    this.save();
    return null;
  }

  leave(id: number, player: number): void {
    const g = this.list.get(id), at = g?.members.indexOf(player) ?? -1;
    if (!g || at < 0) return;
    g.members.splice(at, 1);
    if (!g.members.length) this.list.delete(id);
    else if (g.owner === player) g.owner = g.members[0];
    this.save();
  }

  forget(player: number): void {
    for (const g of this.mine(player)) this.leave(g.id, player);
  }

  private save(): void {
    this.timer ??= setTimeout(() => this.flush(), 2000).unref();
  }

  /** Written whole and then swapped in, so that a crash never leaves half a file. */
  flush(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    fs.writeFileSync(`${this.file}.new`, `${JSON.stringify([...this.list.values()], null, 1)}\n`, { mode: 0o600 });
    fs.renameSync(`${this.file}.new`, this.file);
  }
}
