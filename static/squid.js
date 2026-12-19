// <squid-mark>: the squid, drawn as halftone dots on a canvas.
//
// The shape lives on a 32-unit grid (the same paths as squid.svg and
// favicon.svg, viewBox "0 1 32 32"), so the logo and the live squid always
// match. The element shows the slice x 4..28, y 1..33 (3:4, portrait), which
// is the squid plus its dot halo with no dead space at the sides.
//
// Tentacles sway, eyes follow the pointer. It has a few faces:
// - it blinks every few seconds, sometimes twice
// - it squints at whatever link you hover or focus (and looks at it on j/k)
// - poke it and it blinks; poke it three times quick and it gets a fright:
//   eyes wide, a little jump, tentacles flailing, then it calms down
// It fires `squid:poke` and `squid:startle` on itself (they bubble), for
// sounds. With prefers-reduced-motion the sway, jump and flail stop, the eyes
// jump instead of easing, and the faces snap instead of morphing.
//
// Usage: <squid-mark></squid-mark>, sized with CSS (keep it 3:4).
// Optional attribute: cell="6" (CSS px per dot; smaller = finer halftone).

const VIEW = { x0: 4, x1: 28, y0: 1, y1: 33 }; // grid units shown by the element
const HALF_STROKE = 0.85; // half the line width, in grid units
const EYE_R = 1.35;
const EYE_SHUT_R = 0.42; // a shut eye is a short flat dash this thick
const EYE_WIDE = 1.3; // eye size when startled
const EYES = [[13.5, 16.5], [18.5, 16.5]];
const EYE_MID = [16, 16.5];
const GAZE_MAX = 0.9; // how far the eyes can move, in grid units
const HALO = 1.8; // how far the soft dot fade reaches past the lines
const SWAY = 0.9; // tentacle sway at the tips, in grid units
const FLAIL = 1.3; // extra sway when startled, as a multiple of SWAY
const REACH = HALF_STROKE + HALO; // past this distance from a line, no dot
const SQUINT = 0.45; // eye openness while looking at a link
const POKES = 3; // pokes inside POKE_MS that give it a fright
const POKE_MS = 1200;
const LINKS = 'a[href], button, [role="button"], summary';

function cubic(a, b, c, d, n) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push([
      u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0],
      u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1],
    ]);
  }
  return out;
}

function quad(a, b, c, n) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push([
      u * u * a[0] + 2 * u * t * b[0] + t * t * c[0],
      u * u * a[1] + 2 * u * t * b[1] + t * t * c[1],
    ]);
  }
  return out;
}

// M9 20 C9 12 12 7 16 3 C20 7 23 12 23 20 Z
const HEAD = [
  ...cubic([9, 20], [9, 12], [12, 7], [16, 3], 14),
  ...cubic([16, 3], [20, 7], [23, 12], [23, 20], 14).slice(1),
  [9, 20],
];

// Three parallel squiggles (all bend left, then right) so they never touch:
// M12 20 Q10 22.5 12 25 T12 30 / M16 20 Q14 23 16 26 T16 31 / M20 20 Q18 22.5 20 25 T20 30
const ARMS = [
  [...quad([12, 20], [10, 22.5], [12, 25], 8), ...quad([12, 25], [14, 27.5], [12, 30], 8).slice(1)],
  [...quad([16, 20], [14, 23], [16, 26], 8), ...quad([16, 26], [18, 29], [16, 31], 8).slice(1)],
  [...quad([20, 20], [18, 22.5], [20, 25], 8), ...quad([20, 25], [22, 27.5], [20, 30], 8).slice(1)],
];

// Writes each cell's distance to a polyline (minus the half stroke) into
// `dist`, keeping the smaller value. It only visits the cells near each
// segment, which is what keeps this cheap enough to run every frame.
function stamp(dist, g, pts) {
  const { cols, rows, ux, uy } = g;
  for (let s = 0; s < pts.length - 1; s++) {
    const ax = pts[s][0], ay = pts[s][1];
    const dx = pts[s + 1][0] - ax, dy = pts[s + 1][1] - ay;
    const len = dx * dx + dy * dy;
    const i0 = Math.max(0, Math.floor((Math.min(ax, ax + dx) - REACH - VIEW.x0) / ux));
    const i1 = Math.min(cols - 1, Math.ceil((Math.max(ax, ax + dx) + REACH - VIEW.x0) / ux));
    const j0 = Math.max(0, Math.floor((Math.min(ay, ay + dy) - REACH - VIEW.y0) / uy));
    const j1 = Math.min(rows - 1, Math.ceil((Math.max(ay, ay + dy) + REACH - VIEW.y0) / uy));
    for (let j = j0; j <= j1; j++) {
      const py = VIEW.y0 + (j + 0.5) * uy;
      for (let i = i0; i <= i1; i++) {
        const px = VIEW.x0 + (i + 0.5) * ux;
        let t = len ? ((px - ax) * dx + (py - ay) * dy) / len : 0;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = ax + t * dx - px, ey = ay + t * dy - py;
        const d = Math.sqrt(ex * ex + ey * ey) - HALF_STROKE;
        const k = j * cols + i;
        if (d < dist[k]) dist[k] = d;
      }
    }
  }
}

