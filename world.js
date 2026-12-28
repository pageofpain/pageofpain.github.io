// The 3D world. A title you can play on, then eight rooms in a row joined by doors, then Bro.
// Paper cut-outs use the stacked-card trick from the first 3D site by YogendraWork.
import { T as TILE, PW, PH } from './level.js';
const T = THREE, TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t, damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const small = Math.min(innerWidth, innerHeight) < 600;
const CREAM = 0xffecce, NIGHT = 0x1c0412, GOLD = 0xf9c735;
export const HU = 2.5, LEN = 19, DOOR = { w: 2.5, h: 5 }, WALL0 = -3.4;   // hero scale, room length, door size, where the title's wall stands

export const ROOMS = [
  { n: 2, name: 'Office of Pain', text: 'Paper cuts. Staples. Pop quizzes. Bro is your manager now.', lie: "It's an office. What could possibly hurt you?", floor: '#5e3611', line: '#8a5520', dark: '#1c0f04' },
  { n: 3, name: 'Ink Swamp', text: "Everything drips here. Bro says it's washable.", lie: 'Relax. The ink is washable.', floor: '#0c2f60', line: '#1d4d8c', dark: '#040e22' },
  { n: 6, name: 'Upside Down', text: 'Up is down. Down is up. Bro is still Bro.', lie: 'Gravity works normally here. Trust me bro.', floor: '#1a4f73', line: '#33789f', dark: '#061b29' },
  { n: 7, name: 'Shadow Town', text: 'Nobody walks here at night. Somebody walks behind you.', lie: "That's just your shadow. It's supposed to do that.", floor: '#2a1760', line: '#4a2f94', dark: '#0d0524' },
  { n: 9, name: 'Blade Jungle', text: 'Gerald the saw went on holiday here. He liked it. He stayed.', lie: 'No wild animals here. Only wild furniture.', floor: '#17541f', line: '#2a7a33', dark: '#051c08' },
  { n: 11, name: 'Monster Cave', text: "The doodles are alive. They're hungry, too.", lie: 'Those little guys? Friendly. Go say hi.', floor: '#3a1560', line: '#5f2b92', dark: '#130523' },
  { n: 18, name: 'Space Dump', text: 'All the trash from every planet. Plus one bro.', lie: 'In space nobody can hear you scream. I checked. Twice.', floor: '#1d3c68', line: '#35608f', dark: '#050d1b' },
  { n: 20, name: "Bro's Castle", text: 'The last ten levels. Then Bro himself.', lie: 'Real talk: turn back. Please.', floor: '#4d0b1c', line: '#7d1b30', dark: '#190309' }];
const ART = ['player0', 'player1', 'player2', 'player3', 'foe_b0', 'foe_b1', 'foe_h0', 'foe_h1', 'foe_j0', 'foe_w0', 'foe_w1', 'foe_f0', 'foe_f1', 'foe_c0', 'foe_d0', 'saw', 'bosssaw', 'bosssawface', 'stapler', 'pen', 'spike', 'ball', 'drop', 'hungry', 'ghost', 'gadget_r', 'gadget_v', 'bomb', 'eraser', ...Array.from({ length: 24 }, (_, i) => 'ch' + i)];

let R, scene, cam, key, hemi, font, view = { w: 1, h: 1, tall: false }, time = 0, shake = 0, XS = 1, dpr = 1, slow = 0, on = {};
const tex = {}, walls = {}, cache = {}, poke = [], groups = [], mouse = { x: 0, y: 0, sx: 0, sy: 0 }, H = {};
const col = h => new T.Color(h), lam = o => new T.MeshLambertMaterial(o);

/* ---- paper cut-outs with real thickness ---- */
function shell(w, h, n, gap, mid) {
  const p = [], uv = [], nn = [], ix = [], y0 = mid ? -h / 2 : 0;
  for (let i = 0; i < n; i++) { const z = -i * gap, b = i * 4; p.push(-w / 2, y0, z, w / 2, y0, z, w / 2, y0 + h, z, -w / 2, y0 + h, z); uv.push(0, 0, 1, 0, 1, 1, 0, 1); for (let j = 0; j < 4; j++) nn.push(0, 0, 1); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}
function mats(name, tint) {
  const id = name + (tint ?? ''); if (cache[id]) return cache[id];
  const o = { map: tex[name], alphaTest: .5, alphaToCoverage: true }, face = lam({ ...o, color: tint ?? 0xffffff }), card = lam({ ...o, color: tint ?? 0xcdb795, side: T.DoubleSide });
  card.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.a *= texture2D( map, vMapUv ).a;'); };
  return cache[id] = { face, card };
}
/** A cut-out that folds up from the floor, and wobbles when poked. */
class Card {
  constructor(g, name, h, x, y, z, o = {}) {
    const i = tex[name].image, w = h * i.width / i.height, m = mats(name, o.tint), n = o.thick ?? 9;
    Object.assign(this, { name, h, w, x, y, z, ry: 0, rz: 0, hop: 0, size: 1, up: 1, p: o.up === 0 ? 0 : 1, v: 0, wob: 0, wv: 0, sq: 1, sv: 0, delay: 0, flat: false }, o);
    this.root = new T.Group(); this.hinge = new T.Group(); this.root.add(this.hinge);
    this.card = new T.Mesh(shell(w, h, n, .028, o.mid), m.card); this.face = new T.Mesh(shell(w, h, 1, 0, o.mid), m.face); this.face.position.z = .012; this.card.castShadow = !o.noShadow;
    this.hinge.add(this.card, this.face); this.card.userData.it = this; poke.push(this.card); g.add(this.root); (g.userData.it ??= []).push(this);
  }
  skin(name) { const m = mats(name); this.card.material = m.card; this.face.material = m.face; }
  bump(f = 1) { this.wv += (Math.random() < .5 ? -8 : 8) * f; this.sv -= 5 * f; }
  tick(dt, show) {
    const to = show ? this.up : 0; this.wait = to ? (this.wait || 0) + dt : 0; const goal = this.wait > this.delay ? to : to ? this.p * 0 : 0;
    for (let i = 0, h = Math.min(dt, .04) / 3; i < 3; i++) { this.v += ((goal - this.p) * 190 - this.v * 14) * h; this.p += this.v * h; this.wv += (-this.wob * 150 - this.wv * 7) * h; this.wob += this.wv * h; this.sv += ((1 - this.sq) * 260 - this.sv * 11) * h; this.sq += this.sv * h; }
    const p = this.p, r = this.root; r.visible = p > .03; if (!r.visible) return;
    if (this.mid) this.hinge.scale.setScalar(Math.max(.001, p)); else { this.hinge.rotation.x = -(1 - p) * Math.PI / 2; this.hinge.scale.set(2 - this.sq, this.sq, 1); }
    r.scale.set(this.flip ? -this.size : this.size, this.size, this.size); r.position.set(this.x * (this.fix ? 1 : XS), this.y + this.hop, this.z); r.rotation.set(this.rx || 0, this.ry, this.rz + this.wob * .35);
  }
}
const add = (g, name, h, x, y, z, o) => new Card(g, name, h, x, y, z, o);
function box(g, w, h, d, x, y, z, color, o = {}) { const m = new T.Mesh(new T.BoxGeometry(w, h, d), o.mat || lam({ color })); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; }
function edged(g, w, h, d, x, y, z, color = 0x2a0614) {   // the game's ground: dark, with a cream lip
  const m = box(g, w, h, d, x, y, z, color); box(g, w + .14, .2, d + .14, x, y + h - .23, z, CREAM); return m;
}
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };

