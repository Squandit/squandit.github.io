// Sounds, all made on the fly with WebAudio (no files):
// - a biro click on links and buttons: a tick on press, a lower tack on release
// - a quiet pen scratch while a hover underline draws in
// - j / k / tab: a tick that rises in pitch the further down the page you go
// - the squid: a bloop when poked (higher each poke), a squeak and a splash
//   when it gets a fright (it fires squid:poke / squid:startle)
// Every sound is nudged a little in pitch and volume so it never repeats
// exactly (Josh Comeau's trick). Browsers only allow audio after the first
// click or key press, so nothing plays before that. `m` or the "sound"
// button in the corner mutes, and that's remembered.

const KEY = 'sound';
const CLICKABLE = 'a[href], button, [role="button"], summary';
let muted = localStorage.getItem(KEY) === 'off';
let ctx = null;
let out = null;
let noise = null;

// The audio context can only start inside a user gesture.
function wake() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    out = ctx.createGain();
    out.gain.value = 0.5;
    out.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

const ready = () => !muted && ctx && ctx.state === 'running';
const vary = (x, by = 0.05) => x * (1 + (Math.random() * 2 - 1) * by);

// A gain envelope: up to `peak` in `attack` s, then an exponential fall over `decay` s.
function env(t, peak, attack, decay) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(out);
  return g;
}

function burst(t, dur, filter, into) {
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.connect(filter);
  filter.connect(into);
  src.start(t, Math.random() * 0.5, dur + 0.05);
}

function band(freq, q) {
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

// A pen click: a short knock of filtered noise with a little tone under it.
function click(freq = 3200, peak = 0.35) {
  if (!ready()) return;
  const t = ctx.currentTime;
  burst(t, 0.03, band(vary(freq), 1.8), env(t, vary(peak, 0.15), 0.001, 0.025));
  const o = ctx.createOscillator();
  o.type = 'triangle';
  o.frequency.setValueAtTime(vary(freq / 3), t);
  o.frequency.exponentialRampToValueAtTime(freq / 5, t + 0.03);
  o.connect(env(t, peak * 0.25, 0.001, 0.03));
  o.start(t);
  o.stop(t + 0.05);
}

// A biro on paper: soft noise that wobbles as the nib catches, about as long
// as an underline takes to draw.
function scratch() {
  if (!ready()) return;
  const t = ctx.currentTime, dur = vary(0.45, 0.1);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  let at = t;
  g.gain.exponentialRampToValueAtTime(0.05, (at += 0.03));
  while (at < t + dur - 0.06) g.gain.linearRampToValueAtTime(vary(0.045, 0.6), (at += 0.03 + Math.random() * 0.03));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(out);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 1200;
  const bp = band(vary(2600, 0.15), 0.6);
  bp.frequency.linearRampToValueAtTime(vary(3400, 0.15), t + dur);
  hp.connect(g);
  burst(t, dur, bp, hp);
}

// A wet little bloop, pitch falling, like a bubble.
function bloop(rate = 1, peak = 0.3, when = 0) {
  if (!ready()) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(vary(520 * rate), t);
  o.frequency.exponentialRampToValueAtTime(vary(190 * rate), t + 0.11);
  o.connect(env(t, peak, 0.005, 0.13));
  o.start(t);
  o.stop(t + 0.16);
}

function squeak() {
  if (!ready()) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(700, t);
  o.frequency.exponentialRampToValueAtTime(vary(1700), t + 0.09);
  o.frequency.exponentialRampToValueAtTime(1100, t + 0.16);
  o.connect(env(t, 0.22, 0.01, 0.16));
  o.start(t);
  o.stop(t + 0.2);
  // then it squirts ink: a little splash of bubbles
  for (let i = 0; i < 5; i++) bloop(vary(1.4 + Math.random(), 0.1), 0.14, 0.12 + i * 0.05 + Math.random() * 0.03);
}

// ---- wiring ----

// Hover: scratch when something whose underline draws in gets the pointer.
let hovered = null, lastScratch = 0;
document.addEventListener('pointerover', (e) => {
  if (e.pointerType === 'touch') return;
  const el = e.target.closest?.(CLICKABLE);
  if (el === hovered) return;
  hovered = el;
  if (!el || !el.querySelector('.scr')) return;
  const now = performance.now();
  if (now - lastScratch < 90) return; // sweeping across a list shouldn't buzz
  lastScratch = now;
  scratch();
}, { passive: true });

// Press and release: tick, then a lower tack.
let pressed = null;
document.addEventListener('pointerdown', (e) => {
  wake();
  pressed = e.target.closest?.(CLICKABLE);
  if (pressed && !pressed.closest('.sound')) click(3400);
}, { passive: true });
document.addEventListener('pointerup', (e) => {
  if (pressed && pressed === e.target.closest?.(CLICKABLE) && !pressed.closest('.sound')) click(2300, 0.25);
  pressed = null;
}, { passive: true });

// Keyboard: any key wakes the audio; moving focus ticks, higher further down.
document.addEventListener('keydown', (e) => {
  wake();
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
  if (e.key === 'm') toggle();
  if (e.key === 'Enter' && e.target.closest?.(CLICKABLE)) click(3000);
});
document.addEventListener('focusin', (e) => {
  const el = e.target.closest?.(CLICKABLE);
  if (!el || !el.matches(':focus-visible')) return;
  const all = [...document.querySelectorAll(CLICKABLE)];
  const step = Math.max(0, all.indexOf(el)) % 12;
  click(2400 * 2 ** (step / 12), 0.22); // a semitone up per link
});

document.addEventListener('squid:poke', (e) => bloop(1 + (e.detail?.count - 1) * 0.18));
document.addEventListener('squid:startle', squeak);

// ---- the mute button: the word "sound", struck through in biro when off ----

const btn = document.createElement('button');
btn.type = 'button';
btn.className = 'sound';
btn.innerHTML = 'sound<svg class="strike" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">' +
  '<path pathLength="100" vector-effect="non-scaling-stroke" d="M2 14 C 30 9, 60 12, 98 5"/></svg>';
btn.title = 'sound on or off (m)';

function show() {
  btn.setAttribute('aria-pressed', String(!muted));
  btn.classList.toggle('off', muted);
}

function toggle() {
  muted = !muted;
  localStorage.setItem(KEY, muted ? 'off' : 'on');
  show();
  if (!muted) wake()?.resume().then(() => click(3200));
}

btn.addEventListener('click', toggle);
show();
document.body.append(btn);
