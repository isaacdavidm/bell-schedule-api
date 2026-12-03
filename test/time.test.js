const { test } = require('node:test');
const assert = require('node:assert/strict');
const { getMadridNow, getDayOfWeek, getDayName, addDays, daysBetween, isValidDate, isValidTime } = require('../lib/time');

test('getMadridNow converts UTC to Madrid winter time (UTC+1)', () => {
    assert.deepEqual(getMadridNow(new Date('2026-11-03T09:15:00Z')), { dateString: '2026-11-03', timeString: '10:15' });
});

test('getMadridNow converts UTC to Madrid summer time (UTC+2)', () => {
    assert.deepEqual(getMadridNow(new Date('2026-06-15T09:15:00Z')), { dateString: '2026-06-15', timeString: '11:15' });
});

test('getMadridNow rolls over to the next Madrid day near midnight UTC', () => {
    // 23:30 UTC on Monday is already 00:30 Tuesday in Madrid
    assert.deepEqual(getMadridNow(new Date('2026-11-02T23:30:00Z')), { dateString: '2026-11-03', timeString: '00:30' });
});

test('getMadridNow shows midnight as 00, not 24', () => {
    assert.equal(getMadridNow(new Date('2026-11-02T23:00:00Z')).timeString, '00:00');
});

test('getDayOfWeek and getDayName', () => {
    assert.equal(getDayOfWeek('2026-11-01'), 0);
    assert.equal(getDayOfWeek('2026-11-07'), 6);
    assert.equal(getDayName('2026-11-03'), 'Tuesday');
});

test('addDays crosses month, year, and leap-day boundaries', () => {
    assert.equal(addDays('2026-11-30', 1), '2026-12-01');
    assert.equal(addDays('2026-12-31', 1), '2027-01-01');
    assert.equal(addDays('2028-02-28', 1), '2028-02-29');
    assert.equal(addDays('2026-11-03', -3), '2026-10-31');
});

test('daysBetween counts whole days, including across the clock change', () => {
    assert.equal(daysBetween('2026-11-03', '2026-11-05'), 2);
    assert.equal(daysBetween('2026-10-24', '2026-10-26'), 2); // Europe falls back on Oct 25
    assert.equal(daysBetween('2026-11-05', '2026-11-03'), -2);
});

test('isValidDate accepts real dates and rejects impossible ones', () => {
    assert.equal(isValidDate('2026-11-03'), true);
    assert.equal(isValidDate('2028-02-29'), true);
    assert.equal(isValidDate('2026-02-29'), false);
    assert.equal(isValidDate('2026-02-30'), false);
    assert.equal(isValidDate('2026-13-01'), false);
    assert.equal(isValidDate('2026-11-00'), false);
});

test('isValidTime accepts 00:00 to 23:59 only', () => {
    assert.equal(isValidTime('00:00'), true);
    assert.equal(isValidTime('23:59'), true);
    assert.equal(isValidTime('24:00'), false);
    assert.equal(isValidTime('12:60'), false);
});
