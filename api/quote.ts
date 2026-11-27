import { json, readJson } from "../shared/http.js";
import { SALES_CLOSED_MESSAGE, salesClosed } from "../shared/concert.js";
import { calculateQuote } from "../shared/pricing.js";

export async function POST(request: Request): Promise<Response> {
  const body = await readJson(request);
  if (salesClosed()) return json({ ok: false, error: SALES_CLOSED_MESSAGE });
  if (!body) return json({ ok: false, error: "Invalid request body." });
  return json(calculateQuote(body.seatIds));
}
