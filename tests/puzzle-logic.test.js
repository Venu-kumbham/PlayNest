import { describe, it, expect } from 'vitest';
import { SudokuLogic } from '../src/games/sudoku4/index.js';
import { slideLine, Logic2048 } from '../src/games/game2048/index.js';
import { outcome, counterOf, RpsLogic, MOVES } from '../src/games/rps/index.js';
import { YOUNG, MID, OLD, HARD, WordLogic } from '../src/games/wordguess/index.js';
import { BondLogic } from '../src/games/numberbonds/index.js';

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('sudoku', () => {
  const check = (size, blanks, seeds) => {
    for (let seed = 1; seed <= seeds; seed++) {
      const L = new SudokuLogic(rng(seed), size);
      const { puzzle, solution, blanks: got } = L.generate(blanks);
      expect(solution.every((v) => v >= 1 && v <= size)).toBe(true);
      expect(L.conflicts(solution).size).toBe(0);
      expect(L.isComplete(solution)).toBe(true);
      expect(L.countSolutions(puzzle, 2)).toBe(1);
      expect(puzzle.filter((v) => v === 0).length).toBe(got);
      expect(got).toBeGreaterThanOrEqual(blanks);
      puzzle.forEach((v, i) => v && expect(v).toBe(solution[i]));
    }
  };
  it('4x4 easy (6 blanks) unique', () => check(4, 6, 30));
  it('4x4 harder (10 blanks) unique', () => check(4, 10, 30));
  it('6x6 unique', () => check(6, 16, 10));
  it('solver counts multiple solutions and detects conflicts', () => {
    const L = new SudokuLogic(rng(1), 4);
    expect(L.countSolutions(new Array(16).fill(0), 2)).toBe(2);
    const g = new Array(16).fill(0);
    g[0] = 1;
    g[1] = 1;
    expect([...L.conflicts(g)].sort()).toEqual([0, 1]);
  });
});