/* ---- walls and doors ---- */
function wall(g, map, z, o) {   // a huge comic backdrop, with a hole where the door is
  const s = new T.Shape([[-95, -70], [95, -70], [95, 75], [-95, 75]].map(p => new T.Vector2(...p)));
  if (o.hole) s.holes.push(new T.Path([[-DOOR.w / 2, 0], [-DOOR.w / 2, DOOR.h], [DOOR.w / 2, DOOR.h], [DOOR.w / 2, 0]].map(p => new T.Vector2(...p))));
  const geo = new T.ShapeGeometry(s), p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - o.cx) / o.w + .5, (p.getY(i) - o.cy) / (o.w * 9 / 16) + .5);
  const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map, color: new T.Color(1.18, 1.18, 1.18) })); m.position.z = z; g.add(m); return m;
}
function door(g, z) {
  const d = new T.Group(), f = lam({ color: CREAM }), dk = lam({ color: NIGHT }), { w, h } = DOOR; d.position.z = z; g.add(d);
  const bar = (bw, bh, bd, x, y, m) => { const q = new T.Mesh(new T.BoxGeometry(bw, bh, bd), m); q.position.set(x, y, .1); q.castShadow = true; d.add(q); };
  for (const s of [-1, 1]) { bar(.3, h + .3, .7, s * (w / 2 + .15), h / 2 + .15, f); bar(.26, h + .56, .5, s * (w / 2 + .43), h / 2 + .28, dk); } bar(w + .3, .3, .7, 0, h + .15, f); bar(w + 1.1, .26, .5, 0, h + .43, dk);
  const hinge = new T.Group(); hinge.position.set(-w / 2, 0, .2); d.add(hinge);
  const pic = H.leaf ??= canvas(256, 512, (c, W, Q) => { c.fillStyle = '#fbd984'; c.fillRect(0, 0, W, Q); c.strokeStyle = '#172153'; c.lineWidth = 22; c.strokeRect(11, 11, W - 22, Q - 22); c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(48, 52); c.lineTo(W - 48, 52); c.stroke(); });
  const lm = lam({ map: pic }), side = lam({ color: 0xc99f4a }), leaf = new T.Mesh(new T.BoxGeometry(w, h, .22), [side, side, side, side, lm, lm]); leaf.position.set(w / 2, h / 2, 0); leaf.castShadow = true; hinge.add(leaf);
  for (const s of [-1, 1]) { const k = new T.Mesh(new T.SphereGeometry(.15, 16, 12), lam({ color: 0x172153 })); k.position.set(w - .42, h * .47, s * .22); hinge.add(k); }
  return { open(v) { hinge.rotation.y = -v * 2; } };
}
function ground(g, r, z, len) {
  const t = canvas(512, 512, (c, w, h) => { c.fillStyle = r.floor; c.fillRect(0, 0, w, h); c.fillStyle = r.line; c.globalAlpha = .55; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.beginPath(); c.arc(x * 64 + (y % 2 ? 48 : 16), y * 64 + 32, 7, 0, TAU); c.fill(); } });
  t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(16, len / 6); const m = new T.Mesh(new T.PlaneGeometry(96, len), lam({ map: t })); m.rotation.x = -Math.PI / 2; m.position.set(0, 0, z - len / 2); m.receiveShadow = true; g.add(m); return m;
}
function windows(seed) { return canvas(128, 256, (c, w, h) => { c.fillStyle = '#1b0d45'; c.fillRect(0, 0, w, h); let s = seed * 77 + 3; for (let y = 0; y < 7; y++) for (let x = 0; x < 3; x++) { s = s * 16807 % 2147483647; c.fillStyle = s % 5 < 2 ? '#f9c735' : '#2c1a66'; c.fillRect(16 + x * 36, 18 + y * 34, 22, 20); } }); }

