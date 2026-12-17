// <squid-mark>: the squid as a 3D model, drawn in ASCII, like donut.c.
//
// The model is built from the logo (squid.svg / favicon.svg, viewBox
// "0 1 32 32"): the pointy arch is spun round its middle into a bullet-shaped
// head, closed flat at the bottom, with the two eyes on the front and the
// three squiggles hanging off the flat bit as tubes. Seen straight on, it's
// the logo.
//
// Every frame the surface is sampled as points, turned, projected onto a
// grid of characters and z-buffered. Shading is ink on paper: the side that
// faces the light gets light marks (. , :), the side in shadow and the
// outline get dense ones (# %). Eyes are @.
//
// It turns to face the pointer, the tentacles sway, and you can drag it to
// spin it. It spins in when the page opens. With prefers-reduced-motion
// there's no spin-in, sway or drift, and it turns without easing.
//
// Usage: <squid-mark></squid-mark>, sized with CSS (keep it 3:4).
// Rows follow the height (about 11 px type, 40 to 72 rows); rows="60" fixes it.

const VIEW = { x0: 4, x1: 28, y0: 1, y1: 33 }; // grid units shown by the element
const PIVOT_Y = 17; // the squid turns round the vertical line x = 16 through here
const CAMERA = 70; // distance from the pivot to the eye, for a little perspective
const STEP = 0.14; // spacing of surface samples, in grid units
const RAMP = '.,:;=+*#%'; // ink: lit to shadow
const LIGHT = norm([-0.45, -0.6, 0.65]); // towards the light: left, up (y is down), front
const FILL = norm([0.3, 1, 0.4]); // light bounced up off the paper, so the underside isn't a black slab
const SWAY = 0.9; // tentacle sway at the tips
const YAW_MAX = 1.0; // how far it turns towards the pointer, radians
const PITCH_MAX = 0.22;

