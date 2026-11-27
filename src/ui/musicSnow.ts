const GLYPHS = ["♪", "♫", "♩", "♬"];
let COLOR = "#0d0d0d";
const SPAWN_EVERY_MS = 270;
const MAX_FALLING = 55;
const MAX_LANDED = 110;
const MIN_REST_MS = 2500;
const FADE_MS = 900;
const FADE_INTERVAL_MS = 240;
const FADE_INTERVAL_BUSY_MS = 90;
const BUCKET = 6;
const GRAVITY = 900;
const FRICTION = 5;

const STAFF_LINES = 5;
const STAFF_GAP = 18;
const STAFF_BOTTOM = 44;
let STAFF_COLOR = "#b9b5ad";
const HEAD_OFFSET = 0.12;

interface Note {
  glyph: string;
  size: number;
  x: number;
  y: number;
  speed: number;
  vy: number;
  response: number;
  swayIn: number;
  hold: number;
  upT: number;
  vx: number;
  swayAmp: number;
  swayOmega: number;
  phase: number;
  age: number;
  rotation: number;
  spin: number;
  dropSpeed: number;
  line: number;
  landedAt: number | null;
  fadeStart: number | null;
}

const UP_FACTOR = 3.4;
const SWAY_IN_S = 0.6;
const RIPPLE_S = 0.55;
const BURST_UP = 30;
const BURST_DOWN = 18;
const UP_ACCEL = 520;
const UP_RAMP_S = 0.6;
const DOWN_ACCEL = 650;
const TRAIL_SPEED = 260;

const rand = (min: number, max: number) => min + Math.random() * (max - min);

const SIZE_MIN = 14;
const SIZE_MAX = 58;
function noteSize(): number {
  const r = Math.random();
  if (r < 0.35) return rand(14, 26);
  if (r < 0.82) return rand(28, 44);
  return rand(46, 58);
}
const depth = (size: number) => (size - SIZE_MIN) / (SIZE_MAX - SIZE_MIN);
const noteSpeed = (size: number) => rand(90, 150) * (0.65 + 0.6 * depth(size));
const pick = <T>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

function span(x: number, size: number): [number, number] {
  const half = size * 0.22;
  return [Math.floor((x - half) / BUCKET), Math.floor((x + half) / BUCKET)];
}

const stackHeight = (n: Note) => n.size * 0.42;

const RISE_MS = 650;
const RISE_START_SPEED = 120;
const RISE_ACCEL = 2200;
const RISE_WARM = [201, 162, 39];
let INK = [13, 13, 13];