/* ---- the eight rooms. z runs from 0 (the door you came in by) to -LEN (the next door) ---- */
const MAKE = [
  g => {   // office
    H.st = add(g, 'stapler', 2.1, -5.4, 0, -13, { thick: 24, ry: .2 }); H.st2 = add(g, 'stapler', 1.4, 7, 0, -14, { thick: 18, ry: -.4, delay: .2 });
    H.pen = add(g, 'pen', 2.9, 3.6, 0, -13.5, { rz: .1, delay: .1, thick: 14 }); H.wk = add(g, 'foe_w0', 1.8, 0, 0, -15.5, { delay: .3 }); H.er = add(g, 'eraser', 2.2, -9.4, 0, -14, { rz: -.12, delay: .25, thick: 16 });
    for (let i = 0; i < 9; i++) { const s = [-1, 1][i % 2]; box(g, 2.6, .14, 1.9, s * (6.8 + i % 3 * 1.3), Math.floor(i / 2) * .15 + .0, -5 - i % 2 * 6, i % 3 ? 0xffecce : 0xd9c49a).rotation.y = i * .37; } },
  g => {   // ink
    H.dr = []; for (let i = 0; i < 13; i++) { const d = add(g, 'drop', 1 + i % 3 * .45, -8 + i * 1.33, 9, -8.5 - (i * 5 % 9), { mid: true, thick: 7 }); d.off = i * .37 % 1; H.dr.push(d); if (Math.abs(d.x) < 1.6) d.x += 2.6; }
    const ink = lam({ color: 0x050a1c }); H.pud = H.dr.map(d => { const m = new T.Mesh(new T.CircleGeometry(1.1, 28), ink); m.rotation.x = -Math.PI / 2; m.position.set(d.x, .02, d.z); g.add(m); m.userData.x = d.x; return m; });
    H.sp = [add(g, 'foe_h0', 2, -5, 0, -13, { delay: .1 }), add(g, 'foe_h0', 1.7, 4.6, 0, -12, { delay: .25 })]; },
  g => {   // upside down: everybody stands on the ceiling
    const c = ground(g, { floor: '#21648d', line: '#4b93bb' }, 0, LEN); c.rotation.x = Math.PI / 2; c.position.y = 9.2;
    H.ups = [['ch0', 2, -4.6, -9], ['foe_c0', 1.8, 2.6, -15.5], ['foe_w1', 1.8, 6.8, -13], ['foe_j0', 2.6, -7.4, -13], ['spike', 1.3, 2, -13], ['spike', 1.3, 3.2, -13], ['spike', 1.3, -2, -13], ['spike', 1.3, -3.2, -13]].map(([n, h, x, z], i) => add(g, n, h, x, 9.15, z, { rz: Math.PI, delay: i * .04 }));
    H.fall = add(g, 'player2', 1.8, 5, 4, -11, { mid: true }); },
  g => {   // shadow town
    for (const [x, z, h, w] of [[-9, -5, 7, 3.4], [-6.4, -12, 9.5, 3], [-10, -16, 12, 4], [11, -6, 8, 3.2], [9.6, -13.5, 5, 2.8], [11, -17, 9, 4]]) { const m = lam({ map: windows(h * 3 + x) }), t = lam({ color: 0x12082f }); box(g, w, h, 3, x, 0, z, 0, { mat: [m, m, t, t, m, m] }).userData.x = x; }
    H.bat = [0, 1, 2, 3].map(i => add(g, 'foe_f0', 1.1 + i % 2 * .4, 0, 5, -9 - i * 1.7, { mid: true, thick: 6 })); H.me = add(g, 'player0', 1.8, 0, 0, -12.5, { delay: .1 }); H.sh = add(g, 'player0', 2.4, 0, 0, -14, { tint: 0x0a0420, delay: .3 }); },
  g => {   // blade jungle
    H.roll = [[2.6, -9, .4, 1.1], [3.6, -12.5, 2.4, .8], [2, -6.5, 4, 1.5]].map(([h, z, off, sp]) => add(g, 'saw', h, 0, h * .42, z, { mid: true, thick: 11, off, sp }));
    for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, m = new T.Mesh(new T.ConeGeometry(.5 + i % 3 * .25, 3 + i % 4 * 1.3, 5), lam({ color: [0x0f3f18, 0x1c6a28, 0x0b2f12][i % 3] })); m.position.set(s * (6.4 + i % 3 * 1.8), 1.4, -3 - i * 1.25); m.rotation.z = -s * .22; m.castShadow = true; g.add(m); }
    H.hide = add(g, 'player2', 1.7, 3.4, 0, -14.5, { delay: .2 }); H.crab = add(g, 'foe_c0', 2, -5, 0, -13, { delay: .1 }); },
  g => {   // cave
    const m = [0x2a0f48, 0x3d1a66, 0x220b3c].map(c => lam({ color: c })); for (let i = 0; i < 22; i++) { const s = i % 2 ? 1 : -1, top = i % 3 === 0; if (s < 0 && !top && i < 18) continue; const h = 2.4 + i * 7 % 5 * .8, c = new T.Mesh(new T.ConeGeometry(.7 + i % 3 * .3, h, 6), m[i % 3]); c.position.set(s * (3.6 + i * 5 % 7), top ? 10 - h / 2 : h / 2, -2 - i * .76); if (top) c.rotation.x = Math.PI; c.castShadow = true; g.add(c); }
    H.mon = add(g, 'foe_b0', 4, -5, 0, -14, { thick: 16 }); H.spi = add(g, 'foe_j0', 1.7, view.tall ? 5 : 2.1, 5, -15, { mid: true }); H.web = box(g, .05, 9, .05, 2.1, 5, -15.1, CREAM); H.lil = [add(g, 'foe_c0', 1.5, 3, 0, -13.5, { delay: .2 }), add(g, 'foe_h0', 1.5, 6.4, 0, -14, { delay: .3 })]; },
  g => {   // space: no floor
    H.rock = []; for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 5.5 + i % 4 * 1.8, m = new T.Mesh(new T.IcosahedronGeometry(.5 + i % 3 * .4), lam({ color: [0x4d6d94, 0x37547a, 0x6b7f9e][i % 3], flatShading: true })); m.position.set(Math.cos(a) * r + (Math.cos(a) > 0 && Math.sin(a) > -.3 ? 5 : 0), 2.6 + Math.sin(a) * r * .75, -3 - i * .95); m.castShadow = true; g.add(m); H.rock.push(m); }
    edged(g, 5.4, .7, 2.6, 0, -.7, -LEN + 1.2, 0x142a4c); H.rk = [0, 1, 2].map(i => add(g, 'gadget_r', 1.5 + i * .3, 0, 2, -8 - i * 2.5, { mid: true, off: i * 1.3 })); H.hole = add(g, 'gadget_v', 3.4, -7.6, 8.4, -16, { mid: true, thick: 5 }); H.gst = add(g, 'ch16', 1.9, -5, 1.2, -13, { mid: true }); },
  g => {   // castle
    for (const [x, z, h] of [[-9.6, -6, 6], [14, -7, 7], [-6.6, -14, 9], [9.6, -16.5, 8]]) { const c = 0x3a0817, w = 3; box(g, w, h, w, x, 0, z, c); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j += 2) box(g, .7, .8, .7, x - 1.15 + i * 1.15, h, z - 1.15 + j * 1.15, c); box(g, .7, 1.2, .1, x, h * .6, z + w / 2, 0, { mat: new T.MeshBasicMaterial({ color: 0xf9a035 }) }); }
    H.boss = [-1, 1].map(s => { const b = add(g, 'bosssaw', 3.7, s * 5, 2, -13.5 - s, { mid: true, thick: 14, delay: .1 }); const f = new T.Mesh(shell(1.68, 1.76, 1, 0, true), mats('bosssawface').face); f.position.z = .06; b.eyes = f; b.side = s; b.root.add(f); return b; });
    H.cs = [-2.4, 2.4].map((x, i) => add(g, 'spike', 1.5, x, 0, -15.5, { delay: .3 + i * .1 })); }];

