import assert from 'node:assert/strict';
import test from 'node:test';
import {
  addMonths, calendarDays, formatCalendarTitle, isValidDay,
  itemCalendarDate, itemOccursOnDay, navigateCalendar, todayInMexico, visibleRange,
} from '../lib/agenda-calendar.ts';

test('rejects invalid and nonexistent calendar days', () => {
  assert.equal(isValidDay('2026-02-29'), false);
  assert.equal(isValidDay('2028-02-29'), true);
  assert.equal(isValidDay('2026-11-07T00:00:00'), false);
  assert.equal(isValidDay('2026-13-01'), false);
});

test('month grid always contains 42 consecutive days starting Monday', () => {
  const days = calendarDays('month', '2026-11-07');
  assert.equal(days.length, 42);
  assert.equal(days[0], '2026-10-26');
  assert.equal(days[41], '2026-12-06');
});

test('week starts Monday and day view contains just selected day', () => {
  assert.deepEqual(calendarDays('week', '2026-11-08'), ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08']);
  assert.deepEqual(calendarDays('day', '2026-11-07'), ['2026-11-07']);
});

test('navigation clamps month-end and respects leap year', () => {
  assert.equal(addMonths('2028-01-31', 1), '2028-02-29');
  assert.equal(navigateCalendar('month', '2026-01-31', 1), '2026-02-28');
  assert.equal(navigateCalendar('week', '2026-11-07', 1), '2026-11-14');
  assert.equal(navigateCalendar('day', '2026-11-07', -1), '2026-11-06');
});

test('date ranges fetch extra day around event timezone boundaries', () => {
  assert.deepEqual(visibleRange('day', '2026-11-07'), { from:'2026-11-06', to:'2026-11-08' });
  assert.deepEqual(visibleRange('list', '2026-11-07'), { from:'2026-11-01', to:'2026-12-31' });
});

test('event is grouped by Mexican local date but task by deadline date', () => {
  const start = '2026-11-07T02:00:00.000Z';
  assert.equal(todayInMexico(new Date(start)), '2026-11-06');
  assert.equal(itemCalendarDate({type:'EVENT', start}), '2026-11-06');
  assert.equal(itemCalendarDate({type:'TASK', start}), '2026-11-07');
  assert.match(formatCalendarTitle('month', '2026-11-07'), /noviembre/i);
});


test('overnight events occupy both local days but not the exclusive end day', () => {
  const event = { type:'EVENT', start:'2026-11-07T04:00:00Z', end:'2026-11-07T09:00:00Z' };
  assert.equal(itemOccursOnDay(event, '2026-11-06'), true);
  assert.equal(itemOccursOnDay(event, '2026-11-07'), true);
  assert.equal(itemOccursOnDay(event, '2026-11-08'), false);
  const endsAtMidnight = { type:'EVENT', start:'2026-11-06T15:00:00Z', end:'2026-11-07T06:00:00Z' };
  assert.equal(itemOccursOnDay(endsAtMidnight, '2026-11-06'), true);
  assert.equal(itemOccursOnDay(endsAtMidnight, '2026-11-07'), false);
});
