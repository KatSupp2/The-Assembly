export interface SoldBooking {
  holder: string;
  seats: string[];
  paidAt: string;
  card: string;
}

export const SOLD: SoldBooking[] = [
  { holder: "R. Santos", seats: ["A-1", "A-2"], paidAt: "2026-10-02T10:14:00+08:00", card: "4821" },
  { holder: "J. Reyes", seats: ["A-6", "A-7", "A-8"], paidAt: "2026-10-02T11:40:00+08:00", card: "1907" },
  { holder: "A. Cruz", seats: ["B-3", "B-4"], paidAt: "2026-10-04T19:05:00+08:00", card: "3364" },
  { holder: "K. Garcia", seats: ["B-7", "B-8", "B-9", "B-10"], paidAt: "2026-10-06T08:22:00+08:00", card: "7710" },
  { holder: "L. Mendoza", seats: ["A-10"], paidAt: "2026-10-09T21:47:00+08:00", card: "0583" },
  { holder: "P. Navarro", seats: ["C-1", "C-2"], paidAt: "2026-10-12T13:30:00+08:00", card: "6245" },
  { holder: "C. Bautista", seats: ["C-11", "C-12", "C-13"], paidAt: "2026-10-15T17:02:00+08:00", card: "9138" },
  { holder: "D. Villanueva", seats: ["D-5", "D-6"], paidAt: "2026-10-18T09:55:00+08:00", card: "2476" },
  { holder: "S. Ramos", seats: ["D-9", "D-10", "D-11", "D-12"], paidAt: "2026-10-21T20:18:00+08:00", card: "5502" },
  { holder: "T. Aquino", seats: ["E-1", "E-2", "E-3"], paidAt: "2026-10-25T12:41:00+08:00", card: "8891" },
  { holder: "G. Lim", seats: ["E-14", "E-15"], paidAt: "2026-10-28T15:09:00+08:00", card: "1350" },
  { holder: "N. Tan", seats: ["E-8"], paidAt: "2026-11-01T10:33:00+08:00", card: "4068" },
  { holder: "B. Castillo", seats: ["F-9", "F-10"], paidAt: "2026-11-05T18:27:00+08:00", card: "7724" },
  { holder: "E. Domingo", seats: ["F-17", "F-18", "F-19"], paidAt: "2026-11-09T07:58:00+08:00", card: "3196" },
  { holder: "F. Torres", seats: ["G-1", "G-2"], paidAt: "2026-11-13T22:10:00+08:00", card: "6607" },
  { holder: "H. Flores", seats: ["G-11", "G-12"], paidAt: "2026-11-17T14:44:00+08:00", card: "2289" },
  { holder: "I. Rivera", seats: ["H-6", "H-7", "H-8", "H-9"], paidAt: "2026-11-21T19:36:00+08:00", card: "9952" },
  { holder: "M. Dela Cruz", seats: ["H-20"], paidAt: "2026-11-24T11:12:00+08:00", card: "5143" },
];