const ACT = [
  dt => { const c = time % 2.6, s = H.st; let y = 1.5; if (c < 1.2) s.rz = 0; else if (c < 1.6) s.rz = Math.sin(time * 70) * .03; else if (c < 1.74) y = 1.5 * (1 - (c - 1.6) / .14); else if (c < 2.1) { y = 0; if (!s.hit) { s.hit = 1; s.sv -= 5; shake = Math.max(shake, .3); } } else { y = 1.5 * smooth(2.1, 2.6, c); s.hit = 0; } s.hop = y; H.wk.x = Math.sin(time * .7) * 1.6 - 3.4; H.wk.skin(time * 6 % 2 < 1 ? 'foe_w0' : 'foe_w1'); H.wk.hop = Math.abs(Math.sin(time * 6)) * .2; H.pen.rz = .1 + Math.sin(time * 1.7) * .07; H.st2.hop = Math.abs(Math.sin(time * 3)) * .4; },
  dt => { H.dr.forEach((d, i) => { const t = (time * .55 + d.off) % 1, q = H.pud[i]; d.y = 11 - t * t * 11.5; q.position.x = d.x * XS; const s = t < .2 ? 1.25 - t : 1 - .3 * (t - .2); q.scale.set(s, s * .75, 1); }); H.sp.forEach((s, i) => { const t = (time * 1.1 + i * .5) % 1; s.hop = Math.sin(t * Math.PI) * (i ? 2.4 : 1.1); s.skin(t < .12 || t > .9 ? 'foe_h1' : 'foe_h0'); }); },
  dt => { H.ups.forEach((u, i) => { if (u.name === 'spike') return; u.hop = -Math.abs(Math.sin(time * 3 + i)) * .35; }); H.fall.y = 4 + Math.sin(time) * 1.2; H.fall.rz = time * 1.4; },
  dt => { H.bat.forEach((b, i) => { const a = time * (.8 + i * .13) + i * 1.7; b.x = 5 + Math.sin(a) * 3; b.y = 2.6 + Math.cos(a * 1.7) * .9; b.rz = Math.cos(a) * -.25; b.skin((time * 7 + i) % 2 < 1 ? 'foe_f0' : 'foe_f1'); }); const x = -8.4 + Math.abs((time * .12 % 1) * 2 - 1) * 4.4; H.me.x = x; H.me.hop = Math.abs(Math.sin(time * 7)) * .18; H.sh.x = x - 1.5; H.sh.hop = Math.abs(Math.sin(time * 7 - .8)) * .18; H.sh.size = 1 + Math.sin(time * .5) * .2; },
  dt => { H.roll.forEach(s => { const w = 24, d = (time * 3.4 * s.sp + s.off * 6) % w; s.x = (d - w / 2) * (s.sp > 1 ? -1 : 1); s.rz = -s.x / (s.h * .45); }); H.hide.x = 3.4 + Math.sin(time * 30) * .04; H.crab.hop = Math.abs(Math.sin(time * 4)) * .3; },
  (dt, u) => { const m = H.mon, l = smooth(.42, .72, u); m.skin(time * 5 % 2 < 1 ? 'foe_b0' : 'foe_b1'); m.z = lerp(-14, -9, l); m.hop = Math.abs(Math.sin(time * 4)) * .4; m.rz = Math.sin(time * 9) * .04; const y = 7.6 + Math.sin(time * 1.2) * .8; H.spi.y = y; H.web.position.x = 2.1 * XS; H.web.position.y = y + 5.4; H.lil.forEach((c, i) => c.hop = Math.abs(Math.sin(time * 5 + i)) * .7); },
  dt => { H.rock.forEach((r, i) => { r.rotation.x += dt * .3; r.rotation.y += dt * (.2 + i % 3 * .15); }); H.rk.forEach((r, i) => { const d = (time * 5.5 + r.off * 7) % 26, s = i % 2 ? -1 : 1; r.x = (d - 13) * s; r.y = [1, 2.2, 10][i] + Math.sin(time * 2 + i) * .8; r.flip = s < 0; r.rz = Math.cos(time * 2 + i) * .18 * s; }); H.hole.rz = time * 1.2; H.gst.rz = time * .5; H.gst.y = 1.2 + Math.sin(time * .8) * .6; },
  dt => { H.boss.forEach((b, i) => { const c = Math.sin(time * 1.1 + i * 2.4); b.y = 2 + Math.max(0, c) * (b.side > 0 ? .5 : .9); b.rz = time * 3 * b.side; b.eyes.rotation.z = -b.rz; }); }];

/* ---- real gameplay, on a board that swings from the ceiling ---- */
const SCREEN = { 7: [4.9, 5.2, -14.6, 5], 18: [5, 5.4, -13.6, 5] };
function screen(g, n) {
  const [x, y, z, w] = SCREEN[n] || [5, 5.2, -14.4, 5.2], h = w * 9 / 16, s = { n, x, y, z, t: 0, on: false, root: new T.Group(), swing: new T.Group() }, dark = lam({ color: 0x172153 }), cream = lam({ color: CREAM });
  const b = (bw, bh, bd, bx, by, bz, m) => { const q = new T.Mesh(new T.BoxGeometry(bw, bh, bd), m); q.position.set(bx, by, bz); q.castShadow = true; s.swing.add(q); return q; };
  b(w + .62, h + .62, .3, 0, 0, -.2, dark); b(w + .32, h + .32, .34, 0, 0, -.16, cream); for (const k of [-1, 1]) b(.09, 14, .09, k * w * .4, h / 2 + 7, -.2, cream);
  s.vid = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'none' }); s.vid.setAttribute('muted', ''); s.vid.setAttribute('playsinline', '');
  s.pic = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex['play' + n] })); s.pic.position.z = .03; s.swing.add(s.pic); s.swing.position.y = -9; s.root.add(s.swing); g.add(s.root); return s;
}
function tickScreen(s, dt, here, near) {
  if (near && !s.vid.src) { s.vid.src = `play/${s.n}.mp4`; s.vid.addEventListener('playing', () => { const q = new T.VideoTexture(s.vid); q.colorSpace = T.SRGBColorSpace; s.pic.material.map = q; }, { once: true }); }
  if (near !== s.on) { s.on = near; if (near) s.vid.play().catch(() => {}); else s.vid.pause(); }
  s.t = near ? s.t + dt : 0; const drop = 1 - Math.exp(-s.t * 3.4) * Math.cos(s.t * 7), t = view.tall;   // drops in on its ropes and settles
  s.root.position.set(t ? 0 : s.x * XS, (t ? 4.6 : s.y) + 9 + (1 - drop) * 9, t ? -14 : s.z); s.root.scale.setScalar(t ? .8 : lerp(.8, 1, (XS - .7) / .3)); s.root.rotation.set(0, t ? 0 : -.26, Math.sin(time * 1.1 + s.n) * .012 + Math.exp(-s.t * 1.6) * Math.sin(s.t * 6) * .05);
}

/* ---- light that pours in when a door opens ---- */
const glowTex = () => canvas(256, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
const footTex = () => canvas(8, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.62)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
const BEAM = ['#ffdca0', '#8fc4ff', '#9fe3ff', '#c4a4ff', '#a8f0a0', '#d9a0ff', '#a9d4ff', '#ff9d8a', '#ffb08a'];
function beam(g, z, color) {   // a fan of light on the floor, and a soft glow in the doorway
  H.glow ??= glowTex(); const m = new T.MeshBasicMaterial({ map: H.glow, color, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }), w = DOOR.w / 2, f = 4.4, l = 11, geo = new T.BufferGeometry(), p = [], uv = [], ix = [], n = 14;
  for (let j = 0; j <= n; j++) { const k = j / n, x = lerp(w, f, k); p.push(-x, .03, z + .4 + l * k, x, .03, z + .4 + l * k); uv.push(0, 1 - k, 1, 1 - k); if (j) ix.push(j * 2 - 2, j * 2, j * 2 - 1, j * 2 - 1, j * 2, j * 2 + 1); }
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); const q = new T.Mesh(geo, m); q.renderOrder = 2; g.add(q);
  const lamp = new T.PointLight(color, 0, 17, 1.2); lamp.position.set(0, 3, z + 2.2); g.add(lamp); return v => { m.opacity = v * .8; q.visible = v > .01; lamp.intensity = v * 11; };
}
function foot(g, z) { H.foot ??= footTex(); const m = new T.MeshBasicMaterial({ map: H.foot, transparent: true, depthWrite: false }); for (const s of [-1, 1]) { const q = new T.Mesh(new T.PlaneGeometry(60, 5.5), m); q.position.set(s * (30 + DOOR.w / 2 + .56), 2.75, z + .06); g.add(q); } }   // walls sink into shadow at the floor

