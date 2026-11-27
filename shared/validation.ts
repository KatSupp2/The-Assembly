import type { PaymentInput } from "./types.js";

export type FieldErrors = Record<string, string>;

export const USERNAME_RULE = /^[a-z0-9_]{3,20}$/i;
export const MIN_PASSWORD_LENGTH = 6;
const EMAIL_RULE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const USERNAME_HINT = "3-20 letters, numbers, or underscores.";
export const PASSWORD_HINT = `At least ${MIN_PASSWORD_LENGTH} characters.`;

export const hasErrors = (e: FieldErrors): boolean => Object.keys(e).length > 0;

export function validateEmail(email: string): string | null {
  return EMAIL_RULE.test(email.trim()) ? null : "Enter a valid email address, like name@example.com.";
}

export function validateSignUp(v: { username: string; email: string; password: string; confirm: string }): FieldErrors {
  const e: FieldErrors = {};
  if (!USERNAME_RULE.test(v.username.trim())) e.username = `Username must be ${USERNAME_HINT.toLowerCase()}`;
  const emailError = validateEmail(v.email);
  if (emailError) e.email = emailError;
  if (v.password.length < MIN_PASSWORD_LENGTH) e.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (!v.confirm) e.confirm = "Re-enter your password.";
  else if (v.password !== v.confirm) e.confirm = "Passwords do not match.";
  return e;
}

export function validatePasswordChange(v: { current: string; next: string }): FieldErrors {
  const e: FieldErrors = {};
  if (!v.current) e.current = "Enter your current password.";
  if (v.next.length < MIN_PASSWORD_LENGTH) e.next = `New password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  else if (v.next === v.current) e.next = "New password must be different from the current one.";
  return e;
}

export function validateHolderName(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length < 2 || trimmed.length > 60) return "Ticket holder name must be 2-60 characters.";
  if (!/^[\p{L} .'-]+$/u.test(trimmed)) return "Ticket holder name contains invalid characters.";
  return null;
}

export function passesLuhn(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

export function validatePaymentFields(p: Partial<PaymentInput>, now = new Date()): FieldErrors {
  const e: FieldErrors = {};
  if ((p.cardholderName ?? "").trim().length < 2) e.cardholderName = "Enter the name shown on the card.";

  const digits = (p.cardNumber ?? "").replace(/[\s-]/g, "");
  if (!/^\d{13,19}$/.test(digits)) e.cardNumber = "Card number must be 13-19 digits.";
  else if (!passesLuhn(digits)) e.cardNumber = "This card number isn't valid. Check for typos.";

  const exp = /^(\d{2})\/(\d{2})$/.exec(p.expiry ?? "");
  if (!exp) e.expiry = "Use MM/YY format.";
  else {
    const month = Number(exp[1]);
    const year = 2000 + Number(exp[2]);
    if (month < 1 || month > 12) e.expiry = "Month must be 01-12.";
    else if (new Date(year, month, 1) <= now) e.expiry = "This card has expired.";
  }

  if (!/^\d{3,4}$/.test(p.cvv ?? "")) e.cvv = "3 or 4 digits.";
  return e;
}

export function validatePayment(p: Partial<PaymentInput>, now = new Date()): string | null {
  const errors = Object.values(validatePaymentFields(p, now));
  return errors[0] ?? null;
}

export function maskCard(cardNumber: string): string {
  const digits = cardNumber.replace(/\D/g, "");
  return `**** **** **** ${digits.slice(-4)}`;
}
