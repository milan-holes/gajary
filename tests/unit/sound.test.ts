import { describe, expect, it, vi } from 'vitest';
import { SoundEngine } from '../../src/audio/SoundEngine';

const param = () => ({ value: 0, cancelScheduledValues: vi.fn(), setTargetAtTime: vi.fn() });

describe('siren', () => {
  it('falls silent while the map is open and comes back afterwards', () => {
    const sound = new SoundEngine(), siren = param(), engine = param();
    Object.assign(sound, { ctx: { state: 'running', currentTime: 0 }, sirenGain: { gain: siren }, engineGain: { gain: engine }, sirenOsc: { frequency: param() }, engineOsc: { frequency: param() } });
    const last = (p: typeof siren) => p.setTargetAtTime.mock.calls.at(-1)![0] as number;
    sound.update(0.02, 1, true, 10, 2);
    expect(last(siren)).toBeGreaterThan(0);
    expect(last(engine)).toBeGreaterThan(0);
    for (let i = 0; i < 3; i++) sound.hush();
    expect(last(siren)).toBe(0);
    expect(last(engine)).toBe(0);
    // Said once, not in every frame
    expect(siren.setTargetAtTime).toHaveBeenCalledTimes(2);
    sound.update(0.02, 1.1, true, 10, 2);
    expect(last(siren)).toBeGreaterThan(0);
    sound.hush();
    expect(last(siren)).toBe(0);
  });
});
