// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { OddLogic, countForAge } from '../src/games/oddoneout/index.js';
import { PatternLogic } from '../src/games/nextpattern/index.js';
import { JigsawLogic, SCENES, gridSizeForAge } from '../src/games/jigsaw/index.js';
import { TicTacLogic, winner, minimax, bestMoves, emptyCells, isFull, findWinningMove } from '../src/games/tictactoe/index.js';
import { HanoiLogic, optimalMoves } from '../src/games/hanoi/index.js';
import { LightsLogic } from '../src/games/lightsout/index.js';

function rng(seed = 1) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

describe('oddoneout', () => {
  it('always has exactly one odd item', () => {
    const l = new OddLogic(rng(3));
    for (const age of [3, 5, 6, 8, 12])
      for (let k = 0; k < 100; k++) {
        const { items, oddIndex } = l.makeRound(countForAge(age));
        expect(items.filter((_, i) => i !== oddIndex).every((v) => v === items[(oddIndex + 1) % items.length])).toBe(true);
        expect(items.filter((v) => v === items[oddIndex])).toHaveLength(1);
      }
  });
});

describe('nextpattern', () => {
  it('answer is among unique options', () => {
    const l = new PatternLogic(rng(5));
    for (const age of [4, 5, 7, 9, 14])
      for (let k = 0; k < 200; k++) {
        const q = l.makeQuestion(age, k % 10);
        expect(q.options).toContain(q.answer);
        expect(new Set(q.options).size).toBe(q.options.length);
        expect(q.options.length).toBeGreaterThanOrEqual(3);
        expect(q.options.length).toBeLessThanOrEqual(4);
      }
  });
});

describe('jigsaw', () => {
  it('scrambles into a valid non-solved permutation and hint progresses to solved', () => {
    expect(SCENES.length).toBeGreaterThanOrEqual(5);
    expect([gridSizeForAge(4), gridSizeForAge(7), gridSizeForAge(12)]).toEqual([2, 3, 4]);
    for (const n of [2, 3, 4]) {
      const j = new JigsawLogic(rng(n), n);
      expect([...j.arr].sort((a, b) => a - b)).toEqual(Array.from({ length: n * n }, (_, i) => i));
      expect(j.isSolved()).toBe(false);
      let guard = 0;
      while (!j.isSolved() && guard++ < 50) j.hintSwap();
      expect(j.isSolved()).toBe(true);
    }
    const j = new JigsawLogic(rng(9), 3);
    j.swap(0, 1);
    expect([...j.arr].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });
});

describe('tictactoe', () => {
  it('perfect O never loses against any X play, and takes an immediate win', () => {
    const logic = new TicTacLogic(rng(2), 12, 0);
    const play = (b, turn) => {
      const w = winner(b);
      if (w) return expect(w).not.toBe('X');
      if (isFull(b)) return;
      if (turn === 'X') {
        for (const i of emptyCells(b)) {
          b[i] = 'X';
          play(b, 'O');
          b[i] = null;
        }
      } else {
        const m = logic.computerMove(b, 'O');
        b[m] = 'O';
        play(b, 'X');
        b[m] = null;
      }
    };
    play(Array(9).fill(null), 'X');
    const b = ['O', 'O', null, 'X', 'X', null, null, null, null];
    expect(logic.computerMove(b, 'O')).toBe(2);
    expect(bestMoves(b.slice(), 'O')).toEqual([2]);
    expect(minimax(Array(9).fill(null), 'X')).toBe(0);
  });
  it('mid-age computer wins/blocks when able', () => {
    const l = new TicTacLogic(rng(4), 8);
    expect(l.computerMove(['O', 'O', null, 'X', 'X', null, null, null, null])).toBe(2);
    expect(l.computerMove(['X', 'X', null, 'O', null, null, null, null, null])).toBe(2);
    expect(findWinningMove(['X', 'X', null, null, null, null, null, null, null], 'X')).toBe(2);
  });
});

describe('hanoi', () => {
  it('solver finds the optimal 2^n-1 solution and it solves the game', () => {
    for (let n = 1; n <= 6; n++) {
      const h = new HanoiLogic(n);
      const path = h.solve();
      expect(path).toHaveLength(optimalMoves(n));
      for (const [f, t] of path) expect(h.move(f, t)).toBe(true);
      expect(h.isSolved()).toBe(true);
    }
  });
  it('rejects illegal moves and solves from mid-game', () => {
    const h = new HanoiLogic(3);
    expect(h.move(1, 2)).toBe(false);
    h.move(0, 1);
    expect(h.move(0, 1)).toBe(false); // bigger on smaller
    const path = h.solve();
    path.forEach(([f, t]) => h.move(f, t));
    expect(h.isSolved()).toBe(true);
  });
});

describe('lightsout', () => {
  it('generated puzzles are solvable and the solution solves them; hints stay valid', () => {
    for (const n of [3, 4, 5])
      for (let k = 0; k < 40; k++) {
        const l = new LightsLogic(rng(n * 100 + k), n);
        expect(l.isSolved()).toBe(false);
        const x = l.solve();
        expect(x).not.toBeNull();
        const copy = new LightsLogic(rng(1), n);
        copy.cells = l.cells.slice();
        x.forEach((v, i) => v && copy.press(i));
        expect(copy.isSolved()).toBe(true);
        // follow hints, with a random detour move midway
        const r = rng(k + 7);
        let guard = 0;
        while (!l.isSolved() && guard++ < 100) {
          if (guard === 2) l.press(Math.floor(r() * n * n));
          else {
            const hnt = l.hint();
            expect(hnt).toBeGreaterThanOrEqual(0);
            l.press(hnt);
          }
        }
        expect(l.isSolved()).toBe(true);
      }
  });
});
