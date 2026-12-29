import { describe, it, expect } from 'vitest';
import { DrumLogic, PADS, KEY_TO_PAD, padsForAge } from '../src/games/drumjam/logic.js';

describe('drumjam logic', () => {
  it('has 8 pads with unique keys and digit mapping', () => {
    expect(PADS).toHaveLength(8);
    expect(new Set(PADS.map((p) => p.key)).size).toBe(8);
    expect(KEY_TO_PAD['1']).toBe(0);
    expect(KEY_TO_PAD[';']).toBe(7);
  });
  it('scales pads by age', () => {
    expect(padsForAge(3)).toHaveLength(4);
    expect(padsForAge(6)).toHaveLength(8);
  });
  it('does not capture hits when not recording', () => {
    const L = new DrumLogic();
    expect(L.hit(0)).toBe(false);
    expect(L.events).toHaveLength(0);
    expect(L.used.has(0)).toBe(true);
  });
  it('records quantized hits and plays them back', () => {
    const L = new DrumLogic({ age: 6, bpm: 120 }); // stepMs 125
    L.startRecord();
    L.update(250); L.update(260); // pos ~ 4.08
    expect(L.hit(2)).toBe(true);
    expect(L.events[0]).toEqual({ step: 4, pad: 2 });
    expect(L.hit(2)).toBe(false); // duplicate same step
    // run to the end of the pass
    let finished = false;
    for (let i = 0; i < 80 && !finished; i++) finished = L.update(125).finished;
    expect(finished).toBe(true);
    expect(L.recording).toBe(false);
    expect(L.loops).toBe(1);
    expect(L.running).toBe(true);
    // playback fires pad 2 once per loop
    let plays = 0;
    for (let i = 0; i < 64; i++) plays += L.update(125).play.filter((p) => p === 2).length;
    expect(plays).toBe(1);
  });
  it('coarse quantize for toddlers', () => {
    const L = new DrumLogic({ age: 3 });
    L.startRecord();
    L.update(L.stepMs * 5.2);
    L.hit(0);
    expect(L.events[0].step % 4).toBe(0);
  });
  it('empty recording pass stops without a loop', () => {
    const L = new DrumLogic({ bpm: 160 });
    L.startRecord();
    for (let i = 0; i < 200; i++) L.update(50);
    expect(L.running).toBe(false);
    expect(L.loops).toBe(0);
  });
  it('manual stop with captured events keeps loop; clear resets', () => {
    const L = new DrumLogic();
    L.startRecord();
    L.hit(1);
    expect(L.stopRecord()).toBe(true);
    expect(L.hasLoop).toBe(true);
    L.clear();
    expect(L.hasLoop).toBe(false);
    expect(L.running).toBe(false);
  });
  it('tempo clamps and score counts pads + loops', () => {
    const L = new DrumLogic();
    L.setBpm(500); expect(L.bpm).toBe(160);
    L.setBpm(10); expect(L.bpm).toBe(60);
    L.hit(0); L.hit(1);
    expect(L.score).toBe(2);
  });
});