/* ---- your player, running ahead of the camera ---- */
const TRAP = ['spike', 'foe_h0', 'spike', 'ghost', 'spike', 'foe_c0', null, 'spike']; let run, traps = [], runV = 0, runZ = 0, runT = 0;
function buildRunner() {
  run = add(new T.Group(), 'player0', 1.55, 0, 0, 0, { thick: 14, fix: true }); scene.add(run.root.parent); run.root.parent.userData.it = [];
  ROOMS.forEach((o, i) => { if (!TRAP[i]) return; const c = add(groups[i], TRAP[i], 1.35, 0, 0, -14.9, { up: 0, thick: 8 }); c.trap = true; traps[i] = c; });
}
const lane = (i, k) => (i === 1 || i === 3 || i === 4 ? -1 : 1) * (view.tall ? .8 : 1.15) * Math.sin(clamp(k) * Math.PI);
function tickRunner(s, dt, inHero) {
  const g = run.root.parent, show = inHero ? s.h > .5 : true; g.visible = show; if (!show) { runZ = 0; return; }
  const e = s.e, goal = Math.max(inHero ? WALL0 - 9.4 : cam.position.z - 10, FZ - 12.4), was = runZ || goal; runZ = was + (goal - was) * (1 - Math.exp(-14 * dt)); if (Math.abs(runZ - goal) > 14) runZ = goal;
  const v = Math.abs(runZ - was) / Math.max(dt, .001); runV = damp(runV, Math.min(v, 16), 8, dt); runT += dt * (2 + runV * 1.6);
  const d = WALL0 - runZ, i = Math.max(0, Math.floor(d / LEN)), l = d - i * LEN, end = i >= ROOMS.length, k = l / LEN, x = end ? lerp(0, view.tall ? .2 : 1.2, clamp(l / 9)) : lane(i, k);
  const j = end ? 0 : clamp((l - 12.7) / 4.4), hop = 4 * j * (1 - j) * (ROOMS[i]?.n === 18 ? 0 : 2.3), step = Math.abs(Math.sin(runT * 2.6)) * Math.min(.42, .06 + runV * .06), air = ROOMS[i]?.n === 18 ? Math.sin(clamp(k) * Math.PI) * (1.6 + Math.sin(time * 1.4) * .3) : 0;
  run.x = x; run.z = runZ; run.hop = Math.max(hop, j > 0 && j < 1 ? 0 : step) + air; run.ry = (runZ < was ? -.42 : .3) * Math.min(1, runV / 3); run.rz = -Math.min(.24, runV * .03) + (air ? time * .9 % TAU : 0) * (air > .4 ? 1 : 0); run.skin(j > .1 && j < .95 ? 'player2' : end && e > .4 ? 'player3' : time % 3.2 < .13 ? 'player1' : 'player0'); run.p = 1; run.tick(dt, true);
  traps.forEach((c, n) => { if (!c) return; c.fix = true; c.x = lane(n, 14.9 / LEN); c.up = i === n && l > 14.6 || i > n ? 1 : 0; });   // it snaps up a moment too late
}

