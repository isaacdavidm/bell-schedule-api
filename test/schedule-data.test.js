const { test } = require('node:test');
const assert = require('node:assert/strict');
const data = require('../scheduleData.json');
const { isValidDate, getDayName } = require('../lib/time');
const { getHoliday } = require('../lib/schedule-logic');

// Checks on the calendar data itself. A typo here doesn't crash anything,
// the API just silently gives the wrong answer for that day.

test('every holiday date is a real date', () => {
    const bad = data.holidays.filter(h => !isValidDate(h.date)).map(h => h.date);
    assert.deepEqual(bad, []);
});

test('every period ends after it starts', () => {
    const all = [['regular', data.schedule.period_times],
        ...data.special_schedules.map(s => [s.date, s.schedule_override.period_times])];
    for (const [label, periods] of all) {
        for (const [key, { start, end }] of Object.entries(periods)) {
            assert.ok(start < end, `${label} ${key}: ${start}-${end}`);
        }
    }
});

// The three tests below fail on the current data. They're marked "todo" so they
// show up in the output without failing the run. Remove the todo once the data is fixed.

test('every special schedule date is a real date', { todo: 'fix "20267-01-26" typo in scheduleData.json' }, () => {
    const bad = data.special_schedules.filter(s => !isValidDate(s.date)).map(s => s.date);
    assert.deepEqual(bad, []);
});

test('no special schedule falls on a weekend', { todo: 'three special schedules are on Saturdays' }, () => {
    const bad = data.special_schedules
        .filter(s => isValidDate(s.date) && ['Saturday', 'Sunday'].includes(getDayName(s.date)))
        .map(s => `${s.date} (${getDayName(s.date)}) ${s.name}`);
    assert.deepEqual(bad, []);
});

test('no date is both a holiday and a special schedule', { todo: 'Jan 28-29 2027 are both' }, () => {
    const bad = data.special_schedules.filter(s => getHoliday(data, s.date)).map(s => `${s.date} ${s.name}`);
    assert.deepEqual(bad, []);
});
