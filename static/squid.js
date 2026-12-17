// <squid-mark>: the squid, drawn in ASCII. The same soft-edged ink as the old
// halftone dots, but each dot is now a character picked by how dark it is.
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
// Rows follow the height (about 11 px type, 40 to 72 rows). Optional
// attribute: rows="60" to fix it.

const VIEW = { x0: 4, x1: 28, y0: 1, y1: 33 }; // grid units shown by the element
const HALF_STROKE = 0.85; // half the line width, in grid units
const EYE_R = 1.35;
const EYES = [[13.5, 16.5], [18.5, 16.5]];
const EYE_MID = [16, 16.5];
const GAZE_MAX = 0.9; // how far the eyes can move, in grid units
const HALO = 1.4; // how far the soft fade reaches past the lines
const SWAY = 0.9; // tentacle sway at the tips, in grid units
const REACH = HALF_STROKE + HALO; // past this distance from a line, no character
const RAMP = ' .:-=+*#%@'; // light to dark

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

// A polyline plus its bounding box grown by REACH, so far-away dots skip it.
function line(pts) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  return { pts, x0: x0 - REACH, y0: y0 - REACH, x1: x1 + REACH, y1: y1 + REACH };
}

const HEAD_LINE = line(HEAD);

function segDist(px, py, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0], ay = pts[i][1];
    const dx = pts[i + 1][0] - ax, dy = pts[i + 1][1] - ay;
    const len = dx * dx + dy * dy;
    let t = len ? ((px - ax) * dx + (py - ay) * dy) / len : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = ax + t * dx - px, ey = ay + t * dy - py;
    const d = ex * ex + ey * ey;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

class SquidMark extends HTMLElement {
  connectedCallback() {
    if (!this.pre) {
      this.pre = document.createElement('pre');
      this.pre.setAttribute('aria-hidden', 'true');
      this.appendChild(this.pre);
    }
    if (!this.hasAttribute('role')) this.setAttribute('role', 'img');
    if (!this.hasAttribute('aria-label')) this.setAttribute('aria-label', 'a squid drawn in ascii');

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
    // the character width is only right once the web font is in
    document.fonts?.ready.then(() => this.resize());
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
    if (!r.height) return;
    const rows = Number(this.getAttribute('rows')) || Math.max(40, Math.min(72, Math.round(r.height / 11)));
    const size = r.height / rows;
    this.pre.style.fontSize = `${size}px`;
    // measure one character of the mono face at this size
    const probe = document.createElement('span');
    probe.textContent = 'M'.repeat(40);
    this.pre.textContent = '';
    this.pre.appendChild(probe);
    const advance = probe.getBoundingClientRect().width / 40 || size * 0.6;
    this.rows = rows;
    this.cols = Math.max(8, Math.floor(r.width / advance));
    this.aspect = advance / size; // cell width over cell height
    this.draw();
    this.kick();
  }

  kick() {
    if (!this.raf && this.visible) this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  frame(t) {
    this.raf = 0;
    // ~20 fps: the text is laid out again every frame, and a lazy squid doesn't need more
    if (this.last && t - this.last < 50) { this.kick(); return; }
    const dt = this.last ? Math.min(0.1, (t - this.last) / 1000) : 0;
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

  draw() {
    const { cols, rows } = this;
    if (!cols) return;

    const lines = [HEAD_LINE];
    ARMS.forEach((arm, k) => {
      lines.push(line(arm.map(([x, y]) =>
        [x + Math.sin(this.phase + y * 0.45 + k * 0.7) * SWAY * ((y - 20) / 11), y])));
    });
    const eyes = EYES.map(([x, y]) => [x + this.gaze[0], y + this.gaze[1]]);

    // A cell is `aspect` times as wide as it is tall, so a column covers
    // fewer grid units than a row; the slice is centred left to right.
    const uy = (VIEW.y1 - VIEW.y0) / rows;
    const ux = this.aspect * uy;
    const left = (VIEW.x0 + VIEW.x1) / 2 - (cols * ux) / 2;

    let text = '';
    for (let j = 0; j < rows; j++) {
      const y = VIEW.y0 + (j + 0.5) * uy;
      for (let i = 0; i < cols; i++) {
        const x = left + (i + 0.5) * ux;

        let d = Infinity;
        for (const l of lines) {
          if (x < l.x0 || x > l.x1 || y < l.y0 || y > l.y1) continue;
          d = Math.min(d, segDist(x, y, l.pts) - HALF_STROKE);
        }
        for (const [ex, ey] of eyes) d = Math.min(d, Math.hypot(x - ex, y - ey) - EYE_R);

        let tone = 0;
        if (d <= 0) tone = 1;
        else if (d < HALO) {
          const f = 1 - d / HALO;
          tone = f * f * 0.5;
        }
        text += RAMP[Math.min(RAMP.length - 1, Math.round(tone * (RAMP.length - 1)))];
      }
      text += '\n';
    }
    this.pre.textContent = text;
  }
}

customElements.define('squid-mark', SquidMark);
