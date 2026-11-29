import { describe, it, expect } from 'vitest';
import { Logic as Compare } from '../src/games/compareit/index.js';
import { Logic as Spell, WORDS } from '../src/games/spellingbee/index.js';
import { Logic as Clock, fmt } from '../src/games/clockreader/index.js';
import { Logic as Animals } from '../src/games/animalsounds/index.js';
import { Logic as Colors } from '../src/games/colormatch/index.js';
import { Logic as Shadow } from '../src/games/shadowmatch/index.js';

function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

describe('compareit logic', () => {
  it('never produces equal counts and answer side is right', () => {
    const l = new Compare(rng(3), 10, true);
    for (let i = 0; i < 500; i++) {
      const r = l.nextRound();
      expect(r.left).not.toBe(r.right);
      expect(r.left).toBeGreaterThanOrEqual(1);
      expect(Math.max(r.left, r.right)).toBeLessThanOrEqual(10);
      const wantMax = r.ask !== 'fewer';
      const winner = (r.left > r.right) === wantMax ? 'left' : 'right';
      expect(r.side).toBe(winner);
    }
  });
  it('only asks bigger when numbers allowed', () => {
    const l = new Compare(rng(4), 5, false);
    for (let i = 0; i < 100; i++) expect(l.nextRound().ask).not.toBe('bigger');
  });
});

describe('spellingbee logic', () => {
  it('scramble contains exactly the word letters and differs from the word', () => {
    const l = new Spell(rng(5), 3, 5);
    for (let i = 0; i < 200; i++) {
      const r = l.nextRound();
      expect(r.tiles.map((t) => t.ch).sort().join('')).toBe(r.word.split('').sort().join(''));
      if (new Set(r.word).size > 1) expect(r.tiles.map((t) => t.ch).join('')).not.toBe(r.word);
    }
  });
  it('respects length range and check()', () => {
    const l = new Spell(rng(6), 3, 3);
    for (let i = 0; i < 50; i++) expect(l.nextRound().word).toHaveLength(3);
    expect(l.check('cat', 0, 'c')).toBe(true);
    expect(l.check('cat', 1, 'c')).toBe(false);
    expect(WORDS.every((w) => w.word.length >= 3 && w.word.length <= 5)).toBe(true);
  });
});

describe('clockreader logic', () => {
  it('correct is among unique choices', () => {
    for (const [mode, n] of [['hour', 3], ['quarter', 4], ['five', 4]]) {
      const l = new Clock(rng(7), mode, n);
      for (let i = 0; i < 200; i++) {
        const r = l.nextRound();
        expect(r.choices).toContain(r.label);
        expect(new Set(r.choices).size).toBe(r.choices.length);
        expect(r.choices).toHaveLength(n);
        expect(r.label).toBe(fmt(r.hour, r.minute));
        if (mode === 'hour') expect(r.minute).toBe(0);
        if (mode === 'quarter') expect(r.minute % 15).toBe(0);
        if (mode === 'five') expect(r.minute % 5).toBe(0);
      }
    }
  });
});

describe('matching games logic', () => {
  it('animalsounds: answer in unique choices', () => {
    const l = new Animals(rng(8), 4, true);
    const modes = new Set();
    for (let i = 0; i < 100; i++) {
      const r = l.nextRound();
      modes.add(r.mode);
      expect(r.choices).toContain(r.answer);
      expect(new Set(r.choices).size).toBe(4);
    }
    expect(modes.size).toBe(2);
  });
  it('colormatch: exactly one item of the target color', () => {
    const l = new Colors(rng(9), 9, 6);
    for (let i = 0; i < 100; i++) {
      const r = l.nextRound();
      expect(r.items).toHaveLength(9);
      expect(r.items.filter((x) => x.color === r.target.name)).toHaveLength(1);
      expect(r.items.filter((x) => x.correct)).toHaveLength(1);
    }
  });
  it('shadowmatch: distinct choices containing the answer', () => {
    const l = new Shadow(rng(10), 4);
    for (let i = 0; i < 100; i++) {
      const r = l.nextRound();
      expect(r.choices).toContain(r.answer);
      expect(new Set(r.choices).size).toBe(4);
    }
  });
});