/* ---- the title ---- */
let sim = null, hero, heroParts, C = {}, heroDoor, heroBeam, intro = 0;
const wx = x => (x / TILE - sim.L.door[0]) * HU, wy = y => (sim.L.door[1] - y / TILE) * HU;
function buildHero() {
  if (heroParts) hero.remove(heroParts); heroParts = new T.Group(); hero.add(heroParts); const L = sim.L; C.solids = []; C.blades = []; C.spikes = []; C.level = L;
  if (C.wall) hero.remove(C.wall); C.wall = wall(hero, walls[1], WALL0, { hole: true, cx: wx(L.W * TILE / 2), cy: 1, w: L.tall ? 78 : 104 });
  C.mon = L.tall ? null : add(heroParts, 'foe_b0', 14, wx(9.8 * TILE), wy(12.2 * TILE), -2.1, { fix: true, thick: 12, rz: .06 }); C.bro = add(heroParts, 'bro', L.tall ? 8 : 12.6, wx((L.tall ? 11 : 23.6) * TILE), wy((L.tall ? 13.6 : 12) * TILE), -2.1, { fix: true, thick: 12, rz: -.08 });
  for (const s of L.solids) {
    const w = s.w / TILE * HU, h = s.h / TILE * HU, g = new T.Group(); C.solids.push(g); heroParts.add(g);
    if (!s.ch) { edged(g, w, h, 5.4, 0, -h / 2, -.6); continue; }
    const geo = new T.ExtrudeGeometry(font.generateShapes(s.ch, 5), { depth: 1.7, bevelEnabled: true, bevelThickness: .14, bevelSize: .1, bevelSegments: 2, curveSegments: 8 }); geo.computeBoundingBox(); const b = geo.boundingBox; geo.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -1); geo.scale((w * 1.02) / (b.max.x - b.min.x), h / (b.max.y - b.min.y), 1);
    const m = new T.Mesh(geo, [lam({ color: s.gold ? 0xffd040 : 0xfff0d6 }), lam({ color: s.gold ? 0xa85a12 : 0x9c1c22 })]); m.castShadow = m.receiveShadow = true; g.add(m);
  }
}
const T0 = .45, GAP = .15, FALL = .26; let landed = 0; const letters = () => sim.L.solids.filter(q => q.ch).length, introEnd = () => T0 + letters() * GAP + FALL + .35;
export const introOn = () => intro < introEnd(); export const setIntro = v => { intro = v; };
export function skipIntro() { intro = 99; landed = 99; }
function slam(i) { const n = sim.L.solids.slice(0, i).filter(q => q.ch).length, k = (intro - T0 - n * GAP) / FALL; if (k >= 1 && landed === n) { landed++; const q = sim.L.solids[i]; shake = Math.max(shake, .42); dust(wx(q.x + q.w / 2), wy(q.y + q.h), n); } const j = clamp(k); return { y: (1 - j * j) * 46, sq: k < 1 ? 1.18 : 1 - .3 * Math.exp(-(k - 1) * 3) * Math.cos((k - 1) * 5), tip: (1 - j) * (n % 2 ? .5 : -.5) }; }
function dust(x, y, n) { for (let i = 0; i < 4; i++) { const p = C.puffs[(n * 4 + i) % C.puffs.length]; p.life = .6; p.m.position.set(x + (i - 1.5) * .8, y + .3, 1.6); p.v.set((i - 1.5) * 7, 3 + i % 2 * 2, 5); } }
export function heroSim(s) { sim = s; if (hero) buildHero(); }
const FACES = ['player0', 'player1', 'player2', 'player3'];
function tickHero(px, py, dt) {
  if (C.level !== sim.L) buildHero(); const L = sim.L;
  L.solids.forEach((s, i) => { const g = C.solids[i]; g.position.set(wx(s.x + s.w / 2) + (s.shake ? Math.sin(s.shake * 2.4) * .18 : 0), wy(s.y + s.h / 2), 0); g.rotation.set((s.spin || 0) * 1.4, 0, -(s.spin || 0)); g.visible = s.y < 60 * TILE; if (s.ch && intro < 9) { const q = slam(i); g.position.y += q.y - (1 - q.sq) * s.h / TILE * HU * .5; g.scale.set(1 + (1 - q.sq) * .5, q.sq, 1); g.rotation.z += q.tip; } else g.scale.set(1, 1, 1); });
  const pop = smooth(0, .5, intro - introEnd() + .55); C.puffs.forEach(p => { p.m.visible = p.life > 0; if (p.life <= 0) return; p.life -= dt; p.v.multiplyScalar(1 - dt * 3); p.m.position.addScaledVector(p.v, dt); p.m.scale.setScalar(.4 + (1 - p.life / .6) * 1.1); p.m.material.opacity = p.life * 1.1; });
  if (C.mon) { C.mon.skin(time * 4 % 2 < 1 ? 'foe_b0' : 'foe_b1'); C.mon.hop = Math.abs(Math.sin(time * 2)) * .5 - (1 - pop) * 22; C.mon.tick(dt, true); } C.bro.skin(sim.won ? 'brohonest' : 'bro'); C.bro.hop = Math.sin(time * 1.3) * .3 - (1 - smooth(.25, .8, intro - introEnd() + .55)) * 24; C.bro.rz = -.08 + Math.sin(time * 1.1) * .05; C.bro.tick(dt, true);
  const m = C.me; m.x = wx(px + PW / 2); m.y = wy(py + PH) - .05; m.up = 1; m.p = 1; if (m.flip !== sim.face < 0) { m.flip = sim.face < 0; m.ry = 1.3; } m.ry = damp(m.ry, 0, 16, dt); m.root.visible = true; m.skin(FACES[sim.won ? 3 : sim.vy > 9 ? 2 : sim.t % 200 < 8 ? 1 : 0]);
  m.z = sim.won ? lerp(.4, WALL0 - 1, clamp(sim.won / 26)) : .4; m.tick(dt, true); if (sim.dead || sim.won > 26) m.root.visible = false;
  while (C.blades.length < sim.blades.length) { const b = add(heroParts, 'saw', 3.5, 0, 0, .4, { mid: true, fix: true }); C.blades.push(b); }
  C.blades.forEach((b, i) => { const q = sim.blades[i]; if (!q) { b.root.visible = false; return; } b.p = 1; b.x = wx(q.x); b.y = wy(q.y); b.rz = -q.t * .3; b.tick(dt, true); });
  while (C.spikes.length < sim.spikes.length) { const k = new T.Mesh(new T.ConeGeometry(1.25, 2.6, 4), lam({ color: 0xe03428, flatShading: true })); k.castShadow = true; heroParts.add(k); C.spikes.push(k); }
  C.spikes.forEach((k, i) => { const q = sim.spikes[i]; k.visible = !!q; if (q) k.position.set(wx(q.x), wy(q.y) - 1.35 + 2.6 * clamp((q.t - 11) / 4) * clamp((100 - q.t) / 8), .3); });
  C.parts.forEach(p => { if (p.life <= 0) { p.m.visible = false; return; } p.life -= dt; p.v.y -= 42 * dt; p.m.position.addScaledVector(p.v, dt); p.m.rotation.x += dt * 9; p.m.rotation.y += dt * 7; p.m.visible = true; });
}
export function burst(x, y) { C.parts.forEach((p, i) => { const a = i / C.parts.length * TAU; p.life = 1.1; p.m.position.set(wx(x), wy(y), .5); p.v.set(Math.cos(a) * (6 + i % 5 * 2), 9 + Math.sin(a) * 9 + i % 3 * 3, 3 + i % 4 * 3); }); shake = .7; }

/* ---- the last room: Bro, the crowd and a door that runs ---- */
let fin, FZ, shadesFly = 0;
function buildEnd() {
  FZ = WALL0 - LEN * ROOMS.length; fin = new T.Group(); fin.position.z = FZ; scene.add(fin); wall(fin, walls[1], -26, { cx: 3, cy: 8, w: 50 }); ground(fin, { floor: '#4a0f16', line: '#7c2424' }, 0, 27);
  H.bro = add(fin, 'bro', 8.4, 5.4, 0, -17, { thick: 18, delay: .05 }); H.shades = add(fin, 'shades', 1.65, 0, 0, -15, { mid: true, up: 0, fix: true });
  H.crowd = Array.from({ length: 24 }, (_, i) => { const row = i % 3, k = Math.floor(i / 3), c = add(fin, 'ch' + i, 1.9, 1.1 + k * 1.45 + row * .5, 0, -14.2 + row * 1.5, { up: 0, delay: i * .025, thick: 7 }); c.seed = i * 1.7; return c; });
  H.run = add(fin, 'doorcut', 3.4, 6.8, 0, -10, { up: 0, delay: .5, thick: 10 }); H.run.tx = 6.8;
}
export function shades(off) { H.bro.skin(off ? 'brohonest' : 'bro'); H.bro.bump(.6); if (off) { shadesFly = .001; H.shades.p = 1; } }
export function hop(n, eat) { const r = H.run; if (eat) { r.skin('hungry'); r.bump(1.5); shake = .5; return; } r.tx = [3.4, 7.4, 2.6, 6.6, 4, 5.4][n % 6]; r.jump = 0; }

/* ---- paper scraps drifting in the air ---- */
const N = small ? 70 : 150, bits = []; let scraps;
const M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S3 = new T.Vector3();
function tickScraps(dt, party) { const cz = cam.position.z, cy = cam.position.y, k = heroK > .5 ? 1 : 2.6;
  bits.forEach((b, i) => { const x = b.x * 12 * k, y = cy + (((b.y * 14 - time * b.s * (party ? 2.4 : .8)) % 14 + 14) % 14 - 7) * k, z = cz - 1.5 - (((b.z * 22 + cz * -1) % 22 + 22) % 22) * k; E.set(time * b.s + b.a, time * b.s * .8, b.a); M4.compose(P.set(x + (heroK > .5 ? 0 : cam.position.x), y, z), Q.setFromEuler(E), S3.setScalar((party ? 1.5 : .8) * k * (.5 + b.s * .5))); scraps.setMatrixAt(i, M4); }); scraps.instanceMatrix.needsUpdate = true; }

