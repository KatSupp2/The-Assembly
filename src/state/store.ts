import { SALES_CLOSED_MESSAGE, SEATS, salesClosed } from "../../shared/concert.js";
import { calculateQuote } from "../../shared/pricing.js";
import type { Booking, PaymentReceipt, Quote, User } from "../../shared/types.js";
import { SOLD } from "../content/sales.js";

interface StoredAccount {
  username: string;
  email: string;
  passwordHash: string;
}

export interface BookingDraft {
  holderName: string;
  quote: Quote;
}

export interface NewBooking {
  holderName: string;
  contactEmail: string;
  quote: Quote;
  payment: PaymentReceipt;
}

const accounts = new Map<string, StoredAccount>();
const bookings: Booking[] = [];
const takenSeats = new Set<string>();
let currentUser: User | null = null;
let selection: string[] = [];
let draft: BookingDraft | null = null;
let bookingSeq = 0;

const NAME_WORDS = ["strings", "cello", "viola", "sonata", "aria", "encore", "adagio", "bows", "quartet", "allegro"];
const pickOne = <T>(list: T[]): T => list[Math.floor(Math.random() * list.length)];
const twoDigits = () => String(10 + Math.floor(Math.random() * 90));

function randomAccountName(holder: string): string {
  const [initialPart, ...rest] = holder.toLowerCase().split(/\s+/);
  const initial = initialPart.replace(/[^a-z]/g, "");
  const surname = rest.join("").replace(/[^a-z]/g, "");
  const styles = [
    () => `${initial}${surname}${twoDigits()}`,
    () => `${surname}_${pickOne(NAME_WORDS)}`,
    () => `${surname}_${initial}`,
    () => `${initial}_${surname}${twoDigits()}`,
    () => `${pickOne(NAME_WORDS)}${surname}`,
  ];
  for (;;) {
    const name = pickOne(styles)().slice(0, 20);
    if (name.length >= 3 && !accounts.has(name)) return name;
  }
}

const soldAtStart = new Set<string>();
for (const sale of SOLD) {
  const quote = calculateQuote(sale.seats);
  if (!quote.ok) continue;
  const account = randomAccountName(sale.holder);
  accounts.set(account, { username: account, email: `${account}@example.com`, passwordHash: "!" });
  bookingSeq += 1;
  const id = `BK-${String(bookingSeq).padStart(4, "0")}`;
  sale.seats.forEach((s) => takenSeats.add(s));
  bookings.push({
    id,
    owner: account,
    holderName: sale.holder,
    contactEmail: `${account}@example.com`,
    quote: quote.data,
    payment: {
      transactionId: `TXN-${(0x1a2b3c4d + bookingSeq * 7919).toString(16).toUpperCase().slice(-8)}`,
      maskedCard: `**** **** **** ${sale.card}`,
      amount: quote.data.total,
      paidAt: sale.paidAt,
    },
    status: "confirmed",
    createdAt: sale.paidAt,
  });
  soldAtStart.add(id);
}

export const getCurrentUser = (): User | null => currentUser;
export const setCurrentUser = (user: User | null): void => {
  currentUser = user;
  if (!user) {
    draft = null;
    selection = [];
  }
};

export const findAccount = (username: string): StoredAccount | undefined =>
  accounts.get(username.toLowerCase());

export function addAccount(username: string, email: string, passwordHash: string): void {
  accounts.set(username.toLowerCase(), { username, email, passwordHash });
}

export function removeAccount(username: string): number {
  let cancelled = 0;
  for (const b of bookings) {
    if (b.owner !== username || b.status !== "confirmed" || salesClosed()) continue;
    b.status = "cancelled";
    b.quote.lines.forEach((l) => takenSeats.delete(l.seatId));
    cancelled++;
  }
  accounts.delete(username.toLowerCase());
  return cancelled;
}

export function setPasswordHash(username: string, passwordHash: string): void {
  const account = findAccount(username);
  if (account) account.passwordHash = passwordHash;
}

export const hasUnsavedWork = (): boolean =>
  bookings.some((b) => !soldAtStart.has(b.id) || b.status !== "confirmed") || selection.length > 0 || draft !== null;

export const isSeatTaken = (seatId: string): boolean => takenSeats.has(seatId);

export const seatsLeftInTier = (tierId: string): number =>
  SEATS.filter((s) => s.tierId === tierId && !takenSeats.has(s.id)).length;

export const seatsLeftTotal = (): number => SEATS.length - takenSeats.size;

export const getSelection = (): string[] => selection.filter((id) => !takenSeats.has(id));
export const setSelection = (ids: string[]): void => {
  selection = [...ids];
};

export const getDraft = (): BookingDraft | null => draft;
export const setDraft = (d: BookingDraft | null): void => {
  draft = d;
};

export function createBooking(owner: User, { holderName, contactEmail, quote, payment }: NewBooking): Booking {
  const clash = quote.lines.find((l) => takenSeats.has(l.seatId));
  if (clash) throw new Error(`Seat ${clash.seatId} was just taken.`);
  quote.lines.forEach((l) => takenSeats.add(l.seatId));

  bookingSeq += 1;
  const booking: Booking = {
    id: `BK-${String(bookingSeq).padStart(4, "0")}`,
    owner: owner.username,
    holderName,
    contactEmail,
    quote,
    payment,
    status: "confirmed",
    createdAt: new Date().toISOString(),
  };
  bookings.push(booking);
  selection = [];
  return booking;
}

export function bookingsVisibleTo(user: User): Booking[] {
  const list = user.role === "admin" ? bookings : bookings.filter((b) => b.owner === user.username);
  return [...list].reverse();
}

export function findBooking(id: string): Booking | undefined {
  return bookings.find((b) => b.id === id);
}

function editableBooking(user: User, id: string): Booking {
  const booking = findBooking(id);
  if (!booking) throw new Error("Booking not found.");
  if (user.role !== "admin" && booking.owner !== user.username) throw new Error("Not allowed.");
  if (booking.status === "cancelled") throw new Error("This booking is already cancelled.");
  return booking;
}

export function cancelBooking(user: User, id: string): void {
  if (salesClosed()) throw new Error(`${SALES_CLOSED_MESSAGE} Bookings can no longer be cancelled.`);
  const booking = editableBooking(user, id);
  booking.status = "cancelled";
  booking.quote.lines.forEach((l) => takenSeats.delete(l.seatId));
}

export function updateHolderName(user: User, id: string, holderName: string): void {
  editableBooking(user, id).holderName = holderName;
}
