import test from "node:test";
import assert from "node:assert/strict";
import { mayConfirmDeliverable } from "./deliverable-feedback.ts";
test("no aprobar sin publicación explícita, respuesta cliente positiva y decisión interna",()=>{
  const positive = { decision:"APPROVE",createdAt:new Date("2026-11-07") };
  assert.equal(mayConfirmDeliverable(false,"SUBMITTED",positive),false);
  assert.equal(mayConfirmDeliverable(true,"SUBMITTED",null),false);
  assert.equal(mayConfirmDeliverable(true,"SUBMITTED",{...positive,decision:"CHANGES_REQUESTED"}),false);
  assert.equal(mayConfirmDeliverable(true,"SUBMITTED",positive),true);
  assert.equal(mayConfirmDeliverable(true,"APPROVED",positive),false);
});
