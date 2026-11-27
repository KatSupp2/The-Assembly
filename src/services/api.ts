import type { ApiResult, PaymentInput, PaymentReceipt, Quote, User } from "../../shared/types.js";

async function post<T>(path: string, body: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return (await res.json()) as ApiResult<T>;
  } catch {
    return { ok: false, error: "Could not reach the server. Please try again." };
  }
}

export const adminLogin = (username: string, password: string) =>
  post<User>("/api/admin-login", { username, password });

export const requestQuote = (seatIds: string[]) => post<Quote>("/api/quote", { seatIds });

export const submitPayment = (seatIds: string[], payment: PaymentInput) =>
  post<PaymentReceipt>("/api/pay", { seatIds, payment });
