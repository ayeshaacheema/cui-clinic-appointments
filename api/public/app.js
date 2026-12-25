let token = sessionStorage.getItem('token');
let me = null;
let socket = null;
let slots = [];
let nestedSlotId = null; // staff: when set, appointments come from /api/slots/:id/appointments

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (iso) => new Date(iso).toLocaleString();
const isStaff = () => me && (me.role === 'staff' || me.role === 'admin');
// ISO -> value for <input type="datetime-local"> in local time
const toLocalInput = (iso) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

async function api(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${res.status} – ${data?.error || res.statusText}`);
  return { data, res };
}

function toast(msg, error = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = error ? 'error' : '';
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.hidden = true), 3500);
}

function logEvent(name, payload) {
  const li = document.createElement('li');
  li.textContent = `${new Date().toLocaleTimeString()}  ${name}  ${JSON.stringify(payload)}`;
  $('#eventLog').prepend(li);
}

// ---------- auth ----------
async function login(email, password) {
  const { data } = await api('POST', '/api/auth/login', { email, password });
  token = data.token;
  sessionStorage.setItem('token', token);
  await start();
}

function logout() {
  token = null;
  me = null;
  sessionStorage.removeItem('token');
  $('#eventLog').innerHTML = '';
  if (socket) socket.disconnect();
  $('#app').hidden = true;
  $('#loginBox').hidden = false;
  $('#whoami').innerHTML = '';
}

async function start() {
  try {
    me = (await api('GET', '/api/auth/me')).data;
  } catch {
    return logout();
  }
  $('#loginBox').hidden = true;
  $('#app').hidden = false;
  $('#whoami').innerHTML = `${esc(me.name)} (${me.role}) <button class="secondary" id="logoutBtn">Logout</button>`;
  $('#logoutBtn').onclick = logout;
  document.querySelectorAll('.staff-only').forEach((el) => (el.hidden = !isStaff()));
  $('#apptTitle').textContent = isStaff() ? 'All appointments' : 'My appointments';
  connectSocket();
  await loadSlots();
  await loadAppointments();
}

// ---------- realtime ----------
function connectSocket() {
  if (socket) socket.disconnect();
  socket = io({ auth: { token } });
  socket.on('connect', () => ($('#socketBadge').textContent = 'connected'));
  socket.on('disconnect', () => ($('#socketBadge').textContent = 'offline'));
  socket.on('appointment:updated', (a) => {
    logEvent('appointment:updated', { id: a.id.slice(0, 8), doctor: a.slot?.doctor, status: a.status });
    if (me.role === 'student') toast(`Your appointment with ${a.slot?.doctor} is now ${a.status}`);
    loadAppointments();
  });
  socket.on('slot:taken', (p) => {
    logEvent('slot:taken', p);
    loadSlots();
  });
  socket.on('slot:released', (p) => {
    logEvent('slot:released', p);
    loadSlots();
  });
  socket.on('slots:changed', (p) => {
    logEvent('slots:changed', { action: p.action, id: p.slot.id.slice(0, 8) });
    loadSlots();
  });
}

// ---------- slots (resource A) ----------
async function loadSlots() {
  const url = $('#onlyFree').checked ? '/api/slots?available=true' : '/api/slots';
  const { data, res } = await api('GET', url);
  slots = data;
  $('#cacheBadge').textContent = `cache: ${res.headers.get('X-Cache')}`;
  $('#slotsTable tbody').innerHTML =
    slots
      .map((s) => {
        const actions = [];
        if (me.role === 'student' && s.available) actions.push(`<button class="ok" data-act="book" data-id="${s.id}">Book</button>`);
        if (isStaff()) {
          actions.push(`<button class="secondary" data-act="nested" data-id="${s.id}">Appointments</button>`);
          actions.push(`<button class="secondary" data-act="edit" data-id="${s.id}">Edit</button>`);
          actions.push(`<button class="danger" data-act="del" data-id="${s.id}">Delete</button>`);
        }
        return `<tr><td>${esc(s.doctor)}</td><td>${esc(s.clinic)}</td><td>${fmt(s.startTime)}</td><td>${fmt(s.endTime)}</td>
          <td><span class="status ${s.available ? 'completed' : 'cancelled'}">${s.available ? 'available' : 'taken'}</span></td>
          <td>${actions.join('')}</td></tr>`;
      })
      .join('') || '<tr><td colspan="6">No slots</td></tr>';
}

$('#onlyFree').addEventListener('change', () => loadSlots().catch((e) => toast(e.message, true)));

$('#slotsTable').addEventListener('click', async (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const slot = slots.find((s) => s.id === btn.dataset.id);
  try {
    if (btn.dataset.act === 'book') {
      const reason = prompt(`Reason for visit with ${slot.doctor}?`, '') ?? null;
      if (reason === null) return;
      await api('POST', '/api/appointments', { slotId: slot.id, reason });
      toast('Appointment requested (pending)');
      await Promise.all([loadSlots(), loadAppointments()]);
    }
    if (btn.dataset.act === 'nested') {
      nestedSlotId = slot.id;
      $('#apptTitle').textContent = `Appointments for ${slot.doctor} @ ${fmt(slot.startTime)}`;
      await loadAppointments();
    }
    if (btn.dataset.act === 'edit') {
      $('#slotFormTitle').textContent = 'Edit slot';
      $('#slotId').value = slot.id;
      $('#slotDoctor').value = slot.doctor;
      $('#slotClinic').value = slot.clinic;
      $('#slotStart').value = toLocalInput(slot.startTime);
      $('#slotEnd').value = toLocalInput(slot.endTime);
    }
    if (btn.dataset.act === 'del' && confirm(`Delete slot of ${slot.doctor}?`)) {
      await api('DELETE', `/api/slots/${slot.id}`);
      toast('Slot deleted');
      await loadSlots();
    }
  } catch (err) {
    toast(err.message, true); // 409 shows "Slot already taken"
  }
});

function resetSlotForm() {
  $('#slotForm').reset();
  $('#slotId').value = '';
  $('#slotFormTitle').textContent = 'Add slot';
}
$('#slotFormReset').onclick = resetSlotForm;

$('#slotForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = {
    doctor: $('#slotDoctor').value,
    clinic: $('#slotClinic').value,
    startTime: new Date($('#slotStart').value).toISOString(),
    endTime: new Date($('#slotEnd').value).toISOString(),
  };
  try {
    const id = $('#slotId').value;
    if (id) await api('PUT', `/api/slots/${id}`, body);
    else await api('POST', '/api/slots', body);
    toast('Slot saved');
    resetSlotForm();
    await loadSlots();
  } catch (err) {
    toast(err.message, true);
  }
});

// ---------- appointments (resource B) ----------
async function loadAppointments() {
  const url = isStaff() && nestedSlotId ? `/api/slots/${nestedSlotId}/appointments` : '/api/appointments';
  const { data } = await api('GET', url);
  data.sort((a, b) => new Date(a.slot?.startTime) - new Date(b.slot?.startTime));
  $('#apptTable tbody').innerHTML =
    data
      .map((a) => {
        const actions = [];
        if (isStaff()) {
          if (a.status === 'pending') actions.push(`<button class="ok" data-id="${a.id}" data-s="confirmed">Confirm</button>`);
          if (a.status === 'confirmed') actions.push(`<button class="ok" data-id="${a.id}" data-s="completed">Complete</button>`);
        }
        if (a.status === 'pending' || a.status === 'confirmed') actions.push(`<button class="danger" data-id="${a.id}" data-s="cancelled">Cancel</button>`);
        return `<tr><td>${esc(a.slot?.doctor)}</td><td>${a.slot ? fmt(a.slot.startTime) : '-'}</td><td>${esc(a.studentName)}</td>
          <td>${esc(a.reason)}</td><td><span class="status ${a.status}">${a.status}</span></td><td>${actions.join('')}</td></tr>`;
      })
      .join('') || '<tr><td colspan="6">No appointments</td></tr>';
}

$('#showAll').addEventListener('click', () => {
  nestedSlotId = null;
  $('#apptTitle').textContent = 'All appointments';
  loadAppointments().catch((e) => toast(e.message, true));
});

$('#apptTable').addEventListener('click', async (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  try {
    await api('PATCH', `/api/appointments/${btn.dataset.id}/status`, { status: btn.dataset.s });
    await loadAppointments();
  } catch (err) {
    toast(err.message, true);
  }
});

// ---------- login wiring ----------
$('#loginForm').addEventListener('submit', (e) => {
  e.preventDefault();
  login($('#email').value, $('#password').value).catch((err) => toast(err.message, true));
});
document.querySelectorAll('[data-u]').forEach((b) =>
  b.addEventListener('click', () => login(b.dataset.u, b.dataset.p).catch((err) => toast(err.message, true)))
);
$('#registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const { data } = await api('POST', '/api/auth/register', {
      name: $('#regName').value,
      email: $('#regEmail').value,
      password: $('#regPassword').value,
    });
    token = data.token;
    sessionStorage.setItem('token', token);
    await start();
  } catch (err) {
    toast(err.message, true);
  }
});

if (token) start();