/* ---- start ---- */
const img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });
const tx = i => { const t = new T.Texture(i); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; };
async function drawn(src, w, h) { const i = await img(src), c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(i, 0, 0, w, h); return tx(c); }
export async function start(el, handlers) {
  on = handlers; R = new T.WebGLRenderer({ canvas: el, antialias: true, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.NoToneMapping;
  scene = new T.Scene(); scene.background = col('#1c0412'); cam = new T.PerspectiveCamera(40, 1, .1, 260); font = new T.Font(LETTERS);
  hemi = new T.HemisphereLight(0xffffff, 0x8a7a90, 1.9); scene.add(hemi); const front = new T.DirectionalLight(0xffffff, .9); front.position.set(1, 2, 14); scene.add(front);
  key = new T.DirectionalLight(0xfff0dc, 1.9); key.castShadow = true; key.shadow.mapSize.setScalar(small ? 1024 : 2048); key.shadow.bias = -.0008; key.shadow.normalBias = .04; scene.add(key, key.target);
  await Promise.all([...ART.map(async n => { tex[n] = tx(await img(`art/${n}.png`)); }), ...ROOMS.map(async r => { tex['play' + r.n] = tx(await img(`play/${r.n}.jpg`)); }), ...[1, ...ROOMS.map(r => r.n)].map(async n => { walls[n] = tx(await img(`img/world-${n}.jpg`)); }), drawn('img/bro_lie.svg', 972, 1024).then(t => tex.bro = t), drawn('img/bro_real.svg', 972, 1024).then(t => tex.brohonest = t), drawn('img/shades.svg', 800, 240).then(t => tex.shades = t)]);
  tex.doorcut = canvas(256, 520, (c, w, h) => { c.fillStyle = '#ffecce'; c.fillRect(0, 0, w, h); c.fillStyle = '#172153'; c.fillRect(10, 10, w - 20, h - 20); c.fillStyle = '#fbd984'; c.fillRect(26, 26, w - 52, h - 52); c.fillStyle = '#172153'; c.fillRect(56, 60, w - 112, 12); c.beginPath(); c.arc(w - 60, h * .53, 15, 0, TAU); c.fill(); });
  hero = new T.Group(); scene.add(hero); heroDoor = door(hero, WALL0); C.me = add(hero, 'player0', PH / TILE * HU * 1.3, 0, 0, .4, { thick: 20, fix: true }); hero.userData.it = [];
  C.parts = Array.from({ length: 22 }, (_, i) => { const m = new T.Mesh(new T.BoxGeometry(.55, .55, .55), lam({ color: i % 3 ? GOLD : 0x172153 })); m.visible = false; hero.add(m); return { m, v: new T.Vector3(), life: 0 }; });
  C.puffs = Array.from({ length: 40 }, () => { const m = new T.Mesh(new T.SphereGeometry(.7, 10, 8), new T.MeshBasicMaterial({ color: 0xffdfb8, transparent: true, depthWrite: false })); m.visible = false; hero.add(m); return { m, v: new T.Vector3(), life: 0 }; });
  ROOMS.forEach((r, i) => { const g = new T.Group(); g.position.z = WALL0 - i * LEN; scene.add(g); groups.push(g); if (r.n !== 18) ground(g, r, 0, LEN); wall(g, walls[r.n], -LEN, { hole: true, cx: 0, cy: 7.6, w: 31 }); if (r.n !== 18) foot(g, -LEN); MAKE[i](g); g.door = door(g, -LEN); g.beam = beam(g, -LEN, BEAM[i + 1]); g.screen = screen(g, r.n); });
  heroBeam = beam(hero, WALL0, BEAM[0]); buildEnd(); buildRunner(); scraps = new T.InstancedMesh(new T.PlaneGeometry(.13, .18), lam({ side: T.DoubleSide }), N); scraps.frustumCulled = false; const c = new T.Color(); for (let i = 0; i < N; i++) { const r = Math.random; bits.push({ x: (r() * 2 - 1), y: r(), z: r(), s: .5 + r(), a: r() * TAU }); scraps.setColorAt(i, c.set([0xffecce, GOLD, 0xce2c2e, 0x7896e8, 0x9a6fe0][i % 5])); } scene.add(scraps);
  const ray = new T.Raycaster(), v = new T.Vector2(); const pick = e => { v.set(e.clientX / view.w * 2 - 1, 1 - e.clientY / view.h * 2); ray.setFromCamera(v, cam); const h = ray.intersectObjects(poke.filter(m => { let q = m; while (q) { if (!q.visible) return false; q = q.parent; } return true; }), false)[0]; return h && h.object.userData.it; };
  let next = 0; addEventListener('pointermove', e => { mouse.x = e.clientX / view.w * 2 - 1; mouse.y = e.clientY / view.h * 2 - 1; if (e.pointerType !== 'mouse' || performance.now() < next) return; next = performance.now() + 60; const it = e.target.closest?.('a,button') ? null : pick(e); document.body.style.cursor = it ? 'pointer' : ''; if (it === H.run) on.chase?.(false); }, { passive: true });
  addEventListener('click', e => { if (e.target.closest('a,button,.help,.more')) return; const it = pick(e); if (!it) return; it.bump(1.4); if (it === H.run) on.chase?.(true); else if (it === H.bro) on.bro?.(); });
  heroSim(sim); resize(); for (const t of [...Object.values(tex), ...Object.values(walls)]) R.initTexture(t);
  const vis = [...groups, fin].map(g => g.visible); [...groups, fin].forEach(g => g.visible = true); R.compile(scene, cam); [...groups, fin].forEach((g, i) => g.visible = vis[i]);
}
export function resize() { const el = R.domElement; view.w = el.clientWidth; view.h = el.clientHeight; view.tall = view.w / view.h < 1; XS = view.tall ? .52 : clamp(view.w / view.h / 1.6, .7, 1); dpr = Math.min(devicePixelRatio || 1, small ? 1.6 : 1.75); R.setPixelRatio(dpr); R.setSize(view.w, view.h, false); cam.aspect = view.w / view.h; }

/* ---- the camera ---- */
let heroK = 0, bg = col('#1c0412'), px = 0, sz = 0; const pos = new T.Vector3(), look = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3();
/** s: h = progress through the title (0-1), r = room number + progress inside it, e = 0 Bro, 1 the crowd */
let paused = true; export const go = () => { paused = false; };
export function frame(s, px_, py_, dt) {
  time += dt; if (!paused) intro += dt; heroK = smooth(.55, .8, s.h); mouse.sx = damp(mouse.sx, mouse.x, 3, dt); mouse.sy = damp(mouse.sy, mouse.y, 3, dt); shake = Math.max(0, shake - dt * 1.8);
  const n = Math.floor(s.r), u = s.r - n, tan = Math.tan; let fov = view.tall ? 60 : 42, roll = 0, hold = 1;
  const inHero = s.h < 1, last = !inHero && n >= ROOMS.length;
  if (inHero) {
    const L = sim.L, asp = view.w / view.h, hw = (L.W + .6) * HU / 2, hh = (L.tall ? 21 : 13.5) * HU / 2, d = Math.max(hw / (tan(fov * .00873) * asp), hh / tan(fov * .00873)), cx = wx(L.W * TILE / 2), cy = wy((L.tall ? 16.4 : 12.4) * TILE);
    pos.set(cx + d * .13 + mouse.sx * d * .13, cy + d * .12 - mouse.sy * d * .05, d * 1.02 + 1); look.set(cx, cy, 0);
    { const z = 1 - smooth(0, introEnd() + .5, intro); if (z > 0) { pos.x = lerp(pos.x, cx - d * .3, z); pos.y = lerp(pos.y, cy - d * .16, z); pos.z = lerp(pos.z, d * .62, z); look.y += d * .05 * z; roll = -.09 * z; } }
    const k = smooth(.06, .66, s.h), q = smooth(.56, 1, s.h); a.set(0, 2.7, WALL0 + 11); b.set(0, 2.5, WALL0 - 4); pos.lerp(a, k); look.lerp(b, smooth(.02, .5, s.h)); pos.lerp(a.set(0, 2.7, WALL0 - .6), q); look.z -= 6 * q; hold = 1 - q;
    { const o = Math.max(smooth(.4, .66, s.h), sim.won ? smooth(0, 14, sim.won) : 0); heroDoor.open(o); heroBeam(o); }
  } else if (!last) {
    const zs = WALL0 - n * LEN, e = .1 * smooth(0, .42, u) + .9 * smooth(.36, 1, u); pos.set(0, lerp(3.3, 2.7, smooth(.3, .8, u)) - .6 * (1 - smooth(0, .12, u)), zs - .6 - LEN * e); look.set(0, lerp(view.tall ? 4.6 : 3.5, 2.7, smooth(.2, .7, u)), pos.z - 14);
    hold = smooth(0, .1, u) * (1 - smooth(.6, .95, u)); if (n === 2) roll = TAU * smooth(.2, .92, u); { const o = smooth(.36, .62, u); groups[n].door.open(o); groups[n].beam(o); } fov += 13 * smooth(.62, .86, u) * (1 - smooth(.9, 1, u));
    pos.x += mouse.sx * 1.3 * hold; pos.y -= mouse.sy * .6 * hold; if (ROOMS[n].n === 11) shake = Math.max(shake, .25 * smooth(.4, .6, u) * (1 - smooth(.7, .9, u)));
  } else {
    const e = s.e, t = view.tall; pos.set(lerp(0, t ? 1.4 : 1.2, e), lerp(3.3, t ? 5.4 : 4.6, e), FZ + lerp(-.6, t ? 5 : .8, e)); pos.y -= .6 * (1 - smooth(0, .12, s.into)); look.set(lerp(t ? 2.7 : .4, t ? 2 : .6, e) * smooth(0, .3, s.into), lerp(t ? 1.2 : 4, t ? 8 : 2.7, e), FZ - 14); pos.x += mouse.sx * 1.3; pos.y -= mouse.sy * .6;
  }
  if (shake > 0) { const j = shake * (inHero ? 1.1 : .16); pos.x += Math.sin(time * 61) * j; pos.y += Math.cos(time * 53) * j; }
  cam.fov = fov; cam.position.copy(pos); cam.up.set(0, 1, 0); cam.lookAt(look); if (roll) cam.rotateZ(roll); cam.updateProjectionMatrix();
  // light and shadow follow the camera
  const big = inHero && heroK < .5, cx = big ? wx(sim.L.W * TILE / 2) : 0, cz = big ? 0 : pos.z - 9, r = big ? (sim.L.tall ? 34 : 46) : 14; key.position.set(cx - 7 * (big ? 2.4 : 1), big ? 34 : 17, cz + (big ? 34 : 9)); key.target.position.set(cx, big ? -4 : 0, cz); if (sz !== r) { sz = r; Object.assign(key.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: big ? 130 : 46 }); key.shadow.camera.updateProjectionMatrix(); }
  bg.set(inHero ? '#1c0412' : last ? '#1c0412' : ROOMS[n].dark); scene.background.lerp(bg, 1 - Math.exp(-6 * dt));
  hero.visible = inHero; if (inHero) tickHero(px_, py_, dt);
  groups.forEach((g, i) => { const here = !inHero && i === n, next = inHero ? i === 0 && s.h > .38 : i === n + 1 && u > .34; g.visible = here || next; if (!g.visible) { if (g.screen.on) { g.screen.on = false; g.screen.vid.pause(); } g.screen.t = 0; g.userData.it?.forEach(c => { c.p = 0; c.v = 0; c.wait = 0; }); return; } ACT[i](dt, here ? u : 0); tickScreen(g.screen, dt, here, here || (inHero ? s.h > .5 : u > .5)); g.userData.it?.forEach(c => c.tick(dt, here || (inHero ? s.h > .5 : u > .5))); });
  fin.visible = last || (n === ROOMS.length - 1 && u > .34 && !inHero);
  if (fin.visible) {
    const e = s.e, crowd = e > .35; H.bro.rz = Math.sin(time * 1.2) * .03; H.bro.x = 5.4; H.crowd.forEach(c => { c.up = crowd ? 1 : 0; c.hop = Math.pow(Math.abs(Math.sin(time * 3 + c.seed)), 1.4) * .7; c.rz = Math.sin(time * 3 + c.seed) * .07; });
    const d = H.run; d.up = crowd ? 1 : 0; const dx = d.tx - d.x; d.x += dx * (1 - Math.exp(-9 * dt)); d.rz = -clamp(dx, -2, 2) * .14; d.hop = Math.min(1.4, Math.abs(dx) * .7);
    if (shadesFly) { shadesFly += dt; const q = H.shades, f = shadesFly; q.up = 1; q.x = 5.4 * XS + f * 5; q.y = 5 + f * 11 - f * f * 12; q.z = -16.4 + f * 7; q.rz = -f * 7; q.size = 3.6 / 1.65 * .72; if (f > 1.9) { shadesFly = 0; q.up = 0; q.p = 0; } }
    fin.userData.it.forEach(c => c.tick(dt, true));
  }
  tickRunner(s, dt, inHero); tickScraps(dt, last && s.e > .3); R.render(scene, cam);
}
export function tune(dt) { if (dt > .022 && dt < .2) slow++; else slow = Math.max(0, slow - .5); if (slow > 70) { slow = 0; if (dpr > 1.05) { dpr = Math.max(1, dpr * .8); R.setPixelRatio(dpr); R.setSize(view.w, view.h, false); } else key.castShadow = false; } }
export const info = () => ({ ...R.info.render, dpr, shadows: key.castShadow });