function syncSnowColors(): void {
  const cs = getComputedStyle(document.documentElement);
  COLOR = cs.getPropertyValue("--note-ink").trim() || COLOR;
  STAFF_COLOR = cs.getPropertyValue("--staff-line").trim() || STAFF_COLOR;
  if (/^#[0-9a-f]{6}$/i.test(COLOR)) INK = [1, 3, 5].map((i) => parseInt(COLOR.slice(i, i + 2), 16));
}
window.addEventListener("themechange", syncSnowColors);
const RISE_WARMTH = 0.7;

export interface MusicSnow {
  rise(): Promise<void>;
  setGravity(direction: "up" | "down"): void;
}

export function startMusicSnow(anchor: HTMLElement): MusicSnow | null {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  syncSnowColors();

  const canvas = document.createElement("canvas");
  canvas.className = "music-snow";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);
  const ctx = canvas.getContext("2d")!;

  let width = 0;
  let height = 0;
  let dprSeen = 0;
  const resize = () => {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w === width && h === height && dpr === dprSeen) return;
    width = w;
    height = h;
    dprSeen = dpr;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);

  const footer = document.querySelector<HTMLElement>(".site-footer");
  let groundCache = 0;
  let groundAt = -1;
  const groundY = (now = performance.now()) => {
    if (now - groundAt > 500) {
      groundCache = Math.min(height, footer ? footer.getBoundingClientRect().top : height);
      groundAt = now;
    }
    return groundCache;
  };
  const maxFalling = () => Math.round(Math.min(MAX_FALLING, Math.max(22, width / 30)));

  const falling: Note[] = [];
  const landed: Note[] = [];
  let gravity: 1 | -1 = 1;
  let seeded = false;
  let lastSpawn = 0;
  let lastFade = 0;
  let last = performance.now();

  const makeNote = (size: number, x: number, y: number, speed: number, vy: number): Note => ({
      glyph: pick(GLYPHS),
      size,
      x,
      y,
      speed,
      vy,
      response: rand(2.2, 3.6),
      swayIn: 1,
      hold: 0,
      upT: 10,
      vx: 0,
      swayAmp: rand(10, 30),
      swayOmega: rand(0.5, 1.2) * Math.PI * 2,
      phase: rand(0, Math.PI * 2),
      age: 0,
      rotation: rand(-0.35, 0.35),
      spin: rand(-0.5, 0.5),
      dropSpeed: 0,
      line: Math.floor(Math.random() * STAFF_LINES),
      landedAt: null,
      fadeStart: null,
  });

  const spawn = (ground: number) => {
    const size = noteSize();
    const speed = noteSpeed(size);
    falling.push(
      gravity === 1
        ? makeNote(size, rand(size, width - size), -4, speed, speed)
        : makeNote(size, rand(size, width - size), ground + size * 1.1, speed, -speed * UP_FACTOR * 0.6),
    );
  };

  const seed = (ground: number, now: number) => {
    const count = Math.max(18, Math.min(64, Math.round(width / 30)));
    for (let i = 0; i < count; i++) {
      const size = noteSize();
      const n = makeNote(size, rand(size, width - size), 0, noteSpeed(size), 0);
      n.y = restBase(ground, n) - 2;
      n.spin = 0;
      n.landedAt = now + rand(0, 4000);
      landed.push(n);
    }
    const airCount = Math.round(maxFalling() * 0.6);
    for (let i = 0; i < airCount; i++) {
      const size = noteSize();
      const speed = noteSpeed(size);
      const n = makeNote(size, rand(size, width - size), rand(-20, ground - STAFF_BOTTOM - STAFF_LINES * STAFF_GAP - 30), speed, speed);
      n.age = rand(0, 10);
      falling.push(n);
    }
  };

  const FONT = '"Segoe UI Symbol", "Apple Symbols", "Noto Music", sans-serif';
  const sprites = new Map<string, { c: HTMLCanvasElement; w: number; h: number; ax: number; ay: number }>();
  const sprite = (glyph: string, size: number, color: string) => {
    const s = Math.round(size);
    const key = `${glyph}|${s}|${color}|${dprSeen}`;
    let sp = sprites.get(key);
    if (sp) return sp;
    const pad = Math.ceil(s * 0.35);
    const w = Math.ceil(s * 1.3) + pad * 2;
    const h = Math.ceil(s * 1.45) + pad;
    const c = document.createElement("canvas");
    c.width = Math.ceil(w * dprSeen);
    c.height = Math.ceil(h * dprSeen);
    const x = c.getContext("2d")!;
    x.scale(dprSeen, dprSeen);
    x.fillStyle = color;
    x.font = `${s}px ${FONT}`;
    x.textAlign = "center";
    x.textBaseline = "bottom";
    x.fillText(glyph, w / 2, h - pad);
    sp = { c, w, h, ax: w / 2, ay: h - pad };
    sprites.set(key, sp);
    return sp;
  };
  const draw = (n: Note, alpha: number, color: string = COLOR) => {
    ctx.save();
    ctx.globalAlpha = alpha * (0.5 + 0.5 * depth(n.size));
    ctx.translate(n.x, n.y);
    ctx.rotate(n.rotation);
    if (color === COLOR) {
      const sp = sprite(n.glyph, n.size, color);
      ctx.drawImage(sp.c, -sp.ax, -sp.ay, sp.w, sp.h);
    } else {
      ctx.fillStyle = color;
      ctx.font = `${n.size}px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(n.glyph, 0, 0);
    }
    ctx.restore();
  };

  const heights = Array.from({ length: STAFF_LINES }, () => new Map<number, number>());
  const surfaceAt = (line: number, a: number, b: number) => {
    let h = 0;
    for (let k = a; k <= b; k++) h = Math.max(h, heights[line].get(k) ?? 0);
    return h;
  };
  const raise = (line: number, a: number, b: number, top: number) => {
    for (let k = a; k <= b; k++) heights[line].set(k, Math.max(heights[line].get(k) ?? 0, top));
  };

  const staffY = (ground: number, line: number) => ground - STAFF_BOTTOM - line * STAFF_GAP;
  const restBase = (ground: number, n: Note) => staffY(ground, n.line) + n.size * HEAD_OFFSET;

  const drawStaff = (ground: number) => {
    ctx.save();
    ctx.strokeStyle = STAFF_COLOR;
    ctx.lineWidth = 1.5;
    for (let line = 0; line < STAFF_LINES; line++) {
      const y = Math.round(staffY(ground, line)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    ctx.restore();
  };

  const rippleDelay = (x: number) => (Math.abs(x - width / 2) / (width / 2)) * RIPPLE_S + rand(0, 0.06);

  let leaveStart: number | null = null;
  let leaveDone: (() => void) | null = null;
  let stopped = false;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    window.removeEventListener("resize", resize);
    canvas.remove();
  };

  const drawLeaving = (now: number, dt: number, ground: number) => {
    const p = Math.min(1, (now - leaveStart!) / RISE_MS);
    const fade = 1 - p * p;
    const w = RISE_WARMTH * Math.min(1, p * 1.6);
    const warm = `rgb(${INK.map((c, i) => Math.round(c + (RISE_WARM[i] - c) * w)).join(", ")})`;
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(0, -70 * p * p);
    drawStaff(ground);
    ctx.restore();
    for (const n of [...landed, ...falling]) {
      n.dropSpeed += RISE_ACCEL * dt;
      n.y -= (RISE_START_SPEED + n.dropSpeed) * dt;
      n.rotation += n.spin * dt;
      draw(n, fade, warm);
    }
    if (p >= 1) {
      stop();
      leaveDone?.();
    }
  };

  const frame = (now: number) => {
    if (stopped) return;
    if (!anchor.isConnected) {
      stop();
      return;
    }
    resize();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const ground = groundY();
    const friction = Math.exp(-FRICTION * dt);

    if (leaveStart !== null) {
      drawLeaving(now, dt, ground);
      if (!stopped) requestAnimationFrame(frame);
      return;
    }

    if (!seeded && width > 0) {
      seed(ground, now);
      seeded = true;
    }

    const spawnEvery = gravity === 1 ? SPAWN_EVERY_MS : SPAWN_EVERY_MS * 0.5;
    const maxAir = gravity === 1 ? maxFalling() : maxFalling() * 1.5;
    if (now - lastSpawn > spawnEvery && falling.length < maxAir) {
      spawn(ground);
      lastSpawn = now;
    }

    const interval = landed.length > MAX_LANDED * 0.6 ? FADE_INTERVAL_BUSY_MS : FADE_INTERVAL_MS;
    if (now - lastFade > interval) {
      const next =
        landed.find((n) => n.fadeStart === null && now - n.landedAt! > MIN_REST_MS) ??
        (landed.length > MAX_LANDED ? landed.find((n) => n.fadeStart === null) : undefined);
      if (next) {
        next.fadeStart = now;
        lastFade = now;
      }
    }

    for (let i = landed.length - 1; i >= 0; i--) {
      const f = landed[i].fadeStart;
      if (f !== null && now - f > FADE_MS) landed.splice(i, 1);
    }

    heights.forEach((h) => h.clear());
    for (const n of landed) {
      n.x += n.vx * dt;
      n.vx *= friction;
      n.rotation += n.spin * dt;
      n.spin *= friction;

      const [a, b] = span(n.x, n.size);
      const base = restBase(ground, n);
      const restY = base - surfaceAt(n.line, a, b);
      if (n.y < restY - 0.5) {
        n.dropSpeed += GRAVITY * dt;
        n.y = Math.min(restY, n.y + n.dropSpeed * dt);
      } else {
        n.y = restY;
        n.dropSpeed = 0;
      }
      raise(n.line, a, b, base - n.y + stackHeight(n));
    }

    ctx.clearRect(0, 0, width, height);
    drawStaff(ground);

    for (let i = falling.length - 1; i >= 0; i--) {
      const n = falling[i];
      n.age += dt;
      if (n.hold > 0) {
        n.hold -= dt;
        n.rotation += rand(-0.05, 0.05);
        if (n.hold <= 0) {
          n.upT = 0;
          n.spin = rand(-1.2, 1.2);
        }
        continue;
      }
      if (gravity === 1) {
        if (n.vy < n.speed) {
          const near = Math.min(1, Math.max(0, (n.speed - n.vy) / 120));
          n.vy = Math.min(n.speed, n.vy + DOWN_ACCEL * Math.max(0.1, near) * dt);
        } else {
          n.vy += (n.speed - n.vy) * (1 - Math.exp(-n.response * dt));
        }
      } else {
        n.upT += dt;
        const r = Math.min(1, n.upT / UP_RAMP_S);
        const target = -n.speed * UP_FACTOR;
        const near = Math.min(1, Math.max(0, (n.vy - target) / 140));
        const accel = UP_ACCEL * r * r * (3 - 2 * r) * Math.max(0.08, near);
        n.vy = Math.max(target, n.vy - accel * dt);
      }
      n.swayIn = Math.min(1, n.swayIn + dt / SWAY_IN_S);
      n.vx = n.swayIn * n.swayAmp * n.swayOmega * Math.cos(n.swayOmega * n.age + n.phase);
      const prevY = n.y;
      n.x += n.vx * dt;
      n.y += n.vy * dt;
      n.rotation += n.spin * dt;

      if ((n.vy < 0 && n.y < -n.size * 1.2) || n.y > ground + n.size * 1.5) {
        falling.splice(i, 1);
        continue;
      }
      if (gravity !== 1 || n.vy <= 0) continue;

      const [a, b] = span(n.x, n.size);
      const base = restBase(ground, n);
      const restY = base - surfaceAt(n.line, a, b);
      if (n.y >= restY && prevY <= base + 1) {
        n.y = restY;
        n.landedAt = now;
        falling.splice(i, 1);
        landed.push(n);
        raise(n.line, a, b, base - n.y + stackHeight(n));
      }
    }

    for (const n of landed) {
      const alpha = n.fadeStart === null ? 1 : Math.max(0, 1 - (now - n.fadeStart) / FADE_MS);
      draw(n, alpha);
    }
    for (const n of falling) {
      const speed = Math.abs(n.vy);
      if (speed > TRAIL_SPEED) {
        const k = Math.min(1, (speed - TRAIL_SPEED) / 500);
        const y0 = n.y;
        for (let g = 3; g >= 1; g--) {
          n.y = y0 - n.vy * 0.028 * g;
          draw(n, 0.3 * k * (1 - g / 4));
        }
        n.y = y0;
      }
      draw(n, 1);
    }

    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  return {
    rise: () => {
      if (stopped) return Promise.resolve();
      if (leaveStart === null) {
        leaveStart = performance.now();
        for (const n of [...landed, ...falling]) n.dropSpeed = 0;
      }
      return new Promise<void>((resolve) => {
        leaveDone = resolve;
        window.setTimeout(resolve, RISE_MS + 300);
      });
    },
    setGravity: (direction) => {
      const g = direction === "up" ? -1 : 1;
      if (stopped || leaveStart !== null || g === gravity) return;
      gravity = g;
      const now = performance.now();
      lastSpawn = now;
      const ground = groundY();

      if (g === 1) {
        for (const n of falling) n.hold = 0;
        for (let i = 0; i < BURST_DOWN; i++) {
          const size = noteSize();
          const speed = noteSpeed(size);
          falling.push(makeNote(size, rand(size, width - size), -rand(4, 160), speed, speed * 1.6));
        }
        return;
      }

      for (let i = landed.length - 1; i >= 0; i--) {
        const n = landed[i];
        if (n.fadeStart !== null) continue;
        landed.splice(i, 1);
        n.landedAt = null;
        n.vy = 0;
        n.age = 0;
        n.swayIn = 0;
        n.hold = rippleDelay(n.x);
        n.response = rand(3.5, 5.5);
        falling.push(n);
      }
      for (const n of falling) {
        if (n.landedAt !== null || n.hold > 0) continue;
        n.hold = rippleDelay(n.x) * 0.6;
        n.response = rand(3.5, 5.5);
      }
      for (let i = 0; i < BURST_UP; i++) {
        const size = noteSize();
        const n = makeNote(size, rand(size, width - size), ground + size * rand(1.1, 1.4), noteSpeed(size), 0);
        n.hold = rippleDelay(n.x);
        n.swayIn = 0;
        n.response = rand(3.5, 5.5);
        falling.push(n);
      }
    },
  };
}
