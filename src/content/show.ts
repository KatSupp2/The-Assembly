export const ABOUT_THE_SET =
  "Two violins, a viola and a cello, played without amplification in a half-moon hall shaped so that every chair hears the strings the same way.";

export interface ProgrammeItem {
  composer: string;
  work: string;
  duration: string;
}

export const PROGRAMME: (ProgrammeItem | null)[] = [
  { composer: "Joseph Haydn", work: "String Quartet in B-flat major, Op. 76 No. 4, “Sunrise”", duration: "22 min" },
  { composer: "Claude Debussy", work: "String Quartet in G minor, Op. 10", duration: "25 min" },
  null,
  { composer: "Antonín Dvořák", work: "String Quartet No. 12 in F major, Op. 96, “American”", duration: "27 min" },
];

export interface FaqItem {
  q: string;
  a: string;
}

export const FAQ: FaqItem[] = [
  { q: "What time should I arrive?", a: "Doors open at 7:00 PM. Please be seated by 7:50 PM. Latecomers are seated at a pause between pieces." },
  { q: "Is there a dress code?", a: "There is no dress code. Most guests come smart casual." },
  { q: "When should I applaud?", a: "At the end of each piece, not between its movements. If unsure, wait until the quartet lowers their bows." },
  { q: "Can I take photos or videos?", a: "Not during the music. Photos are welcome during the final bows." },
];

export const FAQ_MORE: FaqItem[] = [
  { q: "How do I get in?", a: "Show your ticket at the door, on your phone or printed. Each ticket admits one person to its seat." },
  { q: "How do I get to the hall?", a: "Pay parking is on site. The nearest train station is Ayala (MRT-3), a 10-minute walk." },
  { q: "Can I bring a bag?", a: "Small bags only (about A4 size or smaller). Larger items can be left at the cloakroom." },
  { q: "Is there food and drink?", a: "The foyer serves wine, coffee and light bites before the concert and during the interval. Drinks stay in the foyer." },
  { q: "Can children come?", a: "Yes, from age 7. Guests under 12 must be with an adult, and every guest needs their own ticket." },
  { q: "Is the hall accessible?", a: "Yes. There is step-free entry from the street and an accessible restroom. Ask our staff at the door for seating help." },
];
