import test from "node:test";
import assert from "node:assert/strict";
import { formatPlannedPublication } from "../lib/reviewerInbox.ts";

test("la fecha planificada conserva el día y la hora local informados por el backend", () => {
  const formatted = formatPlannedPublication("2026-12-10T21:00:00.123456");
  assert.match(formatted, /10.*dic.*2026/i);
  assert.match(formatted, /9:00|21:00/);
});

test("no muestra fechas ausentes, imposibles o con desplazamiento horario", () => {
  for (const value of [
    null,
    "",
    "2026-02-30T12:00:00",
    "2026-12-10T25:00:00",
    "2026-12-10T21:00:00Z",
    "texto",
  ]) {
    assert.equal(formatPlannedPublication(value), null);
  }
});
