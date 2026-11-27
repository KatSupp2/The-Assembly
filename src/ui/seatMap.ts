import { CONCERT, findTier, ROW_COUNT, SEATS } from "../../shared/concert.js";
import { formatPesoShort } from "../../shared/pricing.js";
import type { Seat } from "../../shared/types.js";

const CY = 30;
const STAGE_R = 80;
const FIRST_ROW_R = 140;
const ROW_GAP = 40;
const ARC_MARGIN = 0.24;
const LABEL_ANGLE = 0.1;
const AISLE_ANGLE = 0.53;
const AISLE_HALF_PX = 11;
const SECTION_GAP = 16;

const ROW_SECTION = Array.from({ length: ROW_COUNT }, (_, rowIndex) =>
  CONCERT.tiers.findIndex((t) => t.id === SEATS.find((s) => s.rowIndex === rowIndex)!.tierId),
);
const rowRadius = (rowIndex: number) => FIRST_ROW_R + rowIndex * ROW_GAP + ROW_SECTION[rowIndex] * SECTION_GAP;
const HEIGHT = CY + rowRadius(ROW_COUNT - 1) + 20 + 24;
const WIDTH = Math.ceil(2 * (rowRadius(ROW_COUNT - 1) * Math.cos(LABEL_ANGLE) + 16));
const CX = WIDTH / 2;

export const CHAIR = { w: 20, h: 15, rx: 4, backH: 4.5, backRx: 2 } as const;

interface Point {
  x: number;
  y: number;
}

interface SeatSpot extends Point {
  rot: number;
}

function layoutRow(r: number, n: number): number[] {
  const gap = AISLE_HALF_PX / r;
  const left: [number, number] = [Math.PI - ARC_MARGIN, Math.PI / 2 + AISLE_ANGLE + gap];
  const centre: [number, number] = [Math.PI / 2 + AISLE_ANGLE - gap, Math.PI / 2 - AISLE_ANGLE + gap];
  const right: [number, number] = [Math.PI / 2 - AISLE_ANGLE - gap, ARC_MARGIN];
  const width = (b: [number, number]) => b[0] - b[1];
  const total = width(left) + width(centre) + width(right);
  const side = Math.round((n * width(left)) / total);
  const counts = [side, n - 2 * side, side];
  const angles: number[] = [];
  [left, centre, right].forEach((b, bi) => {
    const k = counts[bi];
    for (let i = 0; i < k; i++) angles.push(b[0] - ((i + 0.5) / k) * width(b));
  });
  return angles;
}

const rowSizes = SEATS.reduce<Map<string, number>>((m, s) => m.set(s.row, (m.get(s.row) ?? 0) + 1), new Map());
const rowAngles = new Map([...rowSizes.entries()].map(([row, n], i) => [row, layoutRow(rowRadius(i), n)]));

function seatSpot(seat: Seat): SeatSpot {
  const r = rowRadius(seat.rowIndex);
  const a = rowAngles.get(seat.row)![seat.number - 1];
  const x = CX + r * Math.cos(a);
  const y = CY + r * Math.sin(a);
  const rot = (Math.atan2(CX - x, -(CY - y)) * 180) / Math.PI;
  return { x, y, rot };
}

const POSITIONS = new Map(SEATS.map((s) => [s.id, seatSpot(s)]));

const TIER_ROWS = CONCERT.tiers.map((t) => {
  const rows = SEATS.filter((s) => s.tierId === t.id).map((s) => s.rowIndex);
  return { tier: t, first: Math.min(...rows), last: Math.max(...rows) };
});
const BAND_FILL: Record<string, string> = { front: "#f2f0eb", middle: "#f6f5f1", rear: "#faf9f7" };
const BAND_A0 = ARC_MARGIN - 0.06;
const BAND_A1 = Math.PI - ARC_MARGIN + 0.06;

const BANDS = TIER_ROWS.map(({ tier, first, last }) => {
  const r0 = rowRadius(first) - ROW_GAP / 2 - SECTION_GAP;
  const r1 = rowRadius(last) + ROW_GAP / 2;
  return {
    tierId: tier.id,
    r0,
    r1,
    fill: BAND_FILL[tier.id] ?? "#f7f6f3",
    label: `${tier.name.toUpperCase()} · ${formatPesoShort(tier.price)}`,
    labelR: r0 + 15,
  };
});

const pt = (r: number, a: number): Point => ({ x: CX + r * Math.cos(a), y: CY + r * Math.sin(a) });

