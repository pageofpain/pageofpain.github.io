import { Sim, T, PW, PH } from './level.js';
import { drawGlyph, letter } from './letters.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches || new URLSearchParams(location.search).has('calm');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (v, a, b) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
$$('.cut').forEach(letter);

/* ---- the playable title ---- */
const cv = $('#game'), g = cv.getContext('2d'), hero = $('.hero'), bubble = $('#bubble');
const pic = n => { const i = new Image(); i.src = `img/${n}.png`; return i; };
const art = { me: pic('player0'), blink: pic('player1'), ouch: pic('player2'), yay: pic('player3'), saw: pic('saw'), door: pic('door'), hole: pic('doorway') };
const keys = { l: false, r: false, j: false };
const LINES = { blade: ['That blade is decoration.', "I didn't see anything fall."], drop: ['Letters are very stable. Usually.', 'You were too heavy for that one.'], pit: ['The pit is shallow. Trust me.', 'Jumping was an option.'], spike: ["That wasn't there before. Weird.", 'Pointy things are good luck.'] };
let sim, W, H, U, ox, oy, dpr, seen = true, playing = false, px, py, bits = [], word = null, hush, saidHi = false;
function size() {
  dpr = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr;
  const tall = W / H < 1; if (!sim || sim.tall !== tall) { const d = sim ? sim.deaths : 0; sim = new Sim(tall); sim.deaths = d; px = sim.x; py = sim.y; }
  U = tall ? Math.min(W / 16, H / 22) : Math.min(W / 32, H / 15);
  ox = (W - sim.L.W * U) / 2; oy = tall ? H * .3 - 12 * U : H * .47 - 11.5 * U; draw(1);
}
function say(t, ms = 2600) { bubble.lastElementChild.textContent = t; bubble.hidden = false; clearTimeout(hush); hush = setTimeout(() => bubble.hidden = true, ms); }
function tick() {
  px = sim.x; py = sim.y; sim.step(keys);
  for (const e of sim.events.splice(0)) {
    if (e.type === 'die') {
      word = { t: e.word, x: e.x, y: Math.min(e.y, 14 * T), a: 0 }; say(LINES[e.by][sim.deaths % 2]);
      for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; bits.push({ x: e.x, y: e.y, vx: Math.cos(a) * (2 + i % 4), vy: Math.sin(a) * 4 - 3, r: 3 + i % 4, life: 40 }); }
    }
    if (e.type === 'win') { say(sim.deaths ? `Only ${sim.deaths} death${sim.deaths > 1 ? 's' : ''}. The other 200 levels are easier.` : 'Beginner luck. The other 200 levels are easier.', 4200); setTimeout(() => $('#worlds').scrollIntoView(), 1500); setTimeout(() => { sim.reset(); px = sim.x; py = sim.y; }, 3600); release(); }
  }
  if (sim.dead > 48) { sim.reset(); px = sim.x; py = sim.y; }
  for (const b of bits) { b.x += b.vx; b.y += b.vy; b.vy += .35; b.life--; } bits = bits.filter(b => b.life > 0);
  if (word && ++word.a > 55) word = null;
}
function slab(s) { g.fillStyle = '#2a0614'; g.strokeStyle = '#ffecce'; g.lineWidth = 2.6; g.beginPath(); g.roundRect(s.x, s.y + 1.3, s.w, s.h, 5); g.fill(); g.stroke(); }
function draw(f) {
  const k = U / T; g.setTransform(dpr * k, 0, 0, dpr * k, ox * dpr, oy * dpr); g.clearRect(-9999, -9999, 19999, 19999);
  const L = sim.L;
  for (const p of sim.spikes) { const up = clamp((p.t - 11) / 4) * clamp((100 - p.t) / 8) * 30; if (up > 0) { g.fillStyle = '#e03428'; g.strokeStyle = '#ffecce'; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); g.moveTo(p.x - 15, p.y + 6); g.lineTo(p.x, p.y - up); g.lineTo(p.x + 15, p.y + 6); g.closePath(); g.fill(); g.stroke(); } }
  for (const s of L.solids) if (!s.ch) slab(s);
  for (const s of L.letters) if (s.y < 40 * T) drawGlyph(g, s.ch, s.x + 5 + (s.shake ? Math.sin(s.shake * 2.4) * 2.5 : 0), s.y + 7, s.w - 10, s.h - 14, s.gold ? '#f9c735' : '#ffecce', '#2a0614', s.spin || 0);
  const [dx, dy] = L.door; const X = dx * T, Y = dy * T;
  g.drawImage(sim.won ? art.hole : art.door, X - 15, Y - 58, 30, 58);
  const x = px + (sim.x - px) * f + PW / 2, y = py + (sim.y - py) * f + PH;
  if (!sim.dead && !(sim.won > 20)) { const i = sim.won ? art.yay : sim.vy > 9 ? art.ouch : sim.t % 200 < 8 ? art.blink : art.me; g.save(); g.translate(x, y + 1); g.scale(sim.face, 1); g.drawImage(i, -PW / 2 - 2, -36, PW + 4, 37); g.restore(); }
  for (const b of sim.blades) { g.save(); g.translate(b.x, b.y); g.rotate(b.t * .3); g.drawImage(art.saw, -21, -21, 42, 42); g.restore(); }
  g.fillStyle = '#f9c735'; for (const b of bits) { g.globalAlpha = clamp(b.life / 15); g.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2); } g.globalAlpha = 1;
  if (word) { const n = word.t.length, w = 30, pop = 1 + .5 * (1 - clamp(word.a / 7)), tw = n * (w + 3); g.save(); g.translate(clamp(word.x, tw / 2 + 8, L.W * T - tw / 2 - 8), word.y - 70); g.rotate(-.07); g.scale(pop, pop); [...word.t].forEach((c, i) => drawGlyph(g, c, i * (w + 3) - tw / 2 + 3, -24, c === '!' ? 12 : w - 5, 46, '#ffecce', '#ce2c2e')); g.restore(); }
  if (sim.deaths) { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#ffecce'; g.font = '700 18px "Trebuchet MS",sans-serif'; g.textAlign = 'center'; g.fillText(`Deaths: ${sim.deaths}`, W / 2, 44); }
}
const release = () => { keys.l = keys.r = keys.j = false; playing = false; };
const KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'j', ArrowUp: 'j', KeyW: 'j' };
const heroUp = () => scrollY < innerHeight * .4;
addEventListener('keydown', e => {
  const k = KEY[e.code]; if (!k || e.ctrlKey || e.metaKey || e.altKey || !heroUp() || sim.won) return;
  const at = document.activeElement; if (at && at !== cv && at !== document.body && (e.code === 'Space')) return;   // Space still presses a focused button
  if (e.code === 'ArrowUp' && !playing) return;
  playing = keys[k] = true; e.preventDefault(); if (!saidHi) { saidHi = true; say('Just walk right. Nothing will happen.'); }
});
addEventListener('keyup', e => { const k = KEY[e.code]; if (k) keys[k] = false; }); addEventListener('blur', release);
$$('.pad button').forEach(b => { const k = b.dataset.k, set = v => ev => { ev.preventDefault(); keys[k] = v; b.classList.toggle('on', v); if (v && !saidHi) { saidHi = true; say('Just walk right. Nothing will happen.'); } };
  b.addEventListener('pointerdown', set(true)); ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => b.addEventListener(n, set(false))); b.addEventListener('contextmenu', e => e.preventDefault()); });
