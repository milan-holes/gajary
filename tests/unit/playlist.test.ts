import { describe, expect, it } from 'vitest';
import { MOST, readLink, readLinks, tidySongs } from '../../src/audio/YouTube';

const ID = 'dQw4w9WgXcQ';

describe('links to YouTube', () => {
  it('are read in all their forms', () => {
    for (const t of [ID, `https://www.youtube.com/watch?v=${ID}&t=42s`, `youtu.be/${ID}?si=abc`, `https://m.youtube.com/watch?app=x&v=${ID}`, `https://music.youtube.com/watch?v=${ID}`, `https://www.youtube.com/shorts/${ID}`, `https://www.youtube.com/live/${ID}`])
      expect(readLink(t), t).toMatchObject({ id: ID, list: false });
    expect(readLink('https://www.youtube.com/playlist?list=PL1234567890abcdef')).toMatchObject({ id: 'PL1234567890abcdef', list: true });
  });

  it('are nothing else', () => {
    for (const t of ['', 'hello', 'https://example.com/watch?v=dQw4w9WgXcQ', 'https://youtube.com.evil.org/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com/watch?v=<script>', 'javascript:alert(1)']) expect(readLink(t), t).toBeNull();
  });

  it('come once each, and not without end', () => {
    const { songs, bad } = readLinks(`${ID}, youtu.be/${ID} nonsense`, []);
    expect([songs.length, bad]).toEqual([1, 1]);
    expect(readLinks(ID, songs).songs).toEqual([]);
    expect(tidySongs([{ id: ID, title: 5 }, { id: '"><b>' }, null, 3])).toEqual([{ id: ID, list: false, title: '5' }]);
    expect(tidySongs('x')).toEqual([]);
    expect(tidySongs(Array.from({ length: 500 }, () => ({ id: ID }))).length).toBe(MOST);
  });
});
