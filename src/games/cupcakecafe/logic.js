// Cupcake Cafe: pure logic (no DOM, no timers). Mistakes only lower the tip; customers never leave.

export const CUSTOMERS = ['🐶', '🐱', '🐰', '🐻', '🐼', '🦊', '🐸', '🐵', '🦁', '🐯'];

export const OPTIONS = {
  base: [
    { id: 'vanilla', color: '#ffe8b5', label: '🍦' },
    { id: 'choco', color: '#8d5a3c', label: '🍫' },
    { id: 'berry', color: '#ffb3c7', label: '🍓' },
    { id: 'blue', color: '#9ab8ff', label: '🫐' },
  ],
  frosting: [
    { id: 'pink', color: '#ff8fb8' },
    { id: 'sky', color: '#6ec6ff' },
    { id: 'mint', color: '#7ee8a8' },
    { id: 'sun', color: '#ffe066' },
  ],
  topping: [
    { id: 'cherry', emoji: '🍒' },
    { id: 'star', emoji: '⭐' },
    { id: 'candy', emoji: '🍬' },
    { id: 'rainbow', emoji: '🌈' },
  ],
  extra: [
    { id: 'honey', emoji: '🍯' },
    { id: 'glitter', emoji: '✨' },
    { id: 'snow', emoji: '❄️' },
    { id: 'heart', emoji: '💖' },
  ],
};

export function configForAge(age) {
  const a = Number.isFinite(age) ? age : 6;
  if (a <= 4) return { steps: ['base', 'frosting'], choices: 2 };
  if (a <= 7) return { steps: ['base', 'frosting', 'topping'], choices: 3 };
  if (a <= 9) return { steps: ['base', 'frosting', 'topping'], choices: 4 };
  return { steps: ['base', 'frosting', 'topping', 'extra'], choices: 4 };
}

export class CafeLogic {
  constructor(random, age) {
    this.random = random;
    const c = configForAge(age);
    this.steps = c.steps;
    this.nChoices = c.choices;
    this.score = 0;
    this.coins = 0;
    this.served = 0;
    this.perfect = 0;
    this.lastCustomer = -1;
    this.newOrder();
  }

  rnd(n) { return Math.floor(this.random() * n) % n; }

  newOrder() {
    let ci = this.rnd(CUSTOMERS.length);
    if (ci === this.lastCustomer) ci = (ci + 1) % CUSTOMERS.length;
    this.lastCustomer = ci;
    this.customer = CUSTOMERS[ci];
    this.order = {};
    this.built = {};
    for (const s of this.steps) this.order[s] = OPTIONS[s][this.rnd(OPTIONS[s].length)].id;
    this.stepIdx = 0;
    this.mistakes = 0;
    this.ready = false;
    this.pickChoices();
    return this.order;
  }

  get step() { return this.ready ? null : this.steps[this.stepIdx]; }

  /** Choice ids for the current step: always contains the right answer, size = nChoices, stable order. */
  pickChoices() {
    const s = this.step;
    if (!s) { this.choices = []; return this.choices; }
    const right = this.order[s];
    const others = OPTIONS[s].map((o) => o.id).filter((id) => id !== right);
    // shuffle others deterministically with the injected rng
    for (let i = others.length - 1; i > 0; i--) { const j = this.rnd(i + 1); [others[i], others[j]] = [others[j], others[i]]; }
    const list = [right, ...others.slice(0, this.nChoices - 1)];
    for (let i = list.length - 1; i > 0; i--) { const j = this.rnd(i + 1); [list[i], list[j]] = [list[j], list[i]]; }
    this.choices = list;
    return list;
  }

  /** type: 'ok' | 'ready' | 'wrong' | 'invalid' */
  pick(id) {
    const s = this.step;
    if (!s || !this.choices.includes(id)) return { type: 'invalid' };
    if (id !== this.order[s]) { this.mistakes++; return { type: 'wrong', step: s }; }
    this.built[s] = id;
    this.stepIdx++;
    if (this.stepIdx >= this.steps.length) { this.ready = true; this.choices = []; return { type: 'ready', step: s }; }
    this.pickChoices();
    return { type: 'ok', step: s };
  }

  hint() { const s = this.step; return s ? this.order[s] : null; }

  tip() { return Math.max(0, 3 - this.mistakes); }

  /** Serve the finished cupcake. */
  serve() {
    if (!this.ready) return { type: 'invalid' };
    const tip = this.tip();
    const perfect = this.mistakes === 0;
    const coins = 3 + tip;
    this.coins += coins;
    this.score += perfect ? 2 : 1;
    this.served++;
    if (perfect) this.perfect++;
    const res = { type: 'served', coins, tip, perfect };
    this.newOrder();
    return res;
  }
}
