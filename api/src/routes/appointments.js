// Resource B: Appointments for a clinic slot.
const express = require('express');
const { db, newId } = require('../db');
const { authenticate, authorize } = require('../auth');
const cache = require('../cache');
const realtime = require('../realtime');

const router = express.Router();

// pending -> confirmed -> completed ; pending|confirmed -> cancelled  (forward only)
const TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};
const ACTIVE = ['pending', 'confirmed']; // statuses that hold the slot
const isStaff = (user) => user.role === 'staff' || user.role === 'admin';

function activeAppointmentFor(slotId) {
  return db.appointments.find((a) => a.slotId === slotId && ACTIVE.includes(a.status));
}

function serializeAppointment(a) {
  const slot = db.slots.find((s) => s.id === a.slotId);
  const student = db.users.find((u) => u.id === a.studentId);
  return {
    ...a,
    slot: slot ? { doctor: slot.doctor, clinic: slot.clinic, startTime: slot.startTime, endTime: slot.endTime } : null,
    studentName: student ? student.name : null,
  };
}

// Books the slot, or returns null when it is already taken (-> 409).
// Node runs this check + insert synchronously, so two requests cannot both win.
function createAppointment(user, slot, reason) {
  if (activeAppointmentFor(slot.id)) return null;
  const now = new Date().toISOString();
  const appointment = { id: newId(), slotId: slot.id, studentId: user.id, reason, status: 'pending', createdAt: now, updatedAt: now };
  db.appointments.push(appointment);

  cache.invalidate('slots:'); // slot list contains the "available" flag
  realtime.appointmentUpdated(serializeAppointment(appointment));
  realtime.slotTaken(slot.id);
  return appointment;
}

// Forward-only state machine. Returns { appointment } or { status, error }.
function changeStatus(user, id, next) {
  const a = db.appointments.find((x) => x.id === id);
  if (!a) return { status: 404, error: 'Appointment not found' };

  if (!['pending', 'confirmed', 'completed', 'cancelled'].includes(next)) {
    return { status: 400, error: 'status must be one of confirmed, completed, cancelled' };
  }

  if (!isStaff(user)) {
    // Students: only their own appointment, and only cancel
    if (a.studentId !== user.id) return { status: 403, error: 'You can only cancel your own appointments' };
    if (next !== 'cancelled') return { status: 403, error: 'Students can only cancel an appointment' };
  }

  if (!TRANSITIONS[a.status].includes(next)) {
    return { status: 422, error: `Invalid transition ${a.status} -> ${next}`, allowed: TRANSITIONS[a.status] };
  }

  a.status = next;
  a.updatedAt = new Date().toISOString();

  realtime.appointmentUpdated(serializeAppointment(a));
  if (next === 'cancelled') {
    cache.invalidate('slots:');
    realtime.slotReleased(a.slotId);
  }
  return { appointment: a };
}

router.use(authenticate);

// ---- Create (students only) ----
router.post('/', authorize('student'), (req, res) => {
  const { slotId, reason } = req.body || {};
  if (!slotId) return res.status(400).json({ error: 'slotId is required' });
  const slot = db.slots.find((s) => s.id === slotId);
  if (!slot) return res.status(404).json({ error: 'Slot not found' });
  if (new Date(slot.startTime) < new Date()) return res.status(400).json({ error: 'Slot is in the past' });

  const appointment = createAppointment(req.user, slot, reason || '');
  if (!appointment) return res.status(409).json({ error: 'Slot already taken' });
  res.status(201).location(`/api/appointments/${appointment.id}`).json(serializeAppointment(appointment));
});

// ---- List: staff -> all (filters), student -> only own ----
router.get('/', (req, res) => {
  let list = isStaff(req.user) ? db.appointments : db.appointments.filter((a) => a.studentId === req.user.id);
  if (req.query.status) list = list.filter((a) => a.status === req.query.status);
  if (req.query.slotId) list = list.filter((a) => a.slotId === req.query.slotId);
  res.json(list.map(serializeAppointment));
});

// ---- Read one ----
router.get('/:id', (req, res) => {
  const a = db.appointments.find((x) => x.id === req.params.id);
  if (!a) return res.status(404).json({ error: 'Appointment not found' });
  if (!isStaff(req.user) && a.studentId !== req.user.id) return res.status(403).json({ error: 'You can only view your own appointments' });
  res.json(serializeAppointment(a));
});

// ---- Status change (forward-only state machine) ----
const sendStatusChange = (req, res, next) => {
  const { appointment, status, ...problem } = changeStatus(req.user, req.params.id, next);
  if (!appointment) return res.status(status).json(problem);
  res.json(serializeAppointment(appointment));
};
router.patch('/:id/status', (req, res) => sendStatusChange(req, res, req.body?.status));

// Convenience: DELETE = cancel (soft delete, keeps history)
router.delete('/:id', (req, res) => sendStatusChange(req, res, 'cancelled'));

module.exports = router;
module.exports.serializeAppointment = serializeAppointment;
module.exports.activeAppointmentFor = activeAppointmentFor;
module.exports.createAppointment = createAppointment;
module.exports.changeStatus = changeStatus;
