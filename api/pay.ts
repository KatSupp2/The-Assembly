import { randomUUID } from "node:crypto";
import { json, readJson } from "../shared/http.js";
import { SALES_CLOSED_MESSAGE, salesClosed } from "../shared/concert.js";
import { calculateQuote } from "../shared/pricing.js";
import type { PaymentInput, PaymentReceipt } from "../shared/types.js";
import { maskCard, validatePayment } from "../shared/validation.js";

export async function POST(request: Request): Promise<Response> {
  const body = await readJson(request);
  if (salesClosed()) return json({ ok: false, error: SALES_CLOSED_MESSAGE });
  if (!body) return json({ ok: false, error: "Invalid request body." });

  const quote = calculateQuote(body.seatIds);
  if (!quote.ok) return json(quote);

  const payment = (body.payment ?? {}) as Partial<PaymentInput>;
  const error = validatePayment(payment);
  if (error) return json({ ok: false, error });

  const receipt: PaymentReceipt = {
    transactionId: `TXN-${randomUUID().slice(0, 8).toUpperCase()}`,
    maskedCard: maskCard(payment.cardNumber ?? ""),
    amount: quote.data.total,
    paidAt: new Date().toISOString(),
  };
  return json({ ok: true, data: receipt });
}
