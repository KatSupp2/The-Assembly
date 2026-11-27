import { CHAIR, cssVar, MAP_LAYOUT, METRES_PER_PX, SEAT_COLORS, SEAT_WORLD, STAGE_RADIUS_M, seatWorld, type SeatWorld } from "./seatMap.js";

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface Pose {
  pos: Vec3;
  target: Vec3;
  up: Vec3;
  flat: number;
}

export interface SeatPovOptions {
  isTaken(seatId: string): boolean;
  isSelected(seatId: string): boolean;
  mapFrame?(): { ox: number; oy: number; s: number } | null;
}

export interface SeatPov {
  overhead(): void;
  flyToSeat(seatId: string): Promise<void>;
  flyToOverhead(): Promise<void>;
  showSeat(seatId: string): void;
  redraw(): void;
  readonly moving: boolean;
}

const RAKE = 0.35;
const EYE = 1.15;
const STAGE_H = 1.0;
const SEAT_BOTTOM = 0.42;
const SEAT_TOP = 1.0;
const FOV = (52 * Math.PI) / 180;
const FLY_DOWN_MS = 1800;
const FLY_UP_MS = 1200;
const STAGE_LOOK: Vec3 = { x: 0, y: 2.0, z: 0.9 };

type Instrument = "violin" | "viola" | "cello";
const QUARTET: { x: number; z: number; instrument: Instrument }[] = [
  { x: -0.55, z: 0.95, instrument: "violin" },
  { x: 0.55, z: 0.95, instrument: "viola" },
  { x: -1.65, z: 1.3, instrument: "violin" },
  { x: 1.65, z: 1.3, instrument: "cello" },
];
const HALL_CENTRE_Z = 10.2;

const C = {
  bgTop: "#ffffff",
  bgBottom: "#f1efea",
  wall: "#161616",
  stageFace: "#2a2a2a",
  stageTop: "#1f1e1c",
  gold: "#c9a227",
  performer: "#0d0d0d",
  rowLine: "#e4e0d8",
  seat: { front: "#0d0d0d", middle: "#5c5a56", rear: "#a9a59c" } as Record<string, string>,
  taken: "#e7e4de",
  selected: "#c9a227",
  mapStage: "#0d0d0d",
  mapLabel: "#6e6c68",
};