// Same for an eye: a flat capsule, half-length w and radius r. w = 0 is a
// round dot (open), a long thin one is a shut eye, in between is a squint.
function stampEye(dist, g, cx, cy, r, w) {
  const { cols, rows, ux, uy } = g;
  const i0 = Math.max(0, Math.floor((cx - w - r - HALO - VIEW.x0) / ux));
  const i1 = Math.min(cols - 1, Math.ceil((cx + w + r + HALO - VIEW.x0) / ux));
  const j0 = Math.max(0, Math.floor((cy - r - HALO - VIEW.y0) / uy));
  const j1 = Math.min(rows - 1, Math.ceil((cy + r + HALO - VIEW.y0) / uy));
  for (let j = j0; j <= j1; j++) {
    const py = VIEW.y0 + (j + 0.5) * uy;
    for (let i = i0; i <= i1; i++) {
      const px = VIEW.x0 + (i + 0.5) * ux;
      const d = Math.hypot(Math.max(0, Math.abs(px - cx) - w), py - cy) - r;
      const k = j * cols + i;
      if (d < dist[k]) dist[k] = d;
    }
  }
}

class SquidMark extends HTMLElement {
  connectedCallback() {
    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
      this.canvas.style.cssText = 'display:block;width:100%;height:100%';
      this.appendChild(this.canvas);
    }
    if (!this.hasAttribute('role')) this.setAttribute('role', 'img');
    if (!this.hasAttribute('aria-label')) this.setAttribute('aria-label', 'a squid drawn in dots');

    this.phase = 0;
    this.gaze = [0, 0];
    this.target = [0, 0];
    this.last = 0;
    this.visible = true;
    this.cols = 0;
    this.rows = 0;
    this.still = matchMedia('(prefers-reduced-motion: reduce)');

    // the face: open 0 (shut) .. 1, size 1 or EYE_WIDE, fright 1 .. 0
    this.open = 1;
    this.size = 1;
    this.fright = 0;
    this.shutUntil = 0; // blinking until this time
    this.wideUntil = 0; // startled until this time
    this.hovered = null; // link under the pointer
    this.focused = null; // link with keyboard focus
    this.pokes = [];

