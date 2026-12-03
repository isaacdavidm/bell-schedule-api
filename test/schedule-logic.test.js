const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
    timeToMinutes, minutesToTime, formatPeriodName, getPeriodStatus,
    getNextSchoolDayInfo, groupHolidays, getNextHolidayInfo
} = require('../lib/schedule-logic');

// A small, made-up calendar so these tests don't break when scheduleData.json changes.
// Nov 2026: the 2nd is a Monday, the 7th-8th are a weekend.
const data = {
    schedule: {
        period_times: {
            '1': { start: '09:00', end: '10:00' },
            passing_period_1: { start: '10:00', end: '10:05' },
            '2': { start: '10:05', end: '11:00' },
            lunch: { start: '11:00', end: '12:00' }
        }
    },
    holidays: [
        { date: '2026-11-05', name: 'Conferences', type: 'school_holiday' },
        { date: '2026-11-06', name: 'Conferences', type: 'school_holiday' },
        // Two entries with the same name, separated only by a weekend: one break
        { date: '2026-12-18', name: 'Winter Break', type: 'school_holiday' },
        { date: '2026-12-21', name: 'Winter Break', type: 'school_holiday' },
        // Same name again, but school days in between: a separate break
        { date: '2027-01-15', name: 'Winter Break', type: 'school_holiday' }
    ],
    special_schedules: [
        {
            date: '2026-11-04',
            name: 'Half Day',
            schedule_override: {
                period_times: {
                    '1': { start: '09:00', end: '09:30' },
                    assembly: { start: '09:30', end: '10:30' }
                }
            }
        }
    ]
};

test('timeToMinutes and minutesToTime round-trip', () => {
    assert.equal(timeToMinutes('10:15'), 615);
    assert.equal(minutesToTime(615), '10:15');
    assert.equal(minutesToTime(5), '00:05');
});

test('formatPeriodName labels numbers, passing periods, and other keys', () => {
    assert.deepEqual(formatPeriodName('4'), { id: '4', name: 'Period 4' });
    assert.deepEqual(formatPeriodName('passing_period_2'), { id: 'passing_period_2', name: 'Passing Period' });
    assert.deepEqual(formatPeriodName('extended_homeroom'), { id: 'extended_homeroom', name: 'Extended Homeroom' });
});

test('getPeriodStatus: in a period, with the next one', () => {
    const r = getPeriodStatus(data, '2026-11-03', '09:45');
    assert.equal(r.status, 'in_period');
    assert.deepEqual(r.current_period, { id: '1', name: 'Period 1', end_time: '10:00', minutes_left: 15 });
    assert.deepEqual(r.next_period, { id: 'passing_period_1', name: 'Passing Period', start_time: '10:00', minutes_until: 15 });
});

test('getPeriodStatus: a period starts at its start time and ends at its end time', () => {
    assert.equal(getPeriodStatus(data, '2026-11-03', '09:00').current_period.id, '1');
    assert.equal(getPeriodStatus(data, '2026-11-03', '10:00').current_period.id, 'passing_period_1');
});

test('getPeriodStatus: last period has no next period', () => {
    const r = getPeriodStatus(data, '2026-11-03', '11:30');
    assert.equal(r.current_period.id, 'lunch');
    assert.equal(r.next_period.id, null);
});

test('getPeriodStatus: before and after school', () => {
    const before = getPeriodStatus(data, '2026-11-03', '08:00');
    assert.equal(before.status, 'before_school');
    assert.equal(before.current_period.id, null);
    assert.deepEqual(before.next_period, { id: '1', name: 'Period 1', start_time: '09:00', minutes_until: 60 });

    const after = getPeriodStatus(data, '2026-11-03', '12:00');
    assert.equal(after.status, 'after_school');
    assert.equal(after.next_period.id, null);
});

test('getPeriodStatus: weekend', () => {
    const r = getPeriodStatus(data, '2026-11-07', '10:00');
    assert.equal(r.status, 'no_school');
    assert.equal(r.reason, 'weekend');
    assert.equal(r.holiday, null);
});