new IntersectionObserver(e => { seen = e[0].isIntersecting; if (!seen) release(); }).observe(hero);

/* ---- through the doors ---- */
const journey = $('.journey'), layers = $$('.layer').map(el => ({ el, leaf: el.querySelector('.leaf'), beast: el.querySelector('.beast'), door: el.querySelector('.door'), side: +el.dataset.side })), doors = layers.length - 1;
let end = 10, STEP = 1, last = -1;
function measure() {
  if (calm) return; const vh = $('.stage').clientHeight, vw = innerWidth, d = layers[0].door, dh = d.offsetHeight, cy = (d.offsetTop) / vh;
  end = 1.12 * Math.max(vw / d.offsetWidth, 2 * Math.max(cy, 1 - cy) * vh / dh); STEP = vh * 1.05; journey.style.height = doors * STEP + vh * 1.5 + 'px'; last = -1;
}
function fly() {
  if (calm) return; const t = clamp((scrollY - journey.offsetTop) / STEP, 0, doors); if (t === last) return; last = t;
  const n = Math.floor(t), p = t - n, zoom = ease(p, .4, 1), s = Math.pow(end, zoom), open = ease(p, .24, .52);
  layers.forEach((l, i) => {
    const on = i === n || i === n + 1; l.el.style.visibility = on ? 'visible' : 'hidden'; if (!on) return;
    l.el.style.zIndex = i === n ? 2 : 1; l.el.style.transform = i === n ? `scale(${s})` : `scale(${Math.min(1, .5 * s)})`;
    if (!l.leaf) return; const o = i === n ? open : 0;
    l.leaf.style.transform = `rotateY(${-112 * o}deg)`;
    const out = i === n ? ease(p, .3, .56) : 0;
    l.beast.style.transform = `translate(${l.side * out * (innerWidth < innerHeight ? 26 : 21)}vw,${-Math.sin(out * 3.14) * 16 + out * 6}svh) rotate(${l.side * (out * 14 + zoom * 60)}deg) scale(${out * 1.05})`;
  });
}

