// Demo mode: the same rules as supabase/setup.sql, kept in this browser only.
// It lets anyone try the app without an account or a backend.
import type { Api } from "./api";
import {
  canCancel, expiresAt, overtimeFine, MAX_STAY_MINUTES,
  type Booking, type Slot, type SlotStatus,
} from "./parking";

const KEY = "smartpark-demo-data";

const PLACES: [name: string, city: string, address: string, areas: [string, number][]][] = [
  ["Airport Terminal", "Hyderabad", "Terminal Approach", [["Long stay", 32], ["Short stay", 24]]],
  ["Central Station", "Chennai", "Station Road", [["Ground floor", 24], ["Level 1", 24], ["Level 2", 16]]],
  ["City Hospital", "Coimbatore", "Avinashi Road", [["Staff side", 16], ["Visitors", 16]]],
  ["Old Market Square", "Madurai", "Market Street", [["Open lot", 16]]],
  ["Riverside Mall", "Chennai", "River Road", [["Basement 1", 32], ["Basement 2", 24]]],
  ["Tech Park East", "Bengaluru", "Outer Ring Road", [["Block A", 24], ["Block B", 24]]],
];

interface Store {
  slots: Record<string, SlotStatus>;
  bookings: Booking[];
  /** Bay counts of areas that were changed by a photo scan. */
  scanned?: Record<string, number>;
}

const areaId = (l: number, a: number) => `${l}-${a}`;
const slotId = (area: string, n: number) => `${area}-${n}`;

function seed(): Store {
  const slots: Store["slots"] = {};
  PLACES.forEach(([name, , , areas], l) =>
    areas.forEach(([areaName, bays], a) => {
      for (let n = 1; n <= bays; n++) {
        slots[slotId(areaId(l, a), n)] = (n * 7 + name.length + areaName.length) % 11 < 5 ? "occupied" : "empty";
      }
    }),
  );
  return { slots, bookings: [] };
}

function read(): Store {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return JSON.parse(saved);
  } catch {
    // Unreadable data: start again below.
  }
  return seed();
}

const listeners = new Set<() => void>();

function write(store: Store) {
  localStorage.setItem(KEY, JSON.stringify(store));
  listeners.forEach((fn) => fn());
}

function active(store: Store, id: string): Booking {
  const b = store.bookings.find((x) => x.id === id && x.status === "active");
  if (!b) throw new Error("This booking is not active.");
  return b;
}

function slotsOf(store: Store, area: string): Slot[] {
  const [l, a] = area.split("-").map(Number);
  const bays = store.scanned?.[area] ?? PLACES[l]?.[3][a]?.[1] ?? 0;
  return Array.from({ length: bays }, (_, i) => {
    const id = slotId(area, i + 1);
    return { id, number: i + 1, status: store.slots[id] };
  });
}

export const demoApi: Api = {
  async locations() {
    const store = read();
    return PLACES.map(([name, city, address, areas], l) => ({
      id: String(l),
      name,
      city,
      address,
      areas: areas.map(([areaName], a) => {
        const slots = slotsOf(store, areaId(l, a));
        return {
          id: areaId(l, a),
          name: areaName,
          total: slots.length,
          free: slots.filter((s) => s.status === "empty").length,
        };
      }),
    }));
  },

  async slots(area) {
    return slotsOf(read(), area);
  },

  async bookings() {
    return read().bookings;
  },

  async book(id, minutes, vehicle) {
    const store = read();
    if (store.slots[id] !== "empty") throw new Error("That bay was just taken. Pick another one.");
    const [l, a, n] = id.split("-").map(Number);
    const [name, city, , areas] = PLACES[l];
    const booking: Booking = {
      id: crypto.randomUUID(),
      slotId: id,
      slotNumber: n,
      areaId: areaId(l, a),
      areaName: areas[a][0],
      locationId: String(l),
      locationName: name,
      city,
      vehicle,
      bookedAt: new Date().toISOString(),
      minutes,
      status: "active",
      fine: 0,
    };
    store.slots[id] = "booked";
    store.bookings.unshift(booking);
    write(store);
    return booking.id;
  },

  async end(id) {
    const store = read();
    const b = active(store, id);
    b.fine = overtimeFine(b);
    b.status = "completed";
    store.slots[b.slotId] = "empty";
    write(store);
    return b.fine;
  },

  async extend(id, minutes) {
    const store = read();
    const b = active(store, id);
    if (Date.now() > expiresAt(b)) throw new Error("Time is already up. End the stay to settle the fine.");
    if (b.minutes + minutes > MAX_STAY_MINUTES) throw new Error("A stay can be 24 hours at most.");
    b.minutes += minutes;
    write(store);
  },

  async cancel(id) {
    const store = read();
    const b = active(store, id);
    if (!canCancel(b)) throw new Error("You can cancel only in the first 15 minutes. End the stay instead.");
    b.status = "cancelled";
    store.slots[b.slotId] = "empty";
    write(store);
  },

  watch(onChange) {
    listeners.add(onChange);
    return () => void listeners.delete(onChange);
  },

  async saveScan(area, taken) {
    const store = read();
    taken.forEach((isTaken, i) => {
      const id = slotId(area, i + 1);
      if (store.slots[id] !== "booked") store.slots[id] = isTaken ? "occupied" : "empty";
    });
    // Never drop a bay somebody has booked.
    const lastBooked = Math.max(0, ...slotsOf(store, area).filter((s) => s.status === "booked").map((s) => s.number));
    for (let n = taken.length + 1; n <= lastBooked; n++) store.slots[slotId(area, n)] ??= "occupied";
    store.scanned = { ...store.scanned, [area]: Math.max(taken.length, lastBooked) };
    write(store);
  },
};