test('getPeriodStatus: holiday', () => {
    const r = getPeriodStatus(data, '2026-11-05', '10:00');
    assert.equal(r.status, 'no_school');
    assert.equal(r.reason, 'holiday');
    assert.equal(r.holiday, 'Conferences');
});

test('getPeriodStatus: special schedule replaces regular period times', () => {
    const r = getPeriodStatus(data, '2026-11-04', '10:00');
    assert.equal(r.status, 'in_period');
    assert.equal(r.special_schedule, 'Half Day');
    assert.equal(r.current_period.id, 'assembly');
    // 10:40 is Period 2 on a normal day, but after school on the half day
    assert.equal(getPeriodStatus(data, '2026-11-04', '10:40').status, 'after_school');
});

test('getPeriodStatus: every response has the same fields', () => {
    const keys = ['status', 'date', 'time', 'reason', 'holiday', 'special_schedule', 'current_period', 'next_period'];
    for (const [date, time] of [['2026-11-03', '09:30'], ['2026-11-07', '09:30'], ['2026-11-05', '09:30'], ['2026-11-03', '20:00']]) {
        assert.deepEqual(Object.keys(getPeriodStatus(data, date, time)), keys);
    }
});

test('getNextSchoolDayInfo: tomorrow on a normal weekday', () => {
    assert.deepEqual(getNextSchoolDayInfo(data, '2026-11-02'), { date: '2026-11-03', day: 'Tuesday', is_tomorrow: true, days_away: 1 });
});

test('getNextSchoolDayInfo: skips holidays and the weekend', () => {
    // Thu 5 and Fri 6 are holidays, Sat 7 and Sun 8 are the weekend
    assert.deepEqual(getNextSchoolDayInfo(data, '2026-11-04'), { date: '2026-11-09', day: 'Monday', is_tomorrow: false, days_away: 5 });
});

test('getNextSchoolDayInfo: returns null if there is no school for 90 days', () => {
    const holidays = [];
    for (let i = 0; i < 100; i++) {
        const d = new Date(Date.UTC(2026, 10, 3 + i));
        holidays.push({ date: d.toISOString().slice(0, 10), name: 'Closed', type: 'school_holiday' });
    }
    assert.equal(getNextSchoolDayInfo({ ...data, holidays }, '2026-11-02'), null);
});

test('groupHolidays merges same-name entries split only by weekends', () => {
    const breaks = groupHolidays(data);
    assert.deepEqual(breaks.map(b => [b.name, b.start_date, b.end_date]), [
        ['Conferences', '2026-11-05', '2026-11-06'],
        ['Winter Break', '2026-12-18', '2026-12-21'],
        ['Winter Break', '2027-01-15', '2027-01-15']
    ]);
});

test('groupHolidays works when holidays are listed out of order', () => {
    const shuffled = { ...data, holidays: [...data.holidays].reverse() };
    assert.deepEqual(groupHolidays(shuffled), groupHolidays(data));
});

test('getNextHolidayInfo returns the whole break', () => {
    assert.deepEqual(getNextHolidayInfo(data, '2026-12-10'), {
        name: 'Winter Break',
        type: 'school_holiday',
        start_date: '2026-12-18',
        start_day: 'Friday',
        end_date: '2026-12-21',
        end_day: 'Monday',
        school_days_off: 2,
        is_tomorrow: false,
        days_until: 8,
        back_to_school: '2026-12-22'
    });
});

test('getNextHolidayInfo: is_tomorrow', () => {
    const r = getNextHolidayInfo(data, '2026-11-04');
    assert.equal(r.name, 'Conferences');
    assert.equal(r.is_tomorrow, true);
});

test('getNextHolidayInfo: inside a break returns the next one, not the current one', () => {
    assert.equal(getNextHolidayInfo(data, '2026-11-05').start_date, '2026-12-18');
});

test('getNextHolidayInfo: returns null after the last holiday', () => {
    assert.equal(getNextHolidayInfo(data, '2027-01-15'), null);
});
