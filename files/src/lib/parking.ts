// Booking rules and formatting. No React or network code, so it is easy to test.

export type SlotStatus = "empty" | "occupied" | "booked";
export type BookingStatus = "active" | "completed" | "cancelled";

export interface Area {
  id: string;
  name: string;
  total: number;
  free: number;
}

export interface Location {
  id: string;
  name: string;
  city: string;
  address: string | null;
  areas: Area[];
}

export interface Slot {
  id: string;
  number: number;
  status: SlotStatus;
}

export interface Booking {
  id: string;
  slotId: string;
  slotNumber: number;
  areaId: string;
  areaName: string;
  locationId: string;
  locationName: string;
  city: string;
  vehicle: string | null;
  bookedAt: string;
  minutes: number;
  status: BookingStatus;
  fine: number;
}

export const FINE_PER_HOUR = 100;
export const CANCEL_WINDOW_MINUTES = 15;
export const MAX_STAY_MINUTES = 24 * 60;

const MINUTE = 60_000;

type Timed = Pick<Booking, "bookedAt" | "minutes">;

export const expiresAt = (b: Timed) => new Date(b.bookedAt).getTime() + b.minutes * MINUTE;

/** Rs 100 for every started hour past the booked time. The database applies the same rule. */
export function overtimeFine(b: Timed, now = Date.now()): number {
  const late = now - expiresAt(b);
  return late > 0 ? Math.ceil(late / (60 * MINUTE)) * FINE_PER_HOUR : 0;
}

export const canCancel = (b: Timed, now = Date.now()) =>
  now - new Date(b.bookedAt).getTime() <= CANCEL_WINDOW_MINUTES * MINUTE;

export function duration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export function timeLeft(b: Timed, now = Date.now()): { late: boolean; text: string } {
  const diff = expiresAt(b) - now;
  return { late: diff < 0, text: duration(Math.floor(Math.abs(diff) / MINUTE)) };
}

export const clock = (t: number | string) =>
  new Date(t).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

export const day = (t: number | string) =>
  new Date(t).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

export const cleanPlate = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
export const validPlate = (plate: string) => /^[A-Z0-9]{4,12}$/.test(plate);

/** TN01AB1234 becomes "TN 01 AB 1234"; other formats are left as typed. */
export function showPlate(plate: string): string {
  const m = /^([A-Z]{2})(\d{1,2})([A-Z]{0,3})(\d{4})$/.exec(plate);
  return m ? m.slice(1).filter(Boolean).join(" ") : plate;
}

export const ticketCode = (id: string) => id.replace(/-/g, "").slice(0, 8).toUpperCase();

// Code 39: nine bars and spaces per character, three of them wide.
const CODE39: Record<string, string> = {
  "0": "nnnwwnwnn", "1": "wnnwnnnnw", "2": "nnwwnnnnw", "3": "wnwwnnnnn",
  "4": "nnnwwnnnw", "5": "wnnwwnnnn", "6": "nnwwwnnnn", "7": "nnnwnnwnw",
  "8": "wnnwnnwnn", "9": "nnwwnnwnn", A: "wnnnnwnnw", B: "nnwnnwnnw",
  C: "wnwnnwnnn", D: "nnnnwwnnw", E: "wnnnwwnnn", F: "nnwnwwnnn",
  "*": "nwnnwnwnn",
};

export function barcode(code: string): { bars: { x: number; w: number }[]; width: number } {
  const bars: { x: number; w: number }[] = [];
  let x = 0;
  for (const ch of `*${code}*`) {
    const pattern = CODE39[ch];
    if (!pattern) throw new Error(`Code 39 can't encode "${ch}" here`);
    [...pattern].forEach((p, i) => {
      const w = p === "w" ? 3 : 1;
      if (i % 2 === 0) bars.push({ x, w });
      x += w;
    });
    x += 1;
  }
  return { bars, width: x - 1 };
}
