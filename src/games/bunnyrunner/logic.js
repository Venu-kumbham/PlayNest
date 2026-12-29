// Pure Bunny Runner logic. Distances in metres; player sits at dist 0, objects approach (dist decreases).
export const TRIP_MS = 90000;
export const JUMP_MS = 650;
export const SLIDE_MS = 600;
export const OOPS_MS = 1600;
export const MILESTONES = [50, 100, 200];

export class RunLogic {
  constructor(random, age = 6, tripMs = TRIP_MS) {
    this.random = random;
    this.age = age;
    this.tripMs = tripMs;
    this.lanes = age <= 4 ? 2 : 3;
    this.baseSpeed = age <= 4 ? 7 : age < 8 ? 9 : 12; // m/s
    this.maxSpeed = this.baseSpeed * 1.45;
    this.obstacleChance = age < 8 ? 0.45 : 0.7;
    this.gems = age >= 5;
    this.carrotValue = 1;
    this.reset();
  }

  reset() {
    this.lane = Math.floor(this.lanes / 2);
    this.elapsed = 0;
    this.speed = this.baseSpeed;
    this.items = [];
    this.nextSpawn = 30;
    this.distance = 0;
    this.score = 0;
    this.carrots = 0;
    this.combo = 0;
    this.oopsCount = 0;
    this.jumpT = 0;
    this.slideT = 0;
    this.invuln = 0;
    this.stumble = 0;
    this.done = false;
    this.milestonesHit = new Set();
  }

  get airborne() { return this.jumpT > 0; }
  get sliding() { return this.slideT > 0; }
  /** 0..1 arc height of the jump */
  get jumpHeight() {
    if (!this.jumpT) return 0;
    const p = 1 - this.jumpT / JUMP_MS;
    return 4 * p * (1 - p);
  }
  get progress() { return Math.min(1, this.elapsed / this.tripMs); }
  /** pickup pitch step, climbs with combo */
  get pitchStep() { return Math.min(this.combo, 12); }

  moveLeft() { if (this.lane > 0) { this.lane--; return true; } return false; }
  moveRight() { if (this.lane < this.lanes - 1) { this.lane++; return true; } return false; }
  jump() { if (!this.jumpT && !this.stumble) { this.jumpT = JUMP_MS; this.slideT = 0; return true; } return false; }
  slide() { if (!this.slideT && !this.stumble) { this.slideT = SLIDE_MS; this.jumpT = 0; return true; } return false; }

  spawnPattern() {
    const r = this.random;
    const at = this.nextSpawn;
    const lane = Math.floor(r() * this.lanes);
    if (r() < this.obstacleChance) {
      const kind = r() < 0.5 ? 'rock' : 'branch';
      this.items.push({ type: kind, lane, dist: at });
      // a carrot reward arc in a neighbouring (safe) lane
      const safe = (lane + 1) % this.lanes;
      for (let i = 0; i < 3; i++) this.items.push({ type: 'carrot', lane: safe, dist: at - 2 + i * 2 });
      if (this.age >= 8 && this.lanes > 2 && r() < 0.5) {
        const l2 = (lane + 2) % this.lanes;
        this.items.push({ type: r() < 0.5 ? 'rock' : 'branch', lane: l2, dist: at + 3 });
      }
      this.nextSpawn = at + 14 + r() * 6;
    } else {
      const gem = this.gems && r() < (this.age >= 8 ? 0.35 : 0.15);
      const n = 4 + Math.floor(r() * 4);
      for (let i = 0; i < n; i++) this.items.push({ type: gem ? 'gem' : 'carrot', lane, dist: at + i * 2 });
      this.nextSpawn = at + n * 2 + 8 + r() * 6;
    }
  }

  /** Lane with the most carrots/gems in the next 40 m (for the hint arrow). */
  bestLane() {
    const tot = new Array(this.lanes).fill(0);
    for (const it of this.items) if ((it.type === 'carrot' || it.type === 'gem') && it.dist > 0 && it.dist < 40) tot[it.lane] += it.type === 'gem' ? 5 : 1;
    let best = this.lane, bv = -1;
    tot.forEach((v, i) => { if (v > bv) { bv = v; best = i; } });
    return bv > 0 ? best : this.lane;
  }

  /** events: {type:'carrot'|'gem'|'oops'|'milestone'|'done'|'jump-land', ...} */
  update(dtMs) {
    const ev = [];
    if (this.done) return ev;
    const s = dtMs / 1000;
    this.elapsed += dtMs;
    this.speed = Math.min(this.maxSpeed, this.baseSpeed + (this.maxSpeed - this.baseSpeed) * Math.min(1, this.elapsed / (this.tripMs * 0.7)));
    const move = this.speed * s;
    this.distance += move;
    this.nextSpawn -= move;
    while (this.nextSpawn < 60) this.spawnPattern();
    if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - dtMs);
    if (this.stumble > 0) this.stumble = Math.max(0, this.stumble - dtMs);
    if (this.jumpT > 0) {
      this.jumpT -= dtMs;
      if (this.jumpT <= 0) { this.jumpT = 0; ev.push({ type: 'land' }); }
    }
    if (this.slideT > 0) this.slideT = Math.max(0, this.slideT - dtMs);

    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      const prev = it.dist;
      it.dist -= move;
      if (it.dist < -8) { this.items.splice(i, 1); continue; }
      if (it.lane !== this.lane) continue;
      const crossed = prev >= -0.6 && it.dist <= 0.6; // passes the player this frame or is at the player
      if (!(it.dist <= 0.6 && it.dist >= -0.6) && !crossed) continue;
      if (it.type === 'carrot' || it.type === 'gem') {
        const pts = it.type === 'gem' ? 5 : this.carrotValue;
        this.items.splice(i, 1);
        this.combo++;
        this.carrots += pts;
        this.score += pts;
        ev.push({ type: it.type, points: pts, pitch: this.pitchStep });
        for (const m of MILESTONES) {
          if (this.score >= m && !this.milestonesHit.has(m)) { this.milestonesHit.add(m); ev.push({ type: 'milestone', value: m }); }
        }
      } else {
        const h = this.jumpHeight;
        const cleared = it.type === 'rock' ? h > 0.3 : this.sliding;
        if (cleared) continue;
        this.items.splice(i, 1);
        if (this.invuln > 0) continue;
        this.invuln = OOPS_MS;
        this.stumble = 600;
        this.combo = 0;
        this.oopsCount++;
        ev.push({ type: 'oops', kind: it.type });
      }
    }
    if (this.elapsed >= this.tripMs) {
      this.done = true;
      ev.push({ type: 'done' });
    }
    return ev;
  }
}
