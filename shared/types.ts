export type Role = "admin" | "user";

export interface User {
  username: string;
  role: Role;
  email?: string;
}

export interface SeatTier {
  id: string;
  name: string;
  price: number;
  description: string;
}

export interface Seat {
  id: string;
  row: string;
  rowIndex: number;
  number: number;
  tierId: string;
}

export interface Concert {
  id: string;
  title: string;
  venue: string;
  dateTime: string;
  doorsOpen: string;
  description: string;
  runningTime: string;
  agePolicy: string;
  seating: string;
  address: string;
  directions: string;
  tiers: SeatTier[];
}

export interface QuoteLine {
  seatId: string;
  tierName: string;
  price: number;
}

export interface Quote {
  lines: QuoteLine[];
  quantity: number;
  subtotal: number;
  serviceFee: number;
  total: number;
}

export interface PaymentInput {
  cardholderName: string;
  cardNumber: string;
  expiry: string;
  cvv: string;
}

export interface PaymentReceipt {
  transactionId: string;
  maskedCard: string;
  amount: number;
  paidAt: string;
}

export type BookingStatus = "confirmed" | "cancelled";

export interface Booking {
  id: string;
  owner: string;
  holderName: string;
  contactEmail: string;
  quote: Quote;
  payment: PaymentReceipt;
  status: BookingStatus;
  createdAt: string;
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string };
