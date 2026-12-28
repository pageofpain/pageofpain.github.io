// The playable title. Same numbers as the real game: 30 px tiles, 60 steps a second. No drawing in here, so it can be tested on its own.
export const T = 30, PW = 24, PH = 28, RUN = 3.6, JUMP = -10.4, GRAV = .6;

/** Letters are the platforms. act: what a letter does the first time you stand on it. */
export function makeLevel(tall) {
  const L = { tall, solids: [], traps: [], letters: [] };
  const block = (x, y, w, h = 30) => L.solids.push({ x: x * T, y: y * T, w: w * T, h: h * T, on: true });
  const word = (text, x, y, w, h, acts, gold) => {
    for (const ch of text) { if (ch === ' ') { x += w * .55; continue; }
      const cw = ch === 'I' ? w * .62 : w, s = { x: x * T, y: y * T, w: cw * T, h: h * T, on: true, ch, gold: gold && gold.includes(L.letters.length), act: acts[L.letters.length] };
      L.letters.push(s); L.solids.push(s); x += cw + .22; }
  };
  if (!tall) {
    L.W = 32; L.start = [1.6, 13]; block(-20, 14, 24.6); block(2.7, 12, 1.9, 2.2);
    word('PAGE OF PAIN', 5.3, 10, 2.02, 3, { 1: 'blade', 3: 'drop', 4: 'drop', 5: 'spike', 8: 'drop', 9: 'blade' }, [6, 7, 8, 9]);
    block(28.6, 12, 24); L.door = [30.2, 12]; L.kill = 24;
  } else {
    L.W = 16; L.start = [1.2, 18]; block(-20, 19, 22.9);
    word('PAGE OF', .6, 12, 1.6, 3, { 1: 'spike', 3: 'blade', 4: 'drop' }, []);
    word('PAIN', 4.1, 17, 1.92, 2.8, { 7: 'blade', 8: 'drop' }, [6, 7, 8, 9]);
    block(12.5, 16.3, 24, 14); block(14.6, 14.1, 24, 3); L.door = [1.4, 12]; L.kill = 25;
  }
  return L;
}

export class Sim {
  constructor(tall) { this.tall = tall; this.deaths = 0; this.events = []; this.reset(); }
  reset() {
    const L = this.L = makeLevel(this.tall);
    Object.assign(this, { x: L.start[0] * T - PW / 2, y: (L.start[1] + 1) * T - PH, vx: 0, vy: 0, ground: true, coyote: 0, buffer: 0, face: 1, t: 0, dead: 0, won: 0, blades: [], spikes: [], held: false });
  }
  clone() {
    const c = Object.create(Sim.prototype); Object.assign(c, this); c.events = [];
    c.L = { ...this.L, solids: this.L.solids.map(s => ({ ...s })) }; c.L.letters = c.L.solids.filter(s => s.ch);
    c.blades = this.blades.map(b => ({ ...b })); c.spikes = this.spikes.map(b => ({ ...b })); return c;
  }
  die(word, by) { if (this.dead || this.won) return; this.dead = 1; this.deaths++; this.events.push({ type: 'die', word, by, x: this.x + PW / 2, y: this.y + PH / 2 }); }
  step(inp) {
    this.t++; if (this.dead) { this.dead++; return; } if (this.won) { this.won++; return; }
    const dir = (inp.r ? 1 : 0) - (inp.l ? 1 : 0); this.vx = dir * RUN; if (dir) this.face = dir;
    if (inp.j && !this.held) this.buffer = 7; this.held = inp.j;
    if (this.buffer > 0) this.buffer--; this.coyote = this.ground ? 6 : Math.max(0, this.coyote - 1);
    if (this.buffer > 0 && this.coyote > 0) { this.vy = JUMP; this.buffer = this.coyote = 0; this.ground = false; this.events.push({ type: 'jump' }); }
    if (!inp.j && this.vy < -4) this.vy = -4;
    this.vy = Math.min(this.vy + GRAV, 13);
    const S = this.L.solids;
    this.x += this.vx;
    for (const s of S) if (s.on && this.hit(s)) this.x = this.vx > 0 ? s.x - PW : s.x + s.w;
    this.x = Math.max(this.x, 0); this.x = Math.min(this.x, this.L.W * T - PW);
    this.y += this.vy; const was = this.ground; this.ground = false;
    for (const s of S) if (s.on && this.hit(s)) {
      if (this.vy > 0) { this.y = s.y - PH; this.ground = true; if (!was) this.events.push({ type: 'land' }); if (s.act && !s.used) this.trap(s); } else this.y = s.y + s.h;
      this.vy = 0;
    }
    for (const s of S) {
      if (s.shake) { if (++s.shake > 26) { s.shake = 0; s.fall = .1; s.on = false; } }
      if (s.fall) { s.fall += .6; s.y += s.fall; s.spin = (s.spin || 0) + .02; }
    }
    const cx = this.x + PW / 2, cy = this.y + PH / 2;
    for (const b of this.blades) { b.t++; if (b.t > 16) { b.vy = Math.min(b.vy + .7, 15); b.y += b.vy; } if (Math.hypot(b.x - cx, b.y - cy) < 23) this.die('SLICED!', 'blade'); }
    this.blades = this.blades.filter(b => b.y < 1000);
    for (const p of this.spikes) { p.t++; if (p.t > 14 && p.t < 90 && Math.abs(p.x - cx) < 17 && Math.abs(p.y - 10 - cy) < 20) this.die('SPIKED!', 'spike'); }
    if (this.y > this.L.kill * T) this.die('GONE!', 'pit');
    const [dx, dy] = this.L.door; if (this.ground && Math.abs(cx - dx * T) < 15 && Math.abs(this.y + PH - dy * T) < 6) { this.won = 1; this.events.push({ type: 'win' }); }
  }
  trap(s) {
    s.used = true; this.events.push({ type: 'trap', act: s.act });
    const way = this.tall && s.y < 13 * T ? -1 : 1;
    if (s.act === 'drop') s.shake = 1;
    if (s.act === 'blade') this.blades.push({ x: this.x + PW / 2 + way * 52, y: s.y - 6.2 * T, vy: 0, t: 0 });
    if (s.act === 'spike') this.spikes.push({ x: s.x + s.w * (way > 0 ? .74 : .26), y: s.y, t: 0 });
  }
  hit(s) { return this.x < s.x + s.w && this.x + PW > s.x && this.y < s.y + s.h && this.y + PH > s.y; }
}
