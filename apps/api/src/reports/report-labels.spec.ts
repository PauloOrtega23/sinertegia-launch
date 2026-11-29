import assert from "node:assert/strict";
import test from "node:test";
import { projectStatusLabel, requestStatusLabel, taskStatusLabel } from "./report-labels";

test("report exports distinguish planned projects from pending tasks", () => {
  assert.equal(projectStatusLabel("PLANNED"), "Planeado");
  assert.equal(taskStatusLabel("PENDING"), "Pendiente");
  assert.equal(requestStatusLabel("PENDING"), "Pendiente");
});

test("report export labels fall back safely for future states", () => {
  assert.equal(projectStatusLabel("FUTURE_STATE"), "FUTURE_STATE");
  assert.equal(taskStatusLabel("FUTURE_STATE"), "FUTURE_STATE");
});
