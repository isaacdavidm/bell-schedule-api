const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../server');

// Start the real Express app on a random free port and call it over HTTP.
// These use the real scheduleData.json, so they match the examples in the README.
let server, baseUrl;

before(() => new Promise(resolve => {
    server = app.listen(0, () => {
        baseUrl = `http://localhost:${server.address().port}`;
        resolve();
    });
}));

after(() => new Promise(resolve => server.close(resolve)));

async function get(path) {
    const res = await fetch(baseUrl + path);
    return { status: res.status, body: await res.json() };
}

test('GET /api/period?at= returns the period at that moment', async () => {
    const { status, body } = await get('/api/period?at=2026-11-03T10:15');
    assert.equal(status, 200);
    assert.equal(body.status, 'in_period');
    assert.equal(body.current_period.id, 'passing_period_1');
    assert.equal(body.next_period.id, 'homeroom');
});

test('GET /api/period with no "at" uses the current Madrid time', async () => {
    const { status, body } = await get('/api/period');
    assert.equal(status, 200);
    assert.match(body.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(body.time, /^\d{2}:\d{2}$/);
});

test('GET /api/period rejects a badly formatted "at" with 400', async () => {
    for (const at of ['2026-11-03', '2026-11-03 10:15', '10:15', 'tomorrow']) {
        const { status, body } = await get(`/api/period?at=${encodeURIComponent(at)}`);
        assert.equal(status, 400, at);
        assert.match(body.error, /Invalid "at" parameter/);
    }
});

test('GET /api/period rejects a date or time that does not exist with 400', async () => {
    for (const at of ['2026-02-30T10:00', '2026-11-03T24:00', '2026-11-03T10:60']) {
        const { status, body } = await get(`/api/period?at=${at}`);
        assert.equal(status, 400, at);
        assert.match(body.error, /is not a real date and time/);
    }
});

test('GET /api/next-school-day skips holidays and weekends', async () => {
    const { status, body } = await get('/api/next-school-day?date=2026-11-04');
    assert.equal(status, 200);
    assert.deepEqual(body, { date: '2026-11-09', day: 'Monday', is_tomorrow: false, days_away: 5 });
});

test('GET /api/next-holiday merges Winter Break into one result', async () => {
    const { status, body } = await get('/api/next-holiday?date=2026-12-10');
    assert.equal(status, 200);
    assert.equal(body.name, 'Winter Break');
    assert.equal(body.start_date, '2026-12-21');
    assert.equal(body.end_date, '2027-01-06');
    assert.equal(body.school_days_off, 13);
    assert.equal(body.back_to_school, '2027-01-07');
});

test('GET /api/next-holiday returns 404 after the last holiday', async () => {
    const { status, body } = await get('/api/next-holiday?date=2027-12-31');
    assert.equal(status, 404);
    assert.equal(body.error, 'No upcoming holiday found.');
});

test('"date" endpoints reject bad formats and impossible dates with 400', async () => {
    for (const path of ['/api/next-school-day', '/api/next-holiday']) {
        let r = await get(`${path}?date=03-11-2026`);
        assert.equal(r.status, 400);
        assert.match(r.body.error, /Invalid "date" parameter/);

        r = await get(`${path}?date=2026-02-30`);
        assert.equal(r.status, 400);
        assert.match(r.body.error, /is not a real date/);
    }
});
