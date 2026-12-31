import test from "node:test";
import assert from "node:assert/strict";
import { barcode, canCancel, cleanPlate, duration, overtimeFine, showPlate, ticketCode, timeLeft } from "./parking.ts";

const start = Date.parse("2026-01-01T10:00:00Z");
const stay = { bookedAt: new Date(start).toISOString(), minutes: 60 };
const at = (minutes: number) => start + minutes * 60_000;

test("no fine up to the last booked minute", () => {
  assert.equal(overtimeFine(stay, at(0)), 0);
  assert.equal(overtimeFine(stay, at(60)), 0);
});

test("every started overtime hour costs 100", () => {
  assert.equal(overtimeFine(stay, at(61)), 100);
  assert.equal(overtimeFine(stay, at(120)), 100);
  assert.equal(overtimeFine(stay, at(121)), 200);
});

test("cancelling closes after 15 minutes", () => {
  assert.equal(canCancel(stay, at(15)), true);
  assert.equal(canCancel(stay, at(16)), false);
});

test("time left switches to overtime", () => {
  assert.deepEqual(timeLeft(stay, at(20)), { late: false, text: "40 min" });
  assert.deepEqual(timeLeft(stay, at(150)), { late: true, text: "1 h 30 min" });
});

test("durations read naturally", () => {
  assert.equal(duration(30), "30 min");
  assert.equal(duration(120), "2 h");
  assert.equal(duration(90), "1 h 30 min");
});

test("number plates are cleaned and spaced", () => {
  assert.equal(cleanPlate("tn-01 ab 1234"), "TN01AB1234");
  assert.equal(showPlate("TN01AB1234"), "TN 01 AB 1234");
  assert.equal(showPlate("CUSTOM1"), "CUSTOM1");
});

test("ticket barcode is valid Code 39", () => {
  assert.equal(ticketCode("8f3a21bc-0000-4000-8000-000000000000"), "8F3A21BC");
  // 10 characters x 15 units, plus 9 gaps; 5 bars per character.
  const { bars, width } = barcode("8F3A21BC");
  assert.equal(width, 159);
  assert.equal(bars.length, 50);
  assert.throws(() => barcode("?"));
});