describe('2048', () => {
  it('merges lines', () => {
    expect(slideLine([2, 2, 2, 2]).line).toEqual([4, 4, 0, 0]);
    expect(slideLine([2, 2, 4, 0]).line).toEqual([4, 4, 0, 0]);
    expect(slideLine([4, 2, 2, 0]).line).toEqual([4, 4, 0, 0]);
    expect(slideLine([2, 0, 2, 4]).line).toEqual([4, 4, 0, 0]);
    expect(slideLine([2, 2, 4, 4]).line).toEqual([4, 8, 0, 0]);
    expect(slideLine([4, 4, 8, 0]).line).toEqual([8, 8, 0, 0]); // no double merge
    expect(slideLine([2, 2, 2, 0]).line).toEqual([4, 2, 0, 0]);
    expect(slideLine([2, 4, 8, 16]).moved).toBe(false);
    expect(slideLine([2, 2, 2, 2]).gain).toBe(8);
  });
  it('move in all directions; spawn only if moved', () => {
    const L = new Logic2048(rng(3), 4);
    L.setGrid([2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    let r = L.move('left', { spawn: false });
    expect(r.moved).toBe(true);
    expect(r.scoreGain).toBe(4);
    expect(L.values().slice(0, 4)).toEqual([4, 0, 0, 0]);
    r = L.move('left');
    expect(r.moved).toBe(false);
    expect(r.spawned).toBeNull();
    expect(L.values().filter(Boolean).length).toBe(1);
    r = L.move('down');
    expect(r.moved).toBe(true);
    expect(r.spawned).not.toBeNull();
    expect(L.values()[12]).toBe(4);
    expect(L.values().filter(Boolean).length).toBe(2);
    const U = new Logic2048(rng(1), 3);
    U.setGrid([2, 0, 0, 2, 0, 0, 4, 0, 0]);
    U.move('up', { spawn: false });
    expect(U.values()).toEqual([4, 0, 0, 4, 0, 0, 0, 0, 0]);
    U.move('right', { spawn: false });
    expect(U.values()).toEqual([0, 0, 4, 0, 0, 4, 0, 0, 0]);
  });
  it('detects game over and picks the best move', () => {
    const L = new Logic2048(rng(1), 3);
    L.setGrid([2, 4, 2, 4, 2, 4, 2, 4, 2]);
    expect(L.canMove()).toBe(false);
    L.setGrid([2, 4, 2, 4, 2, 4, 2, 4, 4]);
    expect(L.canMove()).toBe(true);
    const B = new Logic2048(rng(1), 4);
    B.setGrid([2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(['left', 'right']).toContain(B.bestMove());
  });
});

describe('rps', () => {
  it('outcome table', () => {
    expect(outcome('rock', 'scissors')).toBe(1);
    expect(outcome('scissors', 'paper')).toBe(1);
    expect(outcome('paper', 'rock')).toBe(1);
    expect(outcome('scissors', 'rock')).toBe(-1);
    expect(outcome('paper', 'scissors')).toBe(-1);
    expect(outcome('rock', 'paper')).toBe(-1);
    for (const m of MOVES) expect(outcome(m, m)).toBe(0);
    for (const m of MOVES) expect(outcome(counterOf(m), m)).toBe(1);
  });
  it('first to 3, draws do not score, adaptive counters frequent move', () => {
    const L = new RpsLogic(rng(1), 6);
    L.play('rock', 'rock');
    expect(L.you + L.cpu).toBe(0);
    L.play('rock', 'scissors');
    L.play('rock', 'scissors');
    expect(L.over).toBe(false);
    L.play('rock', 'scissors');
    expect(L.over && L.playerWon).toBe(true);
    const A = new RpsLogic(() => 0.1, 12); // always takes the adaptive branch
    A.play('rock', 'rock');
    A.play('rock', 'rock');
    expect(A.computerPick()).toBe('paper');
    const Y = new RpsLogic(() => 0.1, 6);
    Y.history = ['rock', 'rock', 'rock'];
    expect(MOVES).toContain(Y.computerPick());
  });
});

describe('wordguess', () => {
  const lists = { YOUNG, MID, OLD, HARD };
  it('lists: uppercase A-Z, no duplicates, right lengths, emoji', () => {
    const all = [];
    for (const [name, list] of Object.entries(lists)) {
      for (const { w, e } of list) {
        expect(w, name).toMatch(/^[A-Z]+$/);
        expect(e.length).toBeGreaterThan(0);
        all.push(w);
      }
    }
    expect(new Set(all).size).toBe(all.length);
    expect(YOUNG.length + MID.length + OLD.length + HARD.length).toBeGreaterThanOrEqual(60);
    expect(YOUNG.length).toBeGreaterThanOrEqual(30);
    YOUNG.forEach(({ w }) => expect(w.length >= 3 && w.length <= 4, w).toBe(true));
    MID.forEach(({ w }) => expect(w.length >= 5 && w.length <= 6, w).toBe(true));
    [...OLD, ...HARD].forEach(({ w }) => expect(w.length >= 6 && w.length <= 8, w).toBe(true));
  });
  it('never repeats within a cycle; guessing and hint work', () => {
    const L = new WordLogic(rng(5), 6);
    const seen = new Set();
    for (let i = 0; i < YOUNG.length; i++) {
      const w = L.next().w;
      expect(seen.has(w)).toBe(false);
      seen.add(w);
    }
    L.next();
    const word = L.word;
    const wrong = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').find((c) => !word.includes(c));
    expect(L.guess(wrong)).toBe('miss');
    expect(L.lives).toBe(5);
    expect(L.guess(wrong)).toBe('dup');
    const h = L.hint();
    expect(word).toContain(h);
    for (const ch of word) L.guess(ch);
    expect(L.solved).toBe(true);
    const M = new WordLogic(rng(1), 6);
    M.next();
    const w2 = M.word;
    const bad = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').filter((c) => !w2.includes(c));
    bad.slice(0, 6).forEach((c) => M.guess(c));
    expect(M.lost).toBe(true);
  });
});

describe('numberbonds', () => {
  it('correct answer in unique choices, sums to target', () => {
    for (const age of [5, 6, 7, 9, 10, 14]) {
      const L = new BondLogic(rng(age), age);
      for (let i = 0; i < 200; i++) {
        const q = L.next();
        expect(q.given + q.answer).toBe(q.target);
        expect(q.choices).toContain(q.answer);
        expect(new Set(q.choices).size).toBe(q.choices.length);
        expect(q.choices.length).toBe(age <= 6 ? 3 : 4);
        expect(q.given).toBeGreaterThan(0);
        expect(q.answer).toBeGreaterThan(0);
        if (age <= 6) expect(q.target).toBe(10);
        if (age >= 10) {
          expect(q.target % 10).toBe(0);
          expect(q.target).toBeLessThanOrEqual(100);
          q.choices.forEach((c) => expect(c % 10).toBe(0));
        }
      }
    }
  });
});
