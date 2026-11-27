import type { Concert, Seat, SeatTier } from "./types.js";

export const CONCERT: Concert = {
  id: "main-event",
  title: "Assembly Ensemble",
  venue: "The Assembly Hall",
  dateTime: "2027-02-14T20:00:00+08:00",
  doorsOpen: "2027-02-14T19:00:00+08:00",
  description: "Haydn, Debussy and Dvořák, played to a hall of just 136 seats, with nothing between you and the music.",
  runningTime: "About 1 hour 50 minutes, including a 20-minute interval",
  agePolicy: "Ages 7 and up. Guests under 12 must be with an adult.",
  seating: "Reserved seating in a 136-seat half-moon hall",
  address: "The Assembly Hall, Poblacion, Makati City, Metro Manila",
  directions: "Pay parking on site. Nearest train station: Ayala (MRT-3), a 10-minute walk.",
  tiers: [
    { id: "front", name: "Front", price: 3500, description: "Close enough to hear the bow on the string." },
    { id: "middle", name: "Middle", price: 2500, description: "The balanced sound the hall was built for." },
    { id: "rear", name: "Rear", price: 1500, description: "The whole quartet in view, and the room's full warmth." },
  ],
};

export const MAX_TICKETS_PER_BOOKING = 6;

export const SALES_CLOSED_MESSAGE = "Ticket sales for this concert have closed.";

export const salesClosed = (now: number = Date.now()): boolean => now >= Date.parse(CONCERT.dateTime);
export const SERVICE_FEE_RATE = 0.05;

const ROW_LAYOUT: { row: string; seats: number; tierId: string }[] = [
  { row: "A", seats: 10, tierId: "front" },
  { row: "B", seats: 12, tierId: "front" },
  { row: "C", seats: 14, tierId: "middle" },
  { row: "D", seats: 16, tierId: "middle" },
  { row: "E", seats: 18, tierId: "middle" },
  { row: "F", seats: 20, tierId: "rear" },
  { row: "G", seats: 22, tierId: "rear" },
  { row: "H", seats: 24, tierId: "rear" },
];

export const ROW_COUNT = ROW_LAYOUT.length;

export const SEATS: readonly Seat[] = ROW_LAYOUT.flatMap((r, rowIndex) =>
  Array.from({ length: r.seats }, (_, i) => ({
    id: `${r.row}-${i + 1}`,
    row: r.row,
    rowIndex,
    number: i + 1,
    tierId: r.tierId,
  })),
);

const seatIndex = new Map(SEATS.map((s) => [s.id, s]));

export const findSeat = (seatId: string): Seat | undefined => seatIndex.get(seatId);

export const findTier = (tierId: string): SeatTier | undefined => CONCERT.tiers.find((t) => t.id === tierId);

export function tierRows(tierId: string): string {
  const rows = ROW_LAYOUT.filter((r) => r.tierId === tierId).map((r) => r.row);
  return rows.length > 1 ? `${rows[0]}-${rows[rows.length - 1]}` : rows.join("");
}
