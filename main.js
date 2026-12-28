// Scrolling, keys and words. The 3D part is in world.js, the title's rules are in level.js.
import { Sim } from './level.js';
import * as W from './world.js';
const { clamp, smooth, ROOMS } = W, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], root = document.documentElement;
if (matchMedia('(prefers-reduced-motion:reduce)').matches) location.replace('simple.html');   // no flying camera for people who asked for less motion

/* ---- words over the rooms ---- */
// (the words themselves are in index.html, so search engines and people without 3D get them too)
const rooms = $$('.room'), bubble = $('#bubble'), top = $('#top'), worlds = $('#worlds'), bro = $('#bro'), get = $('#download'), help = $('.more'), pitch = $('.pitch'), pad = $('.pad'), talkBox = $('.talk'), offer = $('.offer');
let hush; function say(t, ms = 2600) { bubble.lastElementChild.textContent = t; bubble.hidden = false; clearTimeout(hush); hush = setTimeout(() => bubble.hidden = true, ms); }

/* ---- the playable title ---- */
const keys = { l: false, r: false, j: false }, LINES = { blade: ['That blade is decoration.', "I didn't see anything fall."], drop: ['Letters are very stable. Usually.', 'You were too heavy for that one.'], pit: ['The pit is shallow. Trust me.', 'Jumping was an option.'], spike: ["That wasn't there before. Weird.", 'Pointy things are good luck.'] };
let sim, px, py, playing = false, saidHi = false;
function newSim() { const tall = innerWidth / innerHeight < 1; if (sim && sim.tall === tall) return; const d = sim ? sim.deaths : 0; sim = new Sim(tall); sim.deaths = d; px = sim.x; py = sim.y; W.heroSim(sim); }
function tick() {
  px = sim.x; py = sim.y; sim.step(keys);
  for (const e of sim.events.splice(0)) {
    if (e.type === 'die') { W.burst(e.x, Math.min(e.y, 15 * 30)); say(LINES[e.by][sim.deaths % 2]); $('#deaths').hidden = false; $('#deaths').textContent = 'Deaths: ' + sim.deaths; }
    if (e.type === 'win') { say(sim.deaths ? `Only ${sim.deaths} death${sim.deaths > 1 ? 's' : ''}. The other 200 levels are easier.` : 'Beginner luck. The other 200 levels are easier.', 4200); release(); setTimeout(() => glide(met.worlds + innerHeight * .12, 2600), 650); setTimeout(() => { sim.reset(); px = sim.x; py = sim.y; }, 4200); }
  }
  if (sim.dead > 48) { sim.reset(); px = sim.x; py = sim.y; }
}
let gl = null; function glide(to, ms) { gl = { from: scrollY, to, ms, t: 0 }; root.style.scrollBehavior = 'auto'; }
for (const e of ['wheel', 'touchstart', 'keydown']) addEventListener(e, () => { if (gl) { gl = null; root.style.scrollBehavior = ''; } }, { passive: true });
const release = () => { keys.l = keys.r = keys.j = false; playing = false; }, heroUp = () => scrollY < innerHeight * .3;
const KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'j', ArrowUp: 'j', KeyW: 'j' }, hello = () => { if (!saidHi) { saidHi = true; say('Just walk right. Nothing will happen.'); } };
addEventListener('keydown', e => { const k = KEY[e.code]; if (!k || e.ctrlKey || e.metaKey || e.altKey || !ready || !heroUp() || sim.won) return; W.skipIntro(); const at = document.activeElement; if (at && at !== document.body && e.code === 'Space') return; if (e.code === 'ArrowUp' && !playing) return; playing = keys[k] = true; e.preventDefault(); hello(); });
addEventListener('keyup', e => { const k = KEY[e.code]; if (k) keys[k] = false; }); addEventListener('blur', release);
$$('.pad button').forEach(b => { const k = b.dataset.k, set = v => ev => { ev.preventDefault(); keys[k] = v; b.classList.toggle('on', v); if (v) hello(); }; b.addEventListener('pointerdown', set(true)); ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => b.addEventListener(n, set(false))); b.addEventListener('contextmenu', e => e.preventDefault()); });

/* ---- Bro, and the door that runs ---- */
const TALK = [["This game is easy. You'll finish it tonight.", "You'll die on level 1. Everybody does."], ['The floor is always safe.', 'Sometimes the floor is the trap.'], ["I'd never move the door.", 'I move the door.'], ["You can close this page. You won't miss anything.", 'The download is right below. Please come and suffer.']];
let talk = 0, off = false; const pull = $('#pull');
pull.onclick = () => { off = !off; if (!off) talk = (talk + 1) % TALK.length; W.shades(off); $('#line').textContent = TALK[talk][+off]; pull.textContent = off ? 'Give them back' : 'Take his shades off'; };
const TAUNT = ['Too slow.', 'It does this in the game, too.', 'So close. Not really.', 'The download button is standing still, you know.', "It's getting tired."]; let hops = 0, rest = 0, ate = false;
function chase(click) { const now = performance.now(); if (ate || now - rest < 420) return; if (hops >= 6) { if (!click) return; ate = true; W.hop(0, true); $('#taunt').textContent = 'It was hungry. You are dead.'; return; } rest = now; W.hop(hops++); $('#taunt').textContent = hops >= 6 ? 'Fine. Click it.' : TAUNT[(hops - 1) % 5]; }