function mixColor(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((c, i) => Math.round(c + (pb[i] - c) * t)).join(", ")})`;
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
const sub = (a: Vec3, b: Vec3) => v(a.x - b.x, a.y - b.y, a.z - b.z);
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3) => v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const len = (a: Vec3) => Math.hypot(a.x, a.y, a.z);
const norm = (a: Vec3) => {
  const l = len(a) || 1;
  return v(a.x / l, a.y / l, a.z / l);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpV = (a: Vec3, b: Vec3, t: number) => v(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t));
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const rowFloor = (rowIndex: number) => rowIndex * RAKE;

export function distanceToStage(seatId: string): number {
  const s = seatWorld(seatId);
  return s ? Math.max(0, Math.hypot(s.x, s.z) - STAGE_RADIUS_M) : 0;
}

export const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const ROWS = (() => {
  const byRow = new Map<number, SeatWorld[]>();
  for (const s of SEAT_WORLD) byRow.set(s.rowIndex, [...(byRow.get(s.rowIndex) ?? []), s]);
  return [...byRow.entries()].map(([rowIndex, seats]) => ({
    rowIndex,
    radius: Math.hypot(seats[0].x, seats[0].z),
    from: Math.atan2(seats[0].z, seats[0].x),
    to: Math.atan2(seats[seats.length - 1].z, seats[seats.length - 1].x),
  }));
})();
const HALL_HALF_WIDTH = Math.max(...SEAT_WORLD.map((s) => Math.abs(s.x))) + 1.5;
const HALL_DEPTH = Math.max(...SEAT_WORLD.map((s) => s.z)) + 2.5;
const HALL_TOP_Y = Math.max(...SEAT_WORLD.map((s) => s.rowIndex)) * RAKE + SEAT_TOP;

if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x: number, y: number, w: number, h: number, radii?: number | DOMPointInit | (number | DOMPointInit)[]) {
    const r = Math.max(0, Math.min(typeof radii === "number" ? radii : 0, Math.abs(w) / 2, Math.abs(h) / 2));
    this.moveTo(x + r, y);
    this.arcTo(x + w, y, x + w, y + h, r);
    this.arcTo(x + w, y + h, x, y + h, r);
    this.arcTo(x, y + h, x, y, r);
    this.arcTo(x, y, x + w, y, r);
    this.closePath();
  };
}

const MAP_SEAT = new Map(MAP_LAYOUT.seats.map((s) => [s.id, s]));

function drawChair(ctx: CanvasRenderingContext2D, tierId: string, taken: boolean, chosen: boolean) {
  const { w, h, rx, backH, backRx } = CHAIR;
  const tier = SEAT_COLORS.tier[tierId];
  const base = taken ? SEAT_COLORS.takenFill : chosen ? SEAT_COLORS.selected : SEAT_COLORS.availableFill;
  const edge = taken ? SEAT_COLORS.takenEdge : chosen ? SEAT_COLORS.selectedEdge : tier;
  const back = taken ? SEAT_COLORS.takenEdge : chosen ? SEAT_COLORS.selectedEdge : tier;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, rx);
  ctx.fillStyle = base;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = edge;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-w / 2, h / 2 - backH, w, backH, backRx);
  ctx.fillStyle = back;
  ctx.fill();
  if (taken) {
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 4, h / 2 - 3);
    ctx.lineTo(w / 2 - 4, -h / 2 + 3);
    ctx.strokeStyle = SEAT_COLORS.takenSlash;
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    ctx.stroke();
  }
}

export function syncPovColors(): void {
  C.bgTop = cssVar("--pov-bg-top", "#ffffff");
  C.bgBottom = cssVar("--pov-bg-bottom", "#f1efea");
  C.rowLine = cssVar("--pov-row", "#e4e0d8");
  C.taken = cssVar("--seat-taken", "#e7e4de");
  C.selected = cssVar("--gold", "#c9a227");
  C.mapStage = cssVar("--stage", "#0d0d0d");
  C.mapLabel = cssVar("--fg-muted", "#6e6c68");
  C.seat.front = cssVar("--seat-front", "#0d0d0d");
  C.seat.middle = cssVar("--seat-middle", "#5c5a56");
  C.seat.rear = cssVar("--seat-rear", "#a9a59c");
}

export function createSeatPov(canvas: HTMLCanvasElement, opts: SeatPovOptions): SeatPov {
  const ctx = canvas.getContext("2d")!;
  const reduced = prefersReducedMotion();

  let pose: Pose | null = null;
  let seatId: string | null = null;
  let anim: { from: Pose; to: Pose; start: number; dur: number; done: () => void } | null = null;
  let raf = 0;
  let w = 0;
  let h = 0;
  const onTheme = () => {
    if (!canvas.isConnected) return window.removeEventListener("themechange", onTheme);
    if (pose && !anim) kick();
  };
  window.addEventListener("themechange", onTheme);

  const overheadPose = (): Pose => {
    const aspect = w && h ? w / h : 1.85;
    const tanV = Math.tan(FOV / 2);
    const fit = Math.max(HALL_HALF_WIDTH / (tanV * aspect), HALL_DEPTH / 2 / tanV);
    const height = fit * 1.06 + HALL_TOP_Y;
    return { pos: v(0, height, HALL_CENTRE_Z), target: v(0, 0, HALL_CENTRE_Z), up: v(0, 0, -1), flat: 1 };
  };

  const seatPose = (s: SeatWorld): Pose => ({
    pos: v(s.x, rowFloor(s.rowIndex) + EYE, s.z),
    target: STAGE_LOOK,
    up: v(0, 1, 0),
    flat: 0,
  });

  const between = (from: Pose, to: Pose, t: number): Pose => {
    const e = easeInOutCubic(clamp01(t));
    const a0 = Math.atan2(from.pos.z, from.pos.x);
    const a1 = Math.atan2(to.pos.z, to.pos.x);
    const r0 = Math.hypot(from.pos.x, from.pos.z);
    const r1 = Math.hypot(to.pos.x, to.pos.z);
    const a = lerp(a0, a1, e);
    const r = lerp(r0, r1, e);
    return {
      pos: v(Math.cos(a) * r, lerp(from.pos.y, to.pos.y, e), Math.sin(a) * r),
      target: lerpV(from.target, to.target, e),
      up: norm(lerpV(from.up, to.up, e)),
      flat: lerp(from.flat, to.flat, from.flat > to.flat ? smoothstep(0, 0.35, e) : smoothstep(0.65, 1, e)),
    };
  };

  let cam = { pos: v(0, 0, 0), r: v(1, 0, 0), u: v(0, 1, 0), f: v(0, 0, -1), focal: 1 };

  const setCamera = (p: Pose) => {
    const f = norm(sub(p.target, p.pos));
    let r = cross(f, p.up);
    if (len(r) < 1e-4) r = cross(f, v(0, 0, -1));
    r = norm(r);
    const u = cross(r, f);
    cam = { pos: p.pos, r, u, f, focal: h / 2 / Math.tan(FOV / 2) };
  };

  const project = (p: Vec3) => {
    const d = sub(p, cam.pos);
    const z = dot(d, cam.f);
    if (z < 0.3) return null;
    return { x: w / 2 + (dot(d, cam.r) / z) * cam.focal, y: h / 2 - (dot(d, cam.u) / z) * cam.focal, z };
  };

  const poly = (pts: Vec3[], fill: string) => {
    const ps = pts.map(project);
    if (ps.some((p) => !p)) return;
    ctx.beginPath();
    ps.forEach((p, i) => (i ? ctx.lineTo(p!.x, p!.y) : ctx.moveTo(p!.x, p!.y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };

  const drawPlayer = (x: number, z: number, instrument: Instrument) => {
    const foot = project(v(x, STAGE_H, z));
    const head = project(v(x, STAGE_H + 1.35, z));
    if (!foot || !head || foot.y <= head.y) return;
    const ph = foot.y - head.y;
    const cx = foot.x;
    const lw = Math.max(1, ph * 0.022);

    ctx.fillStyle = "rgba(13,13,13,0.28)";
    ctx.beginPath();
    ctx.ellipse(cx, foot.y, ph * 0.3, ph * 0.045, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = C.performer;
    ctx.strokeStyle = C.performer;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(cx - ph * 0.17, foot.y);
    ctx.lineTo(cx - ph * 0.17, foot.y - ph * 0.34);
    ctx.moveTo(cx + ph * 0.17, foot.y);
    ctx.lineTo(cx + ph * 0.17, foot.y - ph * 0.34);
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(cx - ph * 0.2, foot.y - ph * 0.4, ph * 0.4, ph * 0.1, ph * 0.04);
    ctx.fill();
    ctx.fillRect(cx - ph * 0.15, foot.y - ph * 0.32, ph * 0.08, ph * 0.32);
    ctx.fillRect(cx + ph * 0.07, foot.y - ph * 0.32, ph * 0.08, ph * 0.32);
    ctx.beginPath();
    ctx.roundRect(cx - ph * 0.15, head.y + ph * 0.21, ph * 0.3, ph * 0.43, ph * 0.1);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, head.y + ph * 0.1, ph * 0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = C.gold;
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = lw;
    if (instrument === "cello") {
      const by = foot.y - ph * 0.36;
      ctx.beginPath();
      ctx.ellipse(cx, by, ph * 0.12, ph * 0.21, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = lw * 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, by - ph * 0.2);
      ctx.lineTo(cx - ph * 0.04, head.y + ph * 0.18);
      ctx.moveTo(cx, by + ph * 0.2);
      ctx.lineTo(cx, foot.y);
      ctx.stroke();
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(cx - ph * 0.08, by - ph * 0.02);
      ctx.lineTo(cx + ph * 0.42, by + ph * 0.1);
      ctx.stroke();
    } else {
      const size = instrument === "viola" ? 1.18 : 1;
      const sx = cx - ph * 0.17;
      const sy = head.y + ph * 0.3;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-0.35);
      ctx.beginPath();
      ctx.ellipse(0, 0, ph * 0.13 * size, ph * 0.055 * size, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = lw * 1.3;
      ctx.beginPath();
      ctx.moveTo(-ph * 0.12 * size, 0);
      ctx.lineTo(-ph * 0.24 * size, 0);
      ctx.stroke();
      ctx.restore();
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(sx - ph * 0.02, sy - ph * 0.08);
      ctx.lineTo(cx + ph * 0.34, sy + ph * 0.16);
      ctx.stroke();
    }
  };

  const arcPoints = (radius: number, y: number, from = 0, to = Math.PI, steps = 40) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const a = from + ((to - from) * i) / steps;
      return v(Math.cos(a) * radius, y, Math.sin(a) * radius);
    });

  const drawScene = (flatIn: number) => {
    const mf = flatIn > 0 ? opts.mapFrame?.() ?? null : null;
    const flat = mf ? flatIn : 0;
    const solid = 1 - flat;
    const down = clamp01(-cam.f.y);
    const level = 1 - down;

    const toMap = (x: number, z: number) => ({
      x: mf!.ox + (x / METRES_PER_PX + MAP_LAYOUT.cx) * mf!.s,
      y: mf!.oy + (z / METRES_PER_PX + MAP_LAYOUT.cy) * mf!.s,
    });
    const blend = (p: Vec3) => {
      const pp = project(p);
      if (!flat) return pp;
      const mp = toMap(p.x, p.z);
      if (!pp || flat >= 1) return { x: mp.x, y: mp.y, z: pp?.z ?? 1 };
      return { x: lerp(pp.x, mp.x, flat), y: lerp(pp.y, mp.y, flat), z: pp.z };
    };

    ctx.fillStyle = C.bgTop;
    ctx.fillRect(0, 0, w, h);
    if (solid > 0 && down <= 0.9) {
      ctx.save();
      ctx.globalAlpha = solid;
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, C.bgTop);
      bg.addColorStop(1, C.bgBottom);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    ctx.save();
    ctx.globalAlpha = clamp01(level * 1.6) * solid;
    poly([v(-6.5, 0, -0.6), v(6.5, 0, -0.6), v(6.5, 6.5, -0.6), v(-6.5, 6.5, -0.6)], C.wall);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = solid;
    ctx.strokeStyle = C.rowLine;
    ctx.lineWidth = 1;
    for (const row of ROWS) {
      const pts = arcPoints(row.radius, rowFloor(row.rowIndex), row.from, row.to, 30).map(project);
      ctx.beginPath();
      let started = false;
      for (const p of pts) {
        if (!p) { started = false; continue; }
        if (started) ctx.lineTo(p.x, p.y);
        else { ctx.moveTo(p.x, p.y); started = true; }
      }
      ctx.stroke();
    }
    ctx.restore();

    if (flat > 0) {
      ctx.save();
      ctx.globalAlpha = flat;
      ctx.translate(mf!.ox, mf!.oy);
      ctx.scale(mf!.s, mf!.s);
      const { cx: mcx, cy: mcy, bandA0, bandA1 } = MAP_LAYOUT;
      for (const b of MAP_LAYOUT.bands) {
        ctx.beginPath();
        ctx.arc(mcx, mcy, b.r1, bandA1, bandA0, true);
        ctx.arc(mcx, mcy, b.r0, bandA0, bandA1, false);
        ctx.closePath();
        ctx.fillStyle = b.fill;
        ctx.fill();
      }
      ctx.fillStyle = C.mapLabel;
      ctx.font = `600 9px Inter, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      const spacing = 9 * 0.14;
      for (const b of MAP_LAYOUT.bands) drawArcText(b.label, mcx, mcy, b.labelR, spacing);
      ctx.restore();
    }

    const R = STAGE_RADIUS_M;
    const topArc = arcPoints(R, STAGE_H);
    ctx.save();
    ctx.globalAlpha = solid;
    poly([...topArc, ...arcPoints(R, 0).reverse()], C.stageFace);
    ctx.restore();
    const top = topArc.map(blend);
    if (top.every(Boolean)) {
      ctx.beginPath();
      top.forEach((p, i) => (i ? ctx.lineTo(p!.x, p!.y) : ctx.moveTo(p!.x, p!.y)));
      ctx.closePath();
      ctx.fillStyle = mixColor(C.stageTop, C.mapStage, flat);
      ctx.fill();
      if (solid > 0) {
        ctx.beginPath();
        top.forEach((p, i) => (i ? ctx.lineTo(p!.x, p!.y) : ctx.moveTo(p!.x, p!.y)));
        ctx.save();
        ctx.globalAlpha = solid;
        ctx.strokeStyle = C.gold;
        ctx.lineWidth = Math.min(3, Math.max(1, 0.03 * (cam.focal / Math.max(1, top[20]!.z))));
        ctx.stroke();
        ctx.restore();
      }
    }
    if (flat > 0) {
      ctx.save();
      ctx.globalAlpha = flat;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = C.gold;
      ctx.font = `700 ${13 * mf!.s}px Inter, system-ui, sans-serif`;
      ctx.letterSpacing = `${13 * mf!.s * 0.3}px`;
      ctx.fillText("STAGE", mf!.ox + MAP_LAYOUT.cx * mf!.s + 13 * mf!.s * 0.15, mf!.oy + (MAP_LAYOUT.cy + 36) * mf!.s);
      ctx.letterSpacing = "0px";
      ctx.fillStyle = C.mapLabel;
      ctx.font = `600 ${13 * mf!.s}px Inter, system-ui, sans-serif`;
      for (const l of MAP_LAYOUT.rowLabels) {
        const y = mf!.oy + l.y * mf!.s;
        ctx.fillText(l.row, mf!.ox + (MAP_LAYOUT.cx - l.dx) * mf!.s, y);
        ctx.fillText(l.row, mf!.ox + (MAP_LAYOUT.cx + l.dx) * mf!.s, y);
      }
      ctx.restore();
    }

    if (level * solid > 0.05) {
      ctx.save();
      ctx.globalAlpha = level * solid;
      const apex = project(v(0, 6.3, -0.3));
      const left = project(v(-3.1, STAGE_H, 1.8));
      const right = project(v(3.1, STAGE_H, 1.8));
      if (apex && left && right) {
        const g = ctx.createLinearGradient(apex.x, apex.y, apex.x, Math.max(left.y, right.y));
        g.addColorStop(0, "rgba(227, 198, 106, 0.45)");
        g.addColorStop(1, "rgba(227, 198, 106, 0.05)");
        ctx.beginPath();
        ctx.moveTo(apex.x, apex.y);
        ctx.lineTo(left.x, left.y);
        ctx.lineTo(right.x, right.y);
        ctx.closePath();
        ctx.fillStyle = g;
        ctx.fill();
      }
      for (const p of QUARTET) drawPlayer(p.x, p.z, p.instrument);
      ctx.restore();
    }

    const seatWidth = lerp(0.5, 1.05, down);
    const items = [];
    for (const s of SEAT_WORLD) {
      if (s.id === seatId && !anim && flat === 0) continue;
      const fy = rowFloor(s.rowIndex);
      const bottom = project(v(s.x, fy + SEAT_BOTTOM, s.z));
      const top = project(v(s.x, fy + SEAT_TOP, s.z));
      if ((!bottom || !top) && flat === 0) continue;
      items.push({ s, bottom, top });
    }
    items.sort((a, b) => (b.bottom?.z ?? 0) - (a.bottom?.z ?? 0));
    for (const { s, bottom, top } of items) {
      const taken = opts.isTaken(s.id);
      const chosen = !taken && opts.isSelected(s.id);
      const m = flat > 0 ? toMap(s.x, s.z) : null;

      let cx = m?.x ?? 0;
      let cy = m?.y ?? 0;
      if (bottom && top && solid > 0) {
        const sw = (seatWidth * cam.focal) / bottom.z;
        if (!(sw > w && flat === 0)) {
          const sh = Math.max(bottom.y - top.y, sw * down, 1);
          cx = (top.x + bottom.x) / 2;
          cy = (top.y + bottom.y) / 2;
          if (m) {
            cx = lerp(cx, m.x, flat);
            cy = lerp(cy, m.y, flat);
          }
          ctx.save();
          ctx.globalAlpha = solid;
          ctx.fillStyle = taken ? C.taken : chosen ? C.selected : C.seat[s.tierId];
          ctx.beginPath();
          ctx.roundRect(cx - sw / 2, cy - sh / 2, sw, sh, Math.min(sw, sh) * (0.3 + 0.2 * down));
          ctx.fill();
          ctx.restore();
        }
      }

      if (m) {
        const spot = MAP_SEAT.get(s.id)!;
        ctx.save();
        ctx.globalAlpha = flat;
        ctx.translate(cx, cy);
        ctx.scale(mf!.s, mf!.s);
        ctx.rotate((spot.rot * Math.PI) / 180);
        drawChair(ctx, s.tierId, taken, chosen);
        ctx.restore();
      }
    }
  };

  const drawArcText = (text: string, ccx: number, ccy: number, r: number, spacing: number) => {
    const widths = [...text].map((ch) => ctx.measureText(ch).width + spacing);
    const total = widths.reduce((a, b) => a + b, 0);
    let s = -total / 2;
    [...text].forEach((ch, i) => {
      const mid = s + widths[i] / 2 - spacing / 2;
      const a = Math.PI / 2 - mid / r;
      ctx.save();
      ctx.translate(ccx + r * Math.cos(a), ccy + r * Math.sin(a));
      ctx.rotate(a - Math.PI / 2);
      ctx.fillText(ch, 0, 0);
      ctx.restore();
      s += widths[i];
    });
  };

  const resize = () => {
    const dpr = window.devicePixelRatio || 1;
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    if (cw !== w || ch !== h) {
      w = cw;
      h = ch;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const frame = (now: number) => {
    raf = 0;
    if (!canvas.isConnected) return;
    resize();
    if (!w || !h || !pose) return;
    if (anim) {
      const t = (now - anim.start) / anim.dur;
      pose = between(anim.from, anim.to, t);
      if (t >= 1) {
        pose = anim.to;
        const done = anim.done;
        anim = null;
        done();
      }
    }
    setCamera(pose);
    drawScene(pose.flat);
    if (anim) raf = requestAnimationFrame(frame);
  };

  const kick = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };

  const fly = (to: Pose, dur: number) =>
    new Promise<void>((resolve) => {
      resize();
      if (reduced || !pose) {
        pose = to;
        kick();
        return resolve();
      }
      anim?.done();
      anim = { from: pose, to, start: performance.now(), dur, done: resolve };
      kick();
    });

  return {
    overhead() {
      resize();
      anim = null;
      seatId = null;
      pose = overheadPose();
      kick();
    },
    flyToSeat(id) {
      const s = seatWorld(id);
      if (!s) return Promise.resolve();
      seatId = id;
      return fly(seatPose(s), FLY_DOWN_MS);
    },
    async flyToOverhead() {
      resize();
      await fly(overheadPose(), FLY_UP_MS);
      seatId = null;
    },
    showSeat(id) {
      const s = seatWorld(id);
      if (!s) return;
      anim = null;
      seatId = id;
      resize();
      pose = seatPose(s);
      kick();
    },
    redraw: () => kick(),
    get moving() {
      return anim !== null;
    },
  };
}