function bandPath(r0: number, r1: number): string {
  const o0 = pt(r1, BAND_A1);
  const o1 = pt(r1, BAND_A0);
  const i1 = pt(r0, BAND_A0);
  const i0 = pt(r0, BAND_A1);
  return `M ${o0.x} ${o0.y} A ${r1} ${r1} 0 0 0 ${o1.x} ${o1.y} L ${i1.x} ${i1.y} A ${r0} ${r0} 0 0 1 ${i0.x} ${i0.y} Z`;
}

function labelArc(r: number): string {
  const a = pt(r, Math.PI - 0.6);
  const b = pt(r, 0.6);
  return `M ${a.x} ${a.y} A ${r} ${r} 0 0 0 ${b.x} ${b.y}`;
}

export const SEAT_COLORS = {
  tier: { front: "#0d0d0d", middle: "#5c5a56", rear: "#a9a59c" } as Record<string, string>,
  availableFill: "#ffffff",
  selected: "#c9a227",
  selectedEdge: "#0d0d0d",
  takenFill: "#f1efea",
  takenEdge: "#e2ded6",
  takenSlash: "#bdb8ae",
};

export function cssVar(name: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

export function syncMapColors(): void {
  SEAT_COLORS.tier.front = cssVar("--seat-front", "#0d0d0d");
  SEAT_COLORS.tier.middle = cssVar("--seat-middle", "#5c5a56");
  SEAT_COLORS.tier.rear = cssVar("--seat-rear", "#a9a59c");
  SEAT_COLORS.availableFill = cssVar("--seat-base", "#ffffff");
  SEAT_COLORS.selected = cssVar("--gold", "#c9a227");
  SEAT_COLORS.selectedEdge = cssVar("--fg", "#0d0d0d");
  SEAT_COLORS.takenFill = cssVar("--seat-taken-fill", "#f1efea");
  SEAT_COLORS.takenEdge = cssVar("--seat-taken-edge", "#e2ded6");
  SEAT_COLORS.takenSlash = cssVar("--seat-slash", "#bdb8ae");
  for (const b of BANDS) b.fill = cssVar(`--band-${b.tierId}`, b.fill);
}

export const MAP_LAYOUT = {
  width: WIDTH,
  height: HEIGHT,
  cx: CX,
  cy: CY,
  stageR: STAGE_R,
  bandA0: BAND_A0,
  bandA1: BAND_A1,
  bands: BANDS,
  seats: SEATS.map((s) => ({ id: s.id, tierId: s.tierId, ...POSITIONS.get(s.id)! })),
  rowLabels: [...rowSizes.keys()].map((row, i) => {
    const r = rowRadius(i);
    return { row, y: CY + r * Math.sin(LABEL_ANGLE) + 4, dx: r * Math.cos(LABEL_ANGLE) };
  }),
};

export const METRES_PER_PX = 0.05;
export const STAGE_RADIUS_M = STAGE_R * METRES_PER_PX;

export interface SeatWorld {
  id: string;
  x: number;
  z: number;
  rowIndex: number;
  tierId: string;
}

export const SEAT_WORLD: readonly SeatWorld[] = SEATS.map((s) => {
  const p = POSITIONS.get(s.id)!;
  return { id: s.id, x: (p.x - CX) * METRES_PER_PX, z: (p.y - CY) * METRES_PER_PX, rowIndex: s.rowIndex, tierId: s.tierId };
});

const seatWorldIndex = new Map(SEAT_WORLD.map((s) => [s.id, s]));
export const seatWorld = (seatId: string): SeatWorld | undefined => seatWorldIndex.get(seatId);

export function describeSeat(seatId: string): { label: string; tierName: string; price: number } | null {
  const seat = SEATS.find((s) => s.id === seatId);
  const tier = seat && findTier(seat.tierId);
  if (!seat || !tier) return null;
  return { label: `Row ${seat.row} · Seat ${seat.number}`, tierName: tier.name, price: tier.price };
}

export interface SeatMapOptions {
  isTaken(seatId: string): boolean;
  isSelected?(seatId: string): boolean;
  onToggle?(seatId: string): void;
  onInspect?(seatId: string | null): void;
  readOnly?: boolean;
}

export interface SeatMap {
  element: HTMLElement;
  refresh(): void;
  highlight(tierId: string | null): void;
}

const chairShape = () => {
  const { w, h, rx, backH, backRx } = CHAIR;
  return `
    <rect class="seat__base" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${rx}"></rect>
    <rect class="seat__back" x="${-w / 2}" y="${h / 2 - backH}" width="${w}" height="${backH}" rx="${backRx}"></rect>
    <line class="seat__slash" x1="${-w / 2 + 4}" y1="${h / 2 - 3}" x2="${w / 2 - 4}" y2="${-h / 2 + 3}"></line>`;
};

export function createSeatMap(opts: SeatMapOptions): SeatMap {
  const interactive = !opts.readOnly;

  const bands = BANDS.map(
    (b, i) => `
      <path class="seatmap__band seatmap__band--${b.tierId}" d="${bandPath(b.r0, b.r1)}"></path>
      <path id="band-label-${i}" d="${labelArc(b.labelR)}" fill="none"></path>
      <text class="seatmap__band-label"><textPath href="#band-label-${i}" startOffset="50%">${b.label}</textPath></text>`,
  ).join("");

  const rowLabels = MAP_LAYOUT.rowLabels
    .map(
      (l) => `
        <text class="seatmap__row" x="${CX - l.dx}" y="${l.y}">${l.row}</text>
        <text class="seatmap__row" x="${CX + l.dx}" y="${l.y}">${l.row}</text>`,
    )
    .join("");

  const seats = SEATS.map((s) => {
    const p = POSITIONS.get(s.id)!;
    const tierName = findTier(s.tierId)?.name ?? "";
    const price = findTier(s.tierId)?.price ?? 0;
    const a11y = interactive
      ? `tabindex="0" role="checkbox" aria-checked="false" aria-label="Row ${s.row}, seat ${s.number}, ${tierName}, ${formatPesoShort(price)}"`
      : `aria-hidden="true"`;
    return `<g class="seat seat--${s.tierId}" data-seat="${s.id}" transform="translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) rotate(${p.rot.toFixed(2)})" ${a11y}>${chairShape()}</g>`;
  }).join("");

  const wrapper = document.createElement("div");
  wrapper.className = `seatmap${interactive ? "" : " seatmap--static"}`;
  wrapper.innerHTML = `
    <svg viewBox="0 0 ${WIDTH} ${HEIGHT}" ${interactive ? `role="group" aria-label="Seat map for ${CONCERT.venue}"` : `aria-hidden="true"`}>
      ${bands}
      <path class="seatmap__stage" d="M ${CX - STAGE_R} ${CY} A ${STAGE_R} ${STAGE_R} 0 0 0 ${CX + STAGE_R} ${CY} Z"></path>
      <text class="seatmap__stage-label" x="${CX}" y="${CY + 36}">STAGE</text>
      ${rowLabels}
      ${seats}
    </svg>`;

  const seatEls = [...wrapper.querySelectorAll<SVGGElement>("[data-seat]")];

  const refresh = () => {
    for (const c of seatEls) {
      const id = c.dataset.seat!;
      const taken = opts.isTaken(id);
      const selected = !taken && (opts.isSelected?.(id) ?? false);
      c.classList.toggle("is-taken", taken);
      c.classList.toggle("is-selected", selected);
      if (interactive) {
        c.setAttribute("aria-checked", String(selected));
        c.setAttribute("aria-disabled", String(taken));
      }
    }
  };

  if (interactive) {
    const seatFrom = (e: Event) => (e.target as Element).closest<SVGGElement>("[data-seat]");

    wrapper.addEventListener("click", (e) => {
      const c = seatFrom(e);
      if (!c || opts.isTaken(c.dataset.seat!)) return;
      opts.onToggle?.(c.dataset.seat!);
      opts.onInspect?.(c.dataset.seat!);
    });
    wrapper.addEventListener("keydown", (e) => {
      const c = seatFrom(e);
      if (!c || (e.key !== "Enter" && e.key !== " ")) return;
      e.preventDefault();
      if (!opts.isTaken(c.dataset.seat!)) opts.onToggle?.(c.dataset.seat!);
    });
    const inspect = (e: Event) => {
      const c = seatFrom(e);
      if (c) opts.onInspect?.(c.dataset.seat!);
    };
    wrapper.addEventListener("mouseover", inspect);
    wrapper.addEventListener("focusin", inspect);
  }

  const highlight = (tierId: string | null) => {
    if (tierId) wrapper.dataset.highlight = tierId;
    else delete wrapper.dataset.highlight;
  };

  refresh();
  return { element: wrapper, refresh, highlight };
}
