// Checks the /api/v1 contract from the lab final paper.
process.env.LOG_LEVEL = 'silent';
const assert = require('assert');
const { server } = require('../server');

const check = (name, actual, expected) => {
  assert.deepStrictEqual(actual, expected, `FAILED: ${name}`);
  console.log(`  ✓ ${name}`);
};

(async () => {
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}/api/v1`;
  const call = async (method, path, token, body) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', 'x-correlation-id': 'test-1', ...(token && { Authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
    });
    return { status: res.status, body: await res.json(), headers: res.headers };
  };
  const login = (username, password = 'pass1234') => call('POST', '/auth/login', null, { username, password });

  console.log('API v1');
  const s = await login('student1');
  const student = s.body.accessToken;
  const staff = (await login('staff1')).body.accessToken;
  check('login returns the role', s.body.user.role, 'student');
  check('wrong password -> 401', (await login('student1', 'x')).status, 401);
  check('missing username -> 401', (await login(undefined)).status, 401);

  const list = await call('GET', '/resources?page=2&limit=5');
  check('public list has meta', list.body.meta, { page: 2, limit: 5, total: 24, totalPages: 5 });
  check('page size is respected', list.body.data.length, 5);
  check('search filters', (await call('GET', '/resources?q=sana')).body.meta.total, 6);
  check('one resource -> 200', (await call('GET', '/resources/slot-1')).body.available, true);
  check('unknown resource -> 404', (await call('GET', '/resources/nope')).status, 404);
  check('correlation id is echoed', list.headers.get('x-correlation-id'), 'test-1');

  const booking = { resourceId: 'slot-1', reason: 'Fever' };
  check('booking without login -> 401', (await call('POST', '/bookings', null, booking)).status, 401);
  check('booking as staff -> 403', (await call('POST', '/bookings', staff, booking)).status, 403);
  check('invalid booking -> 422', (await call('POST', '/bookings', student, {})).status, 422);
  const created = await call('POST', '/bookings', student, booking);
  check('valid booking -> 201', created.status, 201);
  const again = await call('POST', '/bookings', student, booking);
  check('taken slot -> 409 with message', [again.status, again.body.message], [409, 'Slot already taken']);
  check('my bookings', (await call('GET', '/bookings/mine', student)).body.data.map((b) => b.resourceId), ['slot-1']);
  check('my bookings as staff -> 403', (await call('GET', '/bookings/mine', staff)).status, 403);

  const patch = (token, status) => call('PATCH', `/bookings/${created.body.id}/status`, token, { status });
  check('status change as student -> 403', (await patch(student, 'confirmed')).status, 403);
  check('staff confirms -> 200', (await patch(staff, 'confirmed')).body.status, 'confirmed');
  check('backwards -> 422', (await patch(staff, 'pending')).status, 422);
  check('unknown status -> 422', (await patch(staff, 'xyz')).status, 422);

  console.log('\nAll v1 checks passed.');
  process.exit(0);
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