/* ---- where are we ---- */
const met = {}; let ready = false, sy = scrollY, vh = innerHeight, wide = innerWidth, high = innerHeight;
function measure() { vh = innerHeight; worlds.style.height = ROOMS.length * vh * 1.25 + 'px'; const y = e => e.getBoundingClientRect().top + scrollY; met.worlds = y(worlds); met.bro = y(bro); met.get = y(get); met.help = y(help); }
addEventListener('resize', () => { if (innerWidth === wide && Math.abs(innerHeight - high) < 130 && matchMedia('(pointer:coarse)').matches) return; wide = innerWidth; high = innerHeight; newSim(); measure(); if (ready) W.resize(); });
const show = (el, o) => { o = o < .01 ? 0 : o; if (el._o === o) return; el._o = o; el.style.opacity = o; el.style.visibility = o ? 'visible' : 'hidden'; };
const T = { on: false, film: false }, st = { h: 0, r: 0, e: 0, into: 0 };
function step(dt) {
  if (gl) { gl.t += dt * 1000; const k = clamp(gl.t / gl.ms); scrollTo(0, gl.from + (gl.to - gl.from) * smooth(0, 1, k)); if (k >= 1) { gl = null; root.style.scrollBehavior = ''; } }
  sy = Math.abs(scrollY - sy) > vh * 5 ? scrollY : sy + (scrollY - sy) * (1 - Math.exp(-dt * 9)); const n = ROOMS.length;
  st.h = clamp(sy / met.worlds); st.r = clamp((sy - met.worlds) / (met.bro - met.worlds) * n, 0, n); st.into = clamp((sy - met.bro) / vh); st.e = smooth(met.get - vh * .85, met.get - vh * .05, sy);
  const film = ready && W.introOn(); if (film !== T.film) { T.film = film; document.body.classList.toggle('film', film); } const ho = film ? 0 : 1 - smooth(.03, .16, st.h); show(pitch, ho); show(pad, ho); if (!heroUp() && playing) release(); if (st.h > .3 && !gl) bubble.hidden = true;
  rooms.forEach((el, i) => { const u = st.r - i; show(el, st.h < 1 ? 0 : (i ? smooth(0, .1, u) : smooth(0, .08, u)) * (1 - smooth(.36, .5, u))); });
  show(talkBox, st.r < n ? 0 : smooth(.02, .2, st.into) * (1 - smooth(.05, .4, st.e))); show(offer, smooth(.5, .9, st.e));
}
let then = 0, acc = 0; function frame(now) {
  requestAnimationFrame(frame); const raw = (now - then) / 1000, dt = Math.min(.05, raw); then = now; if (T.on || dt <= 0) return;
  step(dt); if (st.h > .03 && W.introOn()) W.skipIntro(); if (st.h < .5 && !W.introOn()) { acc += dt; while (acc >= 1 / 60) { tick(); acc -= 1 / 60; } }
  if (sy < met.help + vh * .1) { const f = acc * 60; W.frame(st, px + (sim.x - px) * f, py + (sim.y - py) * f, dt); W.tune(raw); }
}
newSim(); measure();
if (new URLSearchParams(location.search).has('share')) document.body.classList.add('share');
(async () => {
  try { if (!root.classList.contains('js')) throw 'no graphics chip, showing the flat page'; await W.start($('#world'), { chase, bro: () => pull.click() }); } catch (e) { console.warn('3D is not available here:', e); root.classList.remove('js'); document.body.classList.remove('loading'); worlds.style.height = ''; [pitch, pad, talkBox, offer, ...rooms].forEach(q => q.removeAttribute('style')); return; }
  ready = true; measure(); document.body.classList.remove('loading'); if (document.body.classList.contains('share')) W.skipIntro(); setTimeout(W.go, 250); then = performance.now(); requestAnimationFrame(frame);
})();
// for checking a scene by hand: SITE.at(y) jumps there and runs one second
window.SITE = { met, st, get sim() { return sim; }, keys, info: W.info, at(y, sec = 1.2) { W.skipIntro(); root.style.scrollBehavior = 'auto'; scrollTo(0, y); T.on = true; sy = scrollY; for (let i = 0; i < sec * 30; i++) { step(1 / 30); W.frame(st, sim.x, sim.y, 1 / 30); } T.on = false; return Math.round(scrollY); }, film(sec) { T.on = true; W.skipIntro(); W.setIntro(sec); document.body.classList.add('film'); T.film = true; step(.001); W.frame(st, sim.x, sim.y, .001); }, room(r) { return this.at(met.worlds + (met.bro - met.worlds) * r / ROOMS.length); } };