    this.onPointer = (e) => this.aim(e.clientX, e.clientY);
    this.onDown = (e) => { this.aim(e.clientX, e.clientY); this.poke(e); };
    this.onLeave = () => { this.target = [0, 0]; this.hovered = null; this.kick(); };
    this.onMotionPref = () => this.kick();
    this.onOver = (e) => { this.hovered = e.target.closest?.(LINKS) || null; this.kick(); };
    this.onFocus = (e) => {
      const el = e.target.closest?.(LINKS);
      this.focused = el && el.matches(':focus-visible') ? el : null;
      if (this.focused) {
        const r = el.getBoundingClientRect();
        this.aim(r.left + r.width / 2, r.top + r.height / 2);
      }
      this.kick();
    };
    this.onBlurLink = () => { this.focused = null; this.kick(); };
    window.addEventListener('pointermove', this.onPointer, { passive: true });
    window.addEventListener('pointerdown', this.onDown, { passive: true });
    document.addEventListener('pointerover', this.onOver, { passive: true });
    document.addEventListener('focusin', this.onFocus);
    document.addEventListener('focusout', this.onBlurLink);
    document.documentElement.addEventListener('pointerleave', this.onLeave);
    window.addEventListener('blur', this.onLeave);
    this.still.addEventListener('change', this.onMotionPref);
    this.blinkLater();

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this);
    this.io = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      if (this.visible) this.kick();
    });
    this.io.observe(this);
  }

  disconnectedCallback() {
    window.removeEventListener('pointermove', this.onPointer);
    window.removeEventListener('pointerdown', this.onDown);
    document.removeEventListener('pointerover', this.onOver);
    document.removeEventListener('focusin', this.onFocus);
    document.removeEventListener('focusout', this.onBlurLink);
    clearTimeout(this.blinkTimer);
    document.documentElement.removeEventListener('pointerleave', this.onLeave);
    window.removeEventListener('blur', this.onLeave);
    this.still.removeEventListener('change', this.onMotionPref);
    this.ro.disconnect();
    this.io.disconnect();
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  aim(x, y) {
    const r = this.getBoundingClientRect();
    if (!r.width) return;
    const dx = x - (r.left + ((EYE_MID[0] - VIEW.x0) / (VIEW.x1 - VIEW.x0)) * r.width);
    const dy = y - (r.top + ((EYE_MID[1] - VIEW.y0) / (VIEW.y1 - VIEW.y0)) * r.height);
    const dist = Math.hypot(dx, dy) || 1;
    const m = GAZE_MAX * Math.min(1, dist / (r.height * 0.6));
    this.target = [(dx / dist) * m, (dy / dist) * m];
    this.kick();
  }

  // Run a frame again in `ms`, when a blink or a fright runs out.
  wake(ms) {
    setTimeout(() => this.kick(), ms);
  }

  blink() {
    this.shutUntil = performance.now() + 90;
    this.kick();
    this.wake(100);
  }

  // Every 2.5 to 6 s, and one time in five it blinks twice.
  blinkLater() {
    clearTimeout(this.blinkTimer);
    this.blinkTimer = setTimeout(() => {
      if (!document.hidden && performance.now() > this.wideUntil) {
        this.blink();
        if (Math.random() < 0.2) setTimeout(() => this.blink(), 230);
      }
      this.blinkLater();
    }, 2500 + Math.random() * 3500);
  }

  // Is the point inside the squid (the arch or the tentacles), not just its box?
  onSquid(x, y) {
    const r = this.getBoundingClientRect();
    if (!r.width) return false;
    const gx = VIEW.x0 + ((x - r.left) / r.width) * (VIEW.x1 - VIEW.x0);
    const gy = VIEW.y0 + ((y - r.top) / r.height) * (VIEW.y1 - VIEW.y0);
    if (gy < 2.5 || gy > 31.5) return false;
    const half = gy < 20 ? 7 * Math.sqrt(Math.max(0, gy - 3) / 17) + 1 : 5.5;
    return Math.abs(gx - 16) <= half;
  }

  poke(e) {
    if (e.target.closest?.(LINKS) || !this.onSquid(e.clientX, e.clientY)) return;
    const now = performance.now();
    this.pokes = this.pokes.filter((t) => now - t < POKE_MS);
    this.pokes.push(now);
    if (this.pokes.length >= POKES) return this.startle();
    this.dispatchEvent(new CustomEvent('squid:poke', { bubbles: true, detail: { count: this.pokes.length } }));
    if (now > this.wideUntil) this.blink();
  }

  startle() {
    this.pokes = [];
    this.wideUntil = performance.now() + 900;
    this.shutUntil = 0;
    this.fright = 1;
    this.dispatchEvent(new CustomEvent('squid:startle', { bubbles: true }));
    if (!this.still.matches) {
      // the canvas jumps, not the element, so it never fights the load-in animation
      this.canvas.animate(
        [{ transform: 'none' }, { transform: 'translateY(-4%) rotate(-2deg)' }, { transform: 'none' }],
        { duration: 450, easing: 'cubic-bezier(.16, 1, .3, 1)' });
    }
    this.kick();
    this.wake(910);
    setTimeout(() => this.blink(), 1000); // then it calms down with a blink
    this.blinkLater();
  }

  resize() {
    const r = this.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    // dots stay about 6 px apart, but never more than 150 across: on a big
    // 4K squid finer dots don't show, they just cost frames
    const cell = Math.max(Number(this.getAttribute('cell')) || 6, r.width / 150);
    this.canvas.width = Math.max(1, Math.round(r.width * dpr));
    this.canvas.height = Math.max(1, Math.round(r.height * dpr));
    this.cols = Math.max(8, Math.round(r.width / cell));
    this.rows = Math.max(8, Math.round(r.height / cell));
    this.grid = {
      cols: this.cols,
      rows: this.rows,
      ux: (VIEW.x1 - VIEW.x0) / this.cols,
      uy: (VIEW.y1 - VIEW.y0) / this.rows,
    };
    // The head never moves, so its distances are worked out once here.
    this.headDist = new Float32Array(this.cols * this.rows).fill(Infinity);
    stamp(this.headDist, this.grid, HEAD);
    this.dist = new Float32Array(this.cols * this.rows);

    // Only the tentacles and eyes move. Everything outside the box they can
    // reach is drawn once onto a still layer; each frame just copies that
    // and repaints the box. The eyes' box sits inside the tentacles' columns.
    const g = this.grid;
    const col = (x) => Math.min(this.cols, Math.max(0, Math.floor((x - VIEW.x0) / g.ux)));
    const row = (y) => Math.min(this.rows, Math.max(0, Math.floor((y - VIEW.y0) / g.uy)));
    const pad = REACH + SWAY * (1 + FLAIL) + 0.5;
    const eyePad = EYE_R * EYE_WIDE + HALO + GAZE_MAX + 0.5;
    this.zone = {
      i0: col(10 - pad), i1: col(22 + pad) + 1, // tentacle columns
      j0: row(20 - pad), // tentacles run from here to the bottom
      e0: row(16.5 - eyePad), // eye rows: e0 up to j0
      ei0: col(13.5 - eyePad), ei1: col(18.5 + eyePad) + 1,
    };
    this.color = getComputedStyle(this).color;
    this.layer = document.createElement('canvas');
    this.layer.width = this.canvas.width;
    this.layer.height = this.canvas.height;
    const lctx = this.layer.getContext('2d');
    lctx.fillStyle = this.color || '#1E3BB3';
    lctx.beginPath();
    this.dots(lctx, this.headDist, (i, j) => !this.moves(i, j));
    lctx.fill();
    this.draw();
    this.kick();
  }

  kick() {
    if (!this.raf && this.visible && this.isConnected) this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  frame(t) {
    this.raf = 0;
    // full frame rate: each frame only redoes the tentacles and eyes
    const dt = this.last ? Math.min(0.05, (t - this.last) / 1000) : 0;
    this.last = t;
    const moving = !this.still.matches;
    const now = performance.now();
    const startled = now < this.wideUntil;

    // what the face wants to be right now
    const gaze = startled ? [0, 0] : this.target; // a fright makes it stare straight out
    const open = now < this.shutUntil ? 0 : startled ? 1 : this.hovered || this.focused ? SQUINT : 1;
    const size = startled ? EYE_WIDE : 1;

    // eases: eyelids shut fast and open a bit slower; with reduced motion, snap
    const toward = (rate) => (moving ? 1 - Math.exp(-dt * rate) : 1);
    if (moving) this.phase += dt * (2.4 + this.fright * 14);
    // the flail holds while startled, then dies away (none with reduced motion)
    if (!moving) this.fright = 0;
    else if (!startled) this.fright = this.fright < 0.01 ? 0 : this.fright * Math.exp(-dt * 3);
    this.gaze[0] += (gaze[0] - this.gaze[0]) * toward(startled ? 25 : 10);
    this.gaze[1] += (gaze[1] - this.gaze[1]) * toward(startled ? 25 : 10);
    this.open += (open - this.open) * toward(open < this.open ? 45 : 18);
    this.size += (size - this.size) * toward(startled ? 30 : 8);
    this.draw();

    const settling =
      Math.abs(gaze[0] - this.gaze[0]) + Math.abs(gaze[1] - this.gaze[1]) > 0.005 ||
      Math.abs(open - this.open) > 0.005 || Math.abs(size - this.size) > 0.005;
    if (moving || settling) this.kick();
    else this.last = 0;
  }

  // Is cell (i, j) in the box the tentacles and eyes can reach?
  moves(i, j) {
    const z = this.zone;
    if (j >= z.j0) return i >= z.i0 && i < z.i1;
    return j >= z.e0 && i >= z.ei0 && i < z.ei1;
  }

  // Adds a dot to the path for every cell `want` picks, sized by distance.
  dots(ctx, dist, want) {
    const { cols, rows } = this;
    const cw = this.canvas.width / cols, ch = this.canvas.height / rows;
    const dotMax = Math.min(cw, ch);
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const d = dist[j * cols + i];
        if (d >= HALO || !want(i, j)) continue;
        let tone = 1;
        if (d > 0) {
          const f = 1 - d / HALO;
          tone = f * f * 0.5;
        }
        if (tone < 0.05) continue;
        const r = ((0.12 + 0.88 * tone) * dotMax) / 2;
        const cx = (i + 0.5) * cw, cy = (j + 0.5) * ch;
        ctx.moveTo(cx + r, cy);
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
      }
    }
  }

  draw() {
    const { cols, grid, dist } = this;
    if (!cols) return;
    const { width: w, height: h } = this.canvas;
    const ctx = this.canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    // start from the head, then add the swaying tentacles and the eyes
    dist.set(this.headDist);
    const sway = SWAY * (1 + this.fright * FLAIL);
    ARMS.forEach((arm, k) => {
      stamp(dist, grid, arm.map(([x, y]) =>
        [x + Math.sin(this.phase + y * 0.45 + k * (0.7 + this.fright * 1.6)) * sway * ((y - 20) / 11), y]));
    });
    // open: a round dot; shut: a short flat dash
    const eyeR = (EYE_SHUT_R + (EYE_R - EYE_SHUT_R) * this.open) * this.size;
    const eyeW = (1 - this.open) * EYE_R * 0.85;
    for (const [x, y] of EYES) stampEye(dist, grid, x + this.gaze[0], y + this.gaze[1], eyeR, eyeW);

    ctx.drawImage(this.layer, 0, 0);
    ctx.fillStyle = this.color || '#1E3BB3';
    ctx.beginPath();
    this.dots(ctx, dist, (i, j) => this.moves(i, j));
    ctx.fill();
  }
}

customElements.define('squid-mark', SquidMark);
