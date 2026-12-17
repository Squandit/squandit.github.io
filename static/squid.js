// <squid-mark>: the squid, drawn as halftone dots on a canvas.
//
// The shape lives on a 32-unit grid (the same paths as squid.svg and
// favicon.svg, viewBox "0 1 32 32"), so the logo and the live squid always
// match. The element shows the slice x 4..28, y 1..33 (3:4, portrait), which
// is the squid plus its dot halo with no dead space at the sides.
//
// Tentacles sway, eyes follow the pointer. With prefers-reduced-motion the
// sway stops and the eyes jump instead of easing.
//
// Usage: <squid-mark></squid-mark>, sized with CSS (keep it 3:4).
// Optional attribute: cell="6" (CSS px per dot; smaller = finer halftone).

const VIEW = { x0: 4, x1: 28, y0: 1, y1: 33 }; // grid units shown by the element
const HALF_STROKE = 0.85; // half the line width, in grid units
const EYE_R = 1.35;
const EYES = [[13.5, 16.5], [18.5, 16.5]];
const EYE_MID = [16, 16.5];
const GAZE_MAX = 0.9; // how far the eyes can move, in grid units
const HALO = 1.8; // how far the soft dot fade reaches past the lines
const SWAY = 0.9; // tentacle sway at the tips, in grid units
const REACH = HALF_STROKE + HALO; // past this distance from a line, no dot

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

// Same for a round dot (the eyes).
function stampDot(dist, g, cx, cy, r) {
  const { cols, rows, ux, uy } = g;
  const i0 = Math.max(0, Math.floor((cx - r - HALO - VIEW.x0) / ux));
  const i1 = Math.min(cols - 1, Math.ceil((cx + r + HALO - VIEW.x0) / ux));
  const j0 = Math.max(0, Math.floor((cy - r - HALO - VIEW.y0) / uy));
  const j1 = Math.min(rows - 1, Math.ceil((cy + r + HALO - VIEW.y0) / uy));
  for (let j = j0; j <= j1; j++) {
    const py = VIEW.y0 + (j + 0.5) * uy;
    for (let i = i0; i <= i1; i++) {
      const px = VIEW.x0 + (i + 0.5) * ux;
      const d = Math.hypot(px - cx, py - cy) - r;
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

    this.onPointer = (e) => this.aim(e.clientX, e.clientY);
    this.onLeave = () => { this.target = [0, 0]; this.kick(); };
    this.onMotionPref = () => this.kick();
    window.addEventListener('pointermove', this.onPointer, { passive: true });
    window.addEventListener('pointerdown', this.onPointer, { passive: true });
    document.documentElement.addEventListener('pointerleave', this.onLeave);
    window.addEventListener('blur', this.onLeave);
    this.still.addEventListener('change', this.onMotionPref);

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
    window.removeEventListener('pointerdown', this.onPointer);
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
    const pad = REACH + SWAY + 0.5;
    const eyePad = EYE_R + HALO + GAZE_MAX + 0.5;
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
    if (!this.raf && this.visible) this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  frame(t) {
    this.raf = 0;
    // full frame rate: each frame only redoes the tentacles and eyes
    const dt = this.last ? Math.min(0.05, (t - this.last) / 1000) : 0;
    this.last = t;
    const moving = !this.still.matches;

    if (moving) this.phase += dt * 2.4;
    const ease = moving ? 1 - Math.exp(-dt * 10) : 1;
    this.gaze[0] += (this.target[0] - this.gaze[0]) * ease;
    this.gaze[1] += (this.target[1] - this.gaze[1]) * ease;
    this.draw();

    const settling = Math.abs(this.target[0] - this.gaze[0]) + Math.abs(this.target[1] - this.gaze[1]) > 0.005;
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
    ARMS.forEach((arm, k) => {
      stamp(dist, grid, arm.map(([x, y]) =>
        [x + Math.sin(this.phase + y * 0.45 + k * 0.7) * SWAY * ((y - 20) / 11), y]));
    });
    for (const [x, y] of EYES) stampDot(dist, grid, x + this.gaze[0], y + this.gaze[1], EYE_R);

    ctx.drawImage(this.layer, 0, 0);
    ctx.fillStyle = this.color || '#1E3BB3';
    ctx.beginPath();
    this.dots(ctx, dist, (i, j) => this.moves(i, j));
    ctx.fill();
  }
}

customElements.define('squid-mark', SquidMark);
