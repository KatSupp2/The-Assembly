import { findSeat, findTier, MAX_TICKETS_PER_BOOKING, SERVICE_FEE_RATE } from "./concert.js";
import type { ApiResult, Quote, QuoteLine } from "./types.js";

const round2 = (n: number) => Math.round(n * 100) / 100;

export function calculateQuote(seatIds: unknown): ApiResult<Quote> {
  if (!Array.isArray(seatIds) || seatIds.length === 0) return { ok: false, error: "Select at least one seat." };
  if (seatIds.length > MAX_TICKETS_PER_BOOKING) {
    return { ok: false, error: `You can book up to ${MAX_TICKETS_PER_BOOKING} seats at a time.` };
  }
  if (new Set(seatIds).size !== seatIds.length) return { ok: false, error: "Duplicate seats selected." };

  const lines: QuoteLine[] = [];
  for (const id of seatIds) {
    const seat = typeof id === "string" ? findSeat(id) : undefined;
    const tier = seat && findTier(seat.tierId);
    if (!seat || !tier) return { ok: false, error: `Unknown seat: ${String(id)}` };
    lines.push({ seatId: seat.id, tierName: tier.name, price: tier.price });
  }

  const subtotal = round2(lines.reduce((sum, l) => sum + l.price, 0));
  const serviceFee = round2(subtotal * SERVICE_FEE_RATE);
  return {
    ok: true,
    data: { lines, quantity: lines.length, subtotal, serviceFee, total: round2(subtotal + serviceFee) },
  };
}

export function formatPeso(amount: number): string {
  return `₱${amount.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatPesoShort(amount: number): string {
  return `₱${amount.toLocaleString("en-PH", { maximumFractionDigits: 0 })}`;
}