function norm(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

// Head profile, the right half of the arch as (radius, y):
// C20 7 23 12 23 20 from the tip at (16, 3), so radius = x - 16.
const P = [[0, 3], [4, 7], [7, 12], [7, 20]];

function profile(t) {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  const r = a * P[0][0] + b * P[1][0] + c * P[2][0] + d * P[3][0];
  const y = a * P[0][1] + b * P[1][1] + c * P[2][1] + d * P[3][1];
  const dr = 3 * (u * u * (P[1][0] - P[0][0]) + 2 * u * t * (P[2][0] - P[1][0]) + t * t * (P[3][0] - P[2][0]));
  const dy = 3 * (u * u * (P[1][1] - P[0][1]) + 2 * u * t * (P[2][1] - P[1][1]) + t * t * (P[3][1] - P[2][1]));
  return { r, y, dr, dy };
}

// The head never changes shape, so its points are made once:
// [x, y, z, nx, ny, nz, eye] in model space (x = 0 is the middle, z towards you).
const HEAD = (() => {
  const pts = [];
  // eyes sit on the surface at y 16.5, 2.5 either side of the middle
  let eyeR = 7;
  for (let t = 0; t <= 1; t += 0.001) {
    const p = profile(t);
    if (p.y >= 16.5) { eyeR = p.r; break; }
  }
  const ez = Math.sqrt(eyeR * eyeR - 2.5 * 2.5);
  const eyes = [[-2.5, 16.5, ez], [2.5, 16.5, ez]];
  const EYE = 1.1;

  const n = 160;
  for (let i = 0; i <= n; i++) {
    const p = profile(i / n);
    const nl = Math.hypot(p.dr, p.dy) || 1;
    const nr = p.dy / nl, ny = -p.dr / nl;
    const ring = Math.max(6, Math.ceil((2 * Math.PI * p.r) / STEP));
    for (let k = 0; k < ring; k++) {
      const th = (k / ring) * Math.PI * 2;
      const c = Math.cos(th), s = Math.sin(th);
      const x = p.r * c, z = p.r * s;
      let eye = 0;
      for (const e of eyes) if (Math.hypot(x - e[0], p.y - e[1], z - e[2]) < EYE) eye = 1;
      pts.push([x, p.y, z, nr * c, ny, nr * s, eye]);
    }
  }
  // the flat bottom
  for (let rr = 0; rr <= 7; rr += STEP) {
    const ring = Math.max(1, Math.ceil((2 * Math.PI * rr) / STEP));
    for (let k = 0; k < ring; k++) {
      const th = (k / ring) * Math.PI * 2;
      pts.push([rr * Math.cos(th), 20, rr * Math.sin(th), 0, 1, 0, 0]);
    }
  }
  return pts;
})();

// Where the three tentacles leave the head: the logo has them at x 12, 16
// and 20 (so -4, 0, 4 here). The middle one sits a little further back so
// they spread out when the squid turns.
const ARMS = [
  { x: -4, z: 1.3, len: 10 },
  { x: 0, z: -1.2, len: 11 },
  { x: 4, z: 1.3, len: 10 },
];

class SquidMark extends HTMLElement {
  connectedCallback() {
    if (!this.pre) {
      this.pre = document.createElement('pre');
      this.pre.setAttribute('aria-hidden', 'true');
      this.appendChild(this.pre);
    }
    if (!this.hasAttribute('role')) this.setAttribute('role', 'img');
    if (!this.hasAttribute('aria-label')) this.setAttribute('aria-label', 'a 3d squid drawn in ascii, turning to watch the pointer');

    this.still = matchMedia('(prefers-reduced-motion: reduce)');
    this.phase = 0;
    this.time = 0;
    this.yaw = this.still.matches ? 0 : -Math.PI * 2; // spins in from one turn round
    this.pitch = 0;
    this.target = [0, 0];
    this.spin = 0; // extra yaw from dragging
    this.spinVel = 0;
    this.drag = null;
    this.last = 0;
    this.visible = true;
    this.cols = 0;
    this.rows = 0;

    this.onPointer = (e) => this.aim(e.clientX, e.clientY);
    this.onLeave = () => { this.target = [0, 0]; this.kick(); };
    this.onMotionPref = () => this.kick();
    this.onDown = (e) => {
      this.drag = { x: e.clientX, t: performance.now() };
      this.spinVel = 0;
      this.setPointerCapture(e.pointerId);
      this.classList.add('dragging');
    };
    this.onMove = (e) => {
      if (!this.drag) return;
      const now = performance.now();
      const dx = e.clientX - this.drag.x;
      const w = this.getBoundingClientRect().width || 300;
      const turn = (dx / w) * Math.PI * 1.5;
      this.spin += turn;
      const dt = Math.max(1, now - this.drag.t) / 1000;
      this.spinVel = this.spinVel * 0.5 + (turn / dt) * 0.5;
      this.drag = { x: e.clientX, t: now };
      this.kick();
    };
    this.onUp = () => {
      if (!this.drag) return;
      if (performance.now() - this.drag.t > 80) this.spinVel = 0; // held still before letting go
      this.drag = null;
      this.classList.remove('dragging');
      this.kick();
    };

    window.addEventListener('pointermove', this.onPointer, { passive: true });
    document.documentElement.addEventListener('pointerleave', this.onLeave);
    window.addEventListener('blur', this.onLeave);
    this.addEventListener('pointerdown', this.onDown);
    this.addEventListener('pointermove', this.onMove);
    this.addEventListener('pointerup', this.onUp);
    this.addEventListener('pointercancel', this.onUp);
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
    document.documentElement.removeEventListener('pointerleave', this.onLeave);
    window.removeEventListener('blur', this.onLeave);
    this.removeEventListener('pointerdown', this.onDown);
    this.removeEventListener('pointermove', this.onMove);
    this.removeEventListener('pointerup', this.onUp);
    this.removeEventListener('pointercancel', this.onUp);
    this.still.removeEventListener('change', this.onMotionPref);
    this.ro.disconnect();
    this.io.disconnect();
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  aim(x, y) {
    if (this.drag) return;
    const r = this.getBoundingClientRect();
    if (!r.width) return;
    // turn towards the pointer, more the further away it is
    const dx = (x - (r.left + r.width / 2)) / Math.max(r.width, innerWidth / 2);
    const dy = (y - (r.top + r.height * 0.45)) / Math.max(r.height, innerHeight / 2);
    const clamp = (v) => Math.max(-1, Math.min(1, v));
    this.target = [clamp(dx * 1.6) * YAW_MAX, clamp(dy * 1.6) * PITCH_MAX];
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
    this.chars = new Array(this.rows * this.cols);
    this.depth = new Float32Array(this.rows * this.cols);
    this.draw();
    this.kick();
  }

  kick() {
    if (!this.raf && this.visible) this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  frame(t) {
    this.raf = 0;
    // ~30 fps is plenty for a lazy squid
    if (this.last && t - this.last < 30) { this.kick(); return; }
    const dt = this.last ? Math.min(0.1, (t - this.last) / 1000) : 0;
    this.last = t;
    const moving = !this.still.matches;

    if (moving) {
      this.phase += dt * 2.4;
      this.time += dt;
    }

    // dragging spins it; let go and it coasts, then settles back to face you
    if (!this.drag) {
      if (Math.abs(this.spinVel) > 0.3 && moving) {
        this.spin += this.spinVel * dt;
        this.spinVel *= Math.exp(-dt * 2.2);
      } else {
        this.spinVel = 0;
        const home = Math.round(this.spin / (Math.PI * 2)) * Math.PI * 2;
        this.spin += (home - this.spin) * (moving ? 1 - Math.exp(-dt * 3) : 1);
      }
    }

    // a slow look about when nothing's happening, so it reads as 3D
    const drift = moving ? Math.sin(this.time * 0.5) * 0.18 : 0;
    const ease = moving ? 1 - Math.exp(-dt * 4) : 1;
    this.yaw += (this.target[0] + drift - this.yaw) * ease;
    this.pitch += (this.target[1] - this.pitch) * ease;
    this.draw();

    const settling =
      Math.abs(this.target[0] + drift - this.yaw) + Math.abs(this.target[1] - this.pitch) > 0.002 ||
      Math.abs(this.spin - Math.round(this.spin / (Math.PI * 2)) * Math.PI * 2) > 0.002 ||
      this.drag;
    if (moving || settling) this.kick();
    else this.last = 0;
  }

  draw() {
    const { cols, rows, chars, depth } = this;
    if (!cols) return;
    chars.fill(' ');
    depth.fill(-Infinity);

    const yaw = this.yaw + this.spin;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);

    // a cell is `aspect` times as wide as it is tall; centre the slice
    const uy = (VIEW.y1 - VIEW.y0) / rows;
    const ux = this.aspect * uy;
    const left = 16 - (cols * ux) / 2;

    const plot = (x, y, z, nx, ny, nz, eye) => {
      // turn: yaw round the vertical, then pitch round the horizontal
      y -= PIVOT_Y;
      const x1 = x * cy + z * sy;
      const z1 = -x * sy + z * cy;
      const y2 = y * cp - z1 * sp;
      const z2 = y * sp + z1 * cp;
      const nx1 = nx * cy + nz * sy;
      const nz1 = -nx * sy + nz * cy;
      const ny2 = ny * cp - nz1 * sp;
      const nz2 = ny * sp + nz1 * cp;
      if (nz2 < 0.02) return; // facing away, or edge on

      const f = CAMERA / (CAMERA - z2);
      const i = Math.floor((16 + x1 * f - left) / ux);
      const j = Math.floor((PIVOT_Y + y2 * f - VIEW.y0) / uy);
      if (i < 0 || i >= cols || j < 0 || j >= rows) return;
      const k = j * cols + i;
      if (z2 <= depth[k]) return;
      depth[k] = z2;

      if (eye) { chars[k] = '@'; return; }
      const lit = Math.min(1,
        Math.max(0, nx1 * LIGHT[0] + ny2 * LIGHT[1] + nz2 * LIGHT[2]) +
        0.35 * Math.max(0, nx1 * FILL[0] + ny2 * FILL[1] + nz2 * FILL[2]));
      // darker where the surface turns away, so the outline holds on the lit side too
      const rim = (1 - nz2) ** 3;
      const ink = Math.max(1 - (0.12 + 0.88 * lit), rim);
      chars[k] = RAMP[Math.min(RAMP.length - 1, Math.floor(ink * RAMP.length))];
    };

    for (const p of HEAD) plot(p[0], p[1], p[2], p[3], p[4], p[5], p[6]);

    // tentacles: tubes along a squiggle that sways, thinner towards the tip
    ARMS.forEach((arm, a) => {
      const n = Math.ceil(arm.len / STEP);
      const centre = (s) => {
        const y = 20 + s * arm.len;
        return [
          arm.x - Math.sin(Math.PI * 2 * s) + Math.sin(this.phase + y * 0.45 + a * 0.7) * SWAY * s,
          y,
          arm.z + Math.cos(this.phase * 0.8 + y * 0.4 + a) * 0.6 * s,
        ];
      };
      for (let m = 0; m <= n; m++) {
        const s = m / n;
        const c = centre(s);
        const c2 = centre(Math.min(1, s + 0.01));
        const c0 = centre(Math.max(0, s - 0.01));
        const tx = c2[0] - c0[0], ty = c2[1] - c0[1], tz = c2[2] - c0[2];
        // a frame round the tangent: a = tangent x z-axis, b = tangent x a
        let ax = ty, ay = -tx;
        const az = 0;
        const al = Math.hypot(ax, ay) || 1;
        ax /= al; ay /= al;
        let bx = ty * az - tz * ay, by = tz * ax - tx * az, bz = tx * ay - ty * ax;
        const bl = Math.hypot(bx, by, bz) || 1;
        bx /= bl; by /= bl; bz /= bl;

        const rad = 0.85 * (1 - 0.45 * s) * Math.min(1, (1 - s) / 0.05 + 0.15);
        const ring = Math.max(6, Math.ceil((2 * Math.PI * rad) / STEP));
        for (let q = 0; q < ring; q++) {
          const ph = (q / ring) * Math.PI * 2;
          const co = Math.cos(ph), si = Math.sin(ph);
          const nx = co * ax + si * bx, ny = co * ay + si * by, nz = co * az + si * bz;
          plot(c[0] + nx * rad, c[1] + ny * rad, c[2] + nz * rad, nx, ny, nz, 0);
        }
      }
    });

    let text = '';
    for (let j = 0; j < rows; j++) {
      text += chars.slice(j * cols, (j + 1) * cols).join('') + '\n';
    }
    this.pre.textContent = text;
  }
}

customElements.define('squid-mark', SquidMark);
