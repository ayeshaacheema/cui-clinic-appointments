// End-to-end smoke test: RBAC, CRUD, caching, 409 conflict rule, state machine, live events.
// Run: npm test
process.env.LOG_LEVEL = 'silent';
const assert = require('assert');
const { io: connectClient } = require('socket.io-client');
const { server } = require('../server');

let passed = 0;
const check = (name, cond) => {
  assert.ok(cond, `FAILED: ${name}`);
  console.log(`  ✓ ${name}`);
  passed++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}`;

  const call = async (method, path, token, body) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    let data = null;
    try { data = await res.json(); } catch { /* 204 */ }
    return { status: res.status, data, headers: res.headers };
  };
  const login = async (email, password) => (await call('POST', '/api/auth/login', null, { email, password })).data.token;

  const admin = await login('admin@cui.edu.pk', 'admin123');
  const staff = await login('staff@cui.edu.pk', 'staff123');
  const ali = await login('ali@cui.edu.pk', 'student123');
  const sara = await login('sara@cui.edu.pk', 'student123');
  const aliId = (await call('GET', '/api/auth/me', ali)).data.id;

  const start = new Date(Date.now() + 2 * 24 * 3600 * 1000);
  start.setMinutes(0, 0, 0);
  const at = (min) => new Date(start.getTime() + min * 60000).toISOString();

  console.log('Auth & RBAC');
  check('no token -> 401', (await call('GET', '/api/slots')).status === 401);
  check('wrong password -> 401', (await call('POST', '/api/auth/login', null, { email: 'ali@cui.edu.pk', password: 'x' })).status === 401);
  check('student creating slot -> 403', (await call('POST', '/api/slots', ali, { doctor: 'X', clinic: 'Y', startTime: at(0), endTime: at(20) })).status === 403);
  check('student listing users -> 403', (await call('GET', '/api/users', ali)).status === 403);
  check('admin listing users -> 200', (await call('GET', '/api/users', admin)).status === 200);

  console.log('Slots CRUD + caching');
  const created = await call('POST', '/api/slots', staff, { doctor: 'Dr. Test', clinic: 'Room 9', startTime: at(0), endTime: at(20) });
  check('staff creates slot -> 201', created.status === 201 && created.data.available === true);
  const slotId = created.data.id;
  check('invalid slot -> 400', (await call('POST', '/api/slots', staff, { doctor: 'X', clinic: 'Y', startTime: at(20), endTime: at(0) })).status === 400);
  const r1 = await call('GET', '/api/slots', ali);
  const r2 = await call('GET', '/api/slots', sara);
  check('slot list: first MISS then HIT', r1.headers.get('x-cache') === 'MISS' && r2.headers.get('x-cache') === 'HIT');
  check('student can read one slot', (await call('GET', `/api/slots/${slotId}`, ali)).status === 200);
  await call('PUT', `/api/slots/${slotId}`, staff, { doctor: 'Dr. Test 2', clinic: 'Room 9', startTime: at(0), endTime: at(20) });
  const r3 = await call('GET', '/api/slots', ali);
  check('staff update invalidates cache (MISS + new data)', r3.headers.get('x-cache') === 'MISS' && r3.data.some((s) => s.doctor === 'Dr. Test 2'));

  console.log('Sockets');
  const connect = (token) =>
    new Promise((resolve, reject) => {
      const s = connectClient(base, { auth: { token }, transports: ['websocket'] });
      s.on('connect', () => resolve(s));
      s.on('connect_error', reject);
    });
  const unauth = await connect('bad').then(() => false).catch(() => true);
  check('socket without valid token rejected', unauth);
  const sockets = { ali: await connect(ali), sara: await connect(sara), staff: await connect(staff) };
  const events = { ali: [], sara: [], staff: [] };
  for (const [who, s] of Object.entries(sockets)) {
    s.on('appointment:updated', (a) => events[who].push(['appointment:updated', a]));
    s.on('slot:taken', (p) => events[who].push(['slot:taken', p]));
    s.on('slot:released', (p) => events[who].push(['slot:released', p]));
  }

  console.log('Appointments + 409 conflict rule');
  const slot2 = (await call('POST', '/api/slots', staff, { doctor: 'Dr. Test', clinic: 'Room 9', startTime: at(30), endTime: at(50) })).data.id;
  const a1 = await call('POST', '/api/appointments', ali, { slotId, reason: 'Fever' });
  check('student books slot -> 201 pending', a1.status === 201 && a1.data.status === 'pending');
  const taken = await call('POST', '/api/appointments', sara, { slotId });
  check('same slot again -> 409 "Slot already taken"', taken.status === 409 && taken.data.error === 'Slot already taken');
  const a2 = await call('POST', '/api/appointments', sara, { slotId: slot2, reason: 'Checkup' });
  check('different slot -> 201', a2.status === 201);
  check('staff cannot create appointment -> 403', (await call('POST', '/api/appointments', staff, { slotId: slot2 })).status === 403);
  check('unknown slot -> 404', (await call('POST', '/api/appointments', ali, { slotId: 'nope' })).status === 404);
  const r4 = await call('GET', `/api/slots/${slotId}`, sara);
  check('slot now shows available=false (cache invalidated)', r4.data.available === false);
  check('?available=true hides taken slots', !(await call('GET', '/api/slots?available=true', sara)).data.some((s) => s.id === slotId));

  console.log('Ownership');
  const aliList = await call('GET', '/api/appointments', ali);
  check('student list shows only own appointments', aliList.data.length === 1 && aliList.data[0].studentId === aliId);
  check('student cannot read another student appointment -> 403', (await call('GET', `/api/appointments/${a1.data.id}`, sara)).status === 403);
  check('student cannot cancel another student appointment -> 403', (await call('PATCH', `/api/appointments/${a1.data.id}/status`, sara, { status: 'cancelled' })).status === 403);
  check('staff lists all appointments', (await call('GET', '/api/appointments', staff)).data.length === 2);
  check('nested /slots/:id/appointments (staff) -> 1', (await call('GET', `/api/slots/${slotId}/appointments`, staff)).data.length === 1);
  check('nested URI forbidden for student -> 403', (await call('GET', `/api/slots/${slotId}/appointments`, ali)).status === 403);
  check('cannot delete slot with active appointment -> 409', (await call('DELETE', `/api/slots/${slotId}`, staff)).status === 409);

  console.log('State machine (forward only)');
  check('student cannot confirm -> 403', (await call('PATCH', `/api/appointments/${a1.data.id}/status`, ali, { status: 'confirmed' })).status === 403);
  check('staff confirms -> 200', (await call('PATCH', `/api/appointments/${a1.data.id}/status`, staff, { status: 'confirmed' })).data.status === 'confirmed');
  check('confirmed -> pending rejected (422)', (await call('PATCH', `/api/appointments/${a1.data.id}/status`, staff, { status: 'pending' })).status === 422);
  check('staff completes -> 200', (await call('PATCH', `/api/appointments/${a1.data.id}/status`, staff, { status: 'completed' })).data.status === 'completed');
  check('completed -> cancelled rejected (422)', (await call('PATCH', `/api/appointments/${a1.data.id}/status`, staff, { status: 'cancelled' })).status === 422);
  check('student cancels own appointment -> 200', (await call('PATCH', `/api/appointments/${a2.data.id}/status`, sara, { status: 'cancelled' })).data.status === 'cancelled');
  const rebook = await call('POST', '/api/appointments', ali, { slotId: slot2 });
  check('released slot can be booked again -> 201', rebook.status === 201);

  console.log('Live event delivery');
  await sleep(300);
  const aliEv = events.ali.filter((e) => e[0] === 'appointment:updated');
  const saraEv = events.sara.filter((e) => e[0] === 'appointment:updated');
  check('ali receives only own appointment updates', aliEv.length > 0 && aliEv.every((e) => e[1].studentId === aliId));
  check('sara receives only own appointment updates', saraEv.length > 0 && saraEv.every((e) => e[1].studentId !== aliId));
  check('staff receives every appointment update', events.staff.filter((e) => e[0] === 'appointment:updated').length === aliEv.length + saraEv.length);
  check('everyone receives slot:taken', ['ali', 'sara', 'staff'].every((w) => events[w].filter((e) => e[0] === 'slot:taken').length === 3));
  check('everyone receives slot:released', ['ali', 'sara', 'staff'].every((w) => events[w].some((e) => e[0] === 'slot:released')));

  Object.values(sockets).forEach((s) => s.disconnect());
  server.close();
  console.log(`\nAll ${passed} checks passed.`);
  process.exit(0);
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