/* ---- Bro ---- */
const TALK = [["This game is easy. You'll finish it tonight.", "You'll die on level 1. Everybody does."], ['The floor is always safe.', 'Sometimes the floor is the trap.'], ["I'd never move the door.", 'I move the door.'], ["You can close this page. You won't miss anything.", 'The download is right below. Please come and suffer.']];
let talk = 0, off = false; const face = $('.face'), head = $('.head');
$('#pull').onclick = e => { off = !off; if (!off) talk = (talk + 1) % TALK.length; face.classList.toggle('off', off); head.src = off ? 'img/bro_real.svg' : 'img/bro_lie.svg'; head.alt = off ? 'Bro without his shades' : 'Bro with his shades on'; $('#line').textContent = TALK[talk][+off]; e.currentTarget.textContent = off ? 'Give them back' : 'Take his shades off'; };

/* ---- the door that runs ---- */
const run = $('#runner'), lane = $('.lane'), taunt = $('#taunt'); let hops = 0, spot = 0, rest = 0;
const TAUNT = ['Too slow.', 'It does this in the game, too.', 'So close. Not really.', 'The download button is standing still, you know.', "It's getting tired."];
function hop() {
  if (hops >= 6 || Date.now() - rest < 260) return; rest = Date.now(); hops++;
  const room = Math.max(60, (lane.clientWidth - 110) / 2); spot = spot === 0 ? (hops % 2 ? 1 : -1) : -spot; const far = spot * room * (.7 + .3 * (hops % 2));
  run.style.transform = `translate(${far}px,${hops % 3 === 0 ? 40 : -20}px) rotate(${spot * 9}deg)`; taunt.textContent = hops >= 6 ? 'Fine. Open it.' : TAUNT[(hops - 1) % 5];
}
run.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') hop(); });
run.addEventListener('click', () => { if (hops < 6) { hop(); return; } if (Date.now() - rest < 260) return; run.classList.add('ate'); run.firstElementChild.src = 'img/hungry.png'; run.style.transform = 'scale(1.1)'; taunt.textContent = 'It was hungry. You are dead.'; });

let then = 0, acc = 0;
function frame(now) {
  const dt = Math.min(100, now - then); then = now; fly();
  if (seen) { acc += dt; while (acc >= 1000 / 60) { tick(); acc -= 1000 / 60; } draw(acc * 60 / 1000); }
  requestAnimationFrame(frame);
}
if (calm) document.documentElement.classList.add('calm');
const all = () => { size(); measure(); fly(); }; let wide = innerWidth, high = innerHeight;
addEventListener('resize', () => { if (innerWidth === wide && Math.abs(innerHeight - high) < 130 && matchMedia('(pointer:coarse)').matches) return; wide = innerWidth; high = innerHeight; all(); });
all(); requestAnimationFrame(frame);
if (new URLSearchParams(location.search).has('test')) window.__t = { get sim() { return sim; }, keys };
if (new URLSearchParams(location.search).has('share')) document.body.classList.add('share');   // used once, to photograph the link preview picture
