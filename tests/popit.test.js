import { describe, it, expect } from 'vitest';
import { mulberry32 } from '../src/lib/rng.js';
import { PopLogic, shapeMask, SHAPES, sizeFor, MELODY } from '../src/games/popit/index.js';

describe('popit logic', () => {
  it('every shape has a sensible bubble count at each size', () => {
    for (const s of SHAPES) {
      for (const n of [5, 7, 9]) {
        const k = shapeMask(s, n).filter(Boolean).length;
        expect(k, `${s}@${n}`).toBeGreaterThanOrEqual(6);
        expect(k, `${s}@${n}`).toBeLessThanOrEqual(n * n);
      }
    }
  });
  it('age scales board size', () => {
    expect(sizeFor(3)).toBe(5);
    expect(sizeFor(6)).toBe(7);
    expect(sizeFor(10)).toBe(9);
    expect(new PopLogic(mulberry32(1), 3).cells.length).toBeLessThan(new PopLogic(mulberry32(1), 10).cells.length + 40);
  });
  it('pops once, counts, and clears the board', () => {
    const L = new PopLogic(mulberry32(2), 3);
    const total = L.cells.length;
    expect(L.pop(0)).not.toBeNull();
    expect(L.pop(0)).toBeNull();
    expect(L.pop(999)).toBeNull();
    let last;
    for (let i = 1; i < total; i++) last = L.pop(i);
    expect(last.cleared).toBe(true);
    expect(L.cleared).toBe(true);
    expect(L.boards).toBe(1);
    expect(L.popCount).toBe(total);
  });
  it('nextBoard rotates shape and resets', () => {
    const L = new PopLogic(mulberry32(3), 6);
    const s = L.shape;
    L.nextBoard();
    expect(L.shape).not.toBe(s);
    expect(L.remaining).toBe(L.cells.length);
  });
  it('pitch varies by position, melody mode follows the tune', () => {
    const L = new PopLogic(mulberry32(4), 10);
    const ds = new Set(L.cells.map((_, i) => L.degreeOf(i)));
    expect(ds.size).toBeGreaterThan(3);
    L.melody = true;
    const got = [0, 1, 2, 3].map((i) => L.pop(i).degree);
    expect(got).toEqual(MELODY.slice(0, 4));
  });
  it('cursor moves within the shape and never leaves it', () => {
    const L = new PopLogic(mulberry32(5), 6);
    for (let k = 0; k < 20; k++) L.moveCursor(1, 0);
    expect(L.cells[L.cursor]).toBeDefined();
    const nb = L.neighbours(L.cursor, 1.5);
    expect(nb.every((x) => x.d <= 1.5)).toBe(true);
    L.pop(L.nearestUnpopped());
    expect(L.nearestUnpopped()).toBeGreaterThanOrEqual(0);
  });
});

describe('popit unicorn', () => {
  it('has enough bubbles at every size', () => {
    for (const n of [5, 7, 9]) expect(shapeMask('unicorn', n).filter(Boolean).length).toBeGreaterThanOrEqual(n === 5 ? 11 : 20);
  });
});
