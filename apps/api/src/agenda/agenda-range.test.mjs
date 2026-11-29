import assert from 'node:assert/strict';
import test from 'node:test';
import { endOfAgendaDay } from './agenda-range.ts';

test('includes all instants during the requested final calendar day', () => {
  const upper = endOfAgendaDay(new Date('2026-11-07T00:00:00.000Z'));
  assert.equal(upper.toISOString(), '2026-11-07T23:59:59.999Z');
  assert.ok(new Date('2026-11-07T21:30:00.000Z') <= upper);
  assert.ok(new Date('2026-11-08T00:00:00.000Z') > upper);
});

test('handles leap day and year boundary', () => {
  assert.equal(endOfAgendaDay(new Date('2028-02-29T00:00:00Z')).toISOString(), '2028-02-29T23:59:59.999Z');
  assert.equal(endOfAgendaDay(new Date('2026-12-31T00:00:00Z')).toISOString(), '2026-12-31T23:59:59.999Z');
});
