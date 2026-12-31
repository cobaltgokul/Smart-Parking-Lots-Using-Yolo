import { supabase } from "./supabase";
import { demoApi } from "./demo";
import type { Booking, Location, Slot } from "./parking";

/** Everything the screens need. The live and demo versions both follow this. */
export interface Api {
  locations(): Promise<Location[]>;
  slots(areaId: string): Promise<Slot[]>;
  bookings(): Promise<Booking[]>;
  book(slotId: string, minutes: number, vehicle: string): Promise<string>;
  end(bookingId: string): Promise<number>;
  extend(bookingId: string, minutes: number): Promise<void>;
  cancel(bookingId: string): Promise<void>;
  /** Calls back whenever a bay changes. Returns a function that stops watching. */
  watch(onChange: () => void): () => void;
  /** Replaces an area's bays with the ones seen in a photo: true means taken. Booked bays stay booked. */
  saveScan(areaId: string, taken: boolean[]): Promise<void>;
}

export const SETUP_HINT = "The database setup isn't finished. Run supabase/setup.sql in the Supabase SQL Editor.";

function check<T>({ data, error }: { data: T; error: { message: string; code?: string } | null }): NonNullable<T> {
  if (error) {
    // PostgREST and Postgres codes for a missing function, table, column or grant.
    const unfinished = ["PGRST202", "PGRST204", "PGRST205", "42P01", "42703", "42501"];
    if (error.code && unfinished.includes(error.code)) throw new Error(SETUP_HINT);
    if (/fetch/i.test(error.message)) throw new Error("Can't reach the server. Check your internet connection.");
    throw new Error(error.message);
  }
  return data as NonNullable<T>;
}

type LocationRow = {
  id: string;
  name: string;
  city: string;
  address: string | null;
  parking_areas: { id: string; name: string; parking_slots: { status: string }[] }[];
};

type BookingRow = {
  id: string;
  slot_id: string;
  area_id: string;
  vehicle_no: string | null;
  booked_at: string;
  duration_minutes: number;
  status: Booking["status"];
  fine_amount: number;
  parking_slots: { slot_number: number };
  parking_areas: { name: string; locations: { id: string; name: string; city: string } };
};

const liveApi: Api = {
  async locations() {
    const rows = check(
      await supabase
        .from("locations")
        .select("id, name, city, address, parking_areas(id, name, parking_slots(status))")
        .order("name")
        .returns<LocationRow[]>(),
    );
    return rows.map((l) => ({
      id: l.id,
      name: l.name,
      city: l.city,
      address: l.address,
      areas: l.parking_areas
        .map((a) => ({
          id: a.id,
          name: a.name,
          total: a.parking_slots.length,
          free: a.parking_slots.filter((s) => s.status === "empty").length,
        }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    }));
  },

  async slots(areaId) {
    const rows = check(
      await supabase.from("parking_slots").select("id, slot_number, status").eq("area_id", areaId).order("slot_number"),
    );
    return rows.map((s) => ({ id: s.id, number: s.slot_number, status: s.status }));
  },

  async bookings() {
    const rows = check(
      await supabase
        .from("bookings")
        .select("*, parking_slots(slot_number), parking_areas(name, locations(id, name, city))")
        .order("booked_at", { ascending: false })
        .returns<BookingRow[]>(),
    );
    return rows.map((b) => ({
      id: b.id,
      slotId: b.slot_id,
      slotNumber: b.parking_slots.slot_number,
      areaId: b.area_id,
      areaName: b.parking_areas.name,
      locationId: b.parking_areas.locations.id,
      locationName: b.parking_areas.locations.name,
      city: b.parking_areas.locations.city,
      vehicle: b.vehicle_no ?? null,
      bookedAt: b.booked_at,
      minutes: b.duration_minutes,
      status: b.status,
      fine: Number(b.fine_amount),
    }));
  },

  async book(slotId, minutes, vehicle) {
    return check(await supabase.rpc("book_slot", { p_slot: slotId, p_minutes: minutes, p_vehicle: vehicle }));
  },
  async end(id) {
    return Number(check(await supabase.rpc("end_booking", { p_booking: id })));
  },
  async extend(id, minutes) {
    check(await supabase.rpc("extend_booking", { p_booking: id, p_minutes: minutes }));
  },
  async cancel(id) {
    check(await supabase.rpc("cancel_booking", { p_booking: id }));
  },

  watch(onChange) {
    const channel = supabase
      .channel(`bays-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "parking_slots" }, onChange)
      .subscribe();
    return () => void supabase.removeChannel(channel);
  },

  async saveScan(areaId, taken) {
    check(await supabase.rpc("save_scan", { p_area: areaId, p_taken: taken }));
  },
};

export const getApi = (demo: boolean): Api => (demo ? demoApi : liveApi);
