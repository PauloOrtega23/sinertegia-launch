import test from "node:test";
import assert from "node:assert/strict";
import { meetingInterval, meetingNextState } from "./meeting-workflow.ts";

test("fechas deben incorporar zona horaria y fin posterior", () => {
  assert.throws(() => meetingInterval("2026-11-08T14:00", "2026-11-08T15:00Z"));
  assert.throws(() => meetingInterval("2026-11-08T14:00Z", "2026-11-08T14:00Z"));
  assert.throws(() => meetingInterval("2026-02-30T14:00Z", "2026-02-30T16:00Z")); // febrero no tiene día 30
  const interval = meetingInterval("2026-11-08T14:00:00-06:00", "2026-11-08T15:30:00-06:00");
  assert.equal(interval.start.toISOString(), "2026-11-08T20:00:00.000Z");
});
test("contrapropuesta no queda confirmada por quien la ofrece", () => {
  assert.equal(meetingNextState("PROPOSED", "COUNTER"), "COUNTERPROPOSED");
  assert.equal(meetingNextState("COUNTERPROPOSED", "ACCEPT_ALTERNATIVE"), "CONFIRMED");
  assert.throws(() => meetingNextState("COUNTERPROPOSED", "ACCEPT"));
});
test("rechazadas y confirmadas no admiten respuestas duplicadas", () => {
  assert.equal(meetingNextState("PROPOSED", "ACCEPT"), "CONFIRMED");
  assert.equal(meetingNextState("PROPOSED", "REJECT"), "REJECTED");
  assert.throws(() => meetingNextState("REJECTED", "COUNTER"));
  assert.throws(() => meetingNextState("CONFIRMED", "ACCEPT_ALTERNATIVE"));
});
